-- ElvoraGo Real Estate Platform — Phase 5 security and operations hardening.
-- Apply after migrations 0001 through 0004.
-- Stores only keyed hashes for public request throttling; raw IPs and phone numbers are never stored.

create table if not exists public.public_request_rate_limits (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  bucket_hash text not null check (bucket_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default clock_timestamp(),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (tenant_id, bucket_hash)
);

alter table public.public_request_rate_limits enable row level security;
revoke all on table public.public_request_rate_limits from public, anon, authenticated;
grant all on table public.public_request_rate_limits to service_role;

create or replace function public.consume_public_rate_limit(
  p_tenant_id uuid,
  p_bucket_hash text,
  p_request_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_count integer;
  current_time timestamptz := clock_timestamp();
begin
  if p_tenant_id is null
    or p_bucket_hash is null
    or p_bucket_hash !~ '^[a-f0-9]{64}$'
    or p_request_limit < 1
    or p_request_limit > 10000
    or p_window_seconds < 1
    or p_window_seconds > 86400 then
    raise exception 'Invalid public rate-limit parameters';
  end if;

  insert into public.public_request_rate_limits as limits (
    tenant_id, bucket_hash, window_started_at, request_count, updated_at
  ) values (
    p_tenant_id, p_bucket_hash, current_time, 1, current_time
  )
  on conflict (tenant_id, bucket_hash) do update set
    request_count = case
      when limits.window_started_at <= current_time - make_interval(secs => p_window_seconds) then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at <= current_time - make_interval(secs => p_window_seconds) then current_time
      else limits.window_started_at
    end,
    updated_at = current_time
  returning request_count into current_count;

  return current_count > p_request_limit;
end;
$$;

revoke all on function public.consume_public_rate_limit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_public_rate_limit(uuid, text, integer, integer) to service_role;

create or replace function public.purge_expired_public_rate_limits(p_limit integer default 1000)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  removed_count integer;
begin
  if p_limit < 1 or p_limit > 10000 then
    raise exception 'Invalid cleanup batch size';
  end if;

  with expired as (
    select tenant_id, bucket_hash
    from public.public_request_rate_limits
    where updated_at < clock_timestamp() - interval '48 hours'
    order by updated_at asc
    limit p_limit
  ), deleted as (
    delete from public.public_request_rate_limits limits
    using expired
    where limits.tenant_id = expired.tenant_id
      and limits.bucket_hash = expired.bucket_hash
    returning 1
  )
  select count(*)::integer into removed_count from deleted;

  return coalesce(removed_count, 0);
end;
$$;

revoke all on function public.purge_expired_public_rate_limits(integer) from public, anon, authenticated;
grant execute on function public.purge_expired_public_rate_limits(integer) to service_role;

-- Append-only audit events capture the actor, operation and changed field names, not field values.
-- This avoids copying lead/customer data, secrets, notes or message bodies into the audit trail.
create or replace function public.write_phase5_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  old_data jsonb := '{}'::jsonb;
  new_data jsonb := '{}'::jsonb;
  target_tenant_id uuid;
  target_entity_id uuid;
  changed_fields jsonb := '[]'::jsonb;
  actor_context text := coalesce(auth.role(), 'database');
begin
  if TG_OP <> 'INSERT' then old_data := to_jsonb(old); end if;
  if TG_OP <> 'DELETE' then new_data := to_jsonb(new); end if;

  if TG_TABLE_NAME = 'tenants' then
    target_tenant_id := coalesce(nullif(new_data->>'id', '')::uuid, nullif(old_data->>'id', '')::uuid);
  else
    target_tenant_id := coalesce(nullif(new_data->>'tenant_id', '')::uuid, nullif(old_data->>'tenant_id', '')::uuid);
  end if;
  target_entity_id := coalesce(nullif(new_data->>'id', '')::uuid, nullif(old_data->>'id', '')::uuid);

  if target_tenant_id is null then
    if TG_OP = 'DELETE' then return old; else return new; end if;
  end if;

  select coalesce(jsonb_agg(field_name order by field_name), '[]'::jsonb)
    into changed_fields
  from (
    select key as field_name
    from jsonb_object_keys(old_data || new_data) as keys(key)
    where old_data->key is distinct from new_data->key
      and key not in ('created_at', 'updated_at', 'last_message_at')
  ) changed;

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    target_tenant_id,
    auth.uid(),
    lower(TG_OP),
    TG_TABLE_NAME,
    target_entity_id,
    jsonb_build_object(
      'changed_fields', changed_fields,
      'actor_context', actor_context,
      'audit_source', 'phase5_row_trigger'
    )
  );

  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$$;

revoke all on function public.write_phase5_audit_event() from public, anon, authenticated;

-- The tables below contain important business configuration or operational records.
-- A trigger is recreated idempotently so the migration can be safely reapplied in a staging reset.
do $$
declare
  table_name text;
  audited_tables text[] := array[
    'tenants',
    'tenant_memberships',
    'properties',
    'property_images',
    'leads',
    'tasks',
    'site_visits',
    'integration_settings',
    'automation_rules',
    'message_templates',
    'ai_assistant_settings',
    'ai_knowledge_entries'
  ];
begin
  foreach table_name in array audited_tables loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format('drop trigger if exists phase5_audit_%I on public.%I', table_name, table_name);
      execute format(
        'create trigger phase5_audit_%I after insert or update or delete on public.%I for each row execute function public.write_phase5_audit_event()',
        table_name,
        table_name
      );
    end if;
  end loop;
end;
$$;

-- Audit data is readable only by users granted audit.read; browser roles cannot mutate it.
revoke insert, update, delete, truncate, references, trigger on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;

create index if not exists idx_public_request_rate_limits_updated
  on public.public_request_rate_limits(updated_at);

comment on table public.public_request_rate_limits is
  'Server-only per-tenant public endpoint throttling. bucket_hash is an HMAC digest; no raw IP or phone number is stored.';
comment on function public.consume_public_rate_limit(uuid, text, integer, integer) is
  'Atomic fixed-window rate limiter; callable only by service_role.';
comment on function public.write_phase5_audit_event() is
  'Writes minimal row-change audit metadata; never records changed values.';

-- A property can have at most one cover image, including under concurrent uploads.
with ranked_covers as (
  select id,
    row_number() over (
      partition by tenant_id, property_id
      order by is_cover desc, sort_order asc, created_at asc, id asc
    ) as row_number
  from public.property_images
  where is_cover = true
)
update public.property_images images
set is_cover = false
from ranked_covers ranked
where images.id = ranked.id
  and ranked.row_number > 1;

create unique index if not exists idx_property_images_one_cover_per_property
  on public.property_images(tenant_id, property_id)
  where is_cover = true;

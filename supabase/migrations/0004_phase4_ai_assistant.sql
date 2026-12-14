-- ElvoraGo Real Estate Platform — Phase 4 AI assistant and tenant knowledge
-- Apply after migrations 0001–0003. AI provider credentials stay in server env/secret manager.

create table public.ai_assistant_settings (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  is_enabled boolean not null default false,
  assistant_name text not null default 'Property Assistant' check (char_length(assistant_name) between 2 and 60),
  welcome_message text not null default 'Hello! I can help you explore available properties. What are you looking for?' check (char_length(welcome_message) between 5 and 500),
  business_instructions text not null default '' check (char_length(business_instructions) <= 5000),
  human_handover_enabled boolean not null default true,
  human_handover_message text not null default 'I have shared this conversation with the team. A team member will follow up using the contact details you provided.' check (char_length(human_handover_message) between 5 and 500),
  handover_email text check (handover_email is null or char_length(handover_email) <= 254),
  max_messages_per_hour integer not null default 40 check (max_messages_per_hour between 5 and 300),
  conversation_retention_days integer not null default 180 check (conversation_retention_days between 30 and 730),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.ai_knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 180),
  content text not null check (char_length(content) between 5 and 8000),
  category text not null default 'general' check (category in ('business','services','locations','policies','buying','renting','fees','general')),
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, id)
);

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  session_hash char(64) not null check (session_hash ~ '^[a-f0-9]{64}$'),
  status text not null default 'active' check (status in ('active','human_requested','closed')),
  lead_id uuid,
  visitor_name text,
  last_message_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, id),
  foreign key (tenant_id, lead_id) references public.leads(tenant_id, id) on delete set null (lead_id)
);
create index idx_ai_conversations_tenant_recent on public.ai_conversations(tenant_id, last_message_at desc);
create index idx_ai_conversations_handover on public.ai_conversations(tenant_id, status, last_message_at desc);
create index idx_ai_conversations_session on public.ai_conversations(tenant_id, session_hash, last_message_at desc);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  conversation_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 12000),
  metadata jsonb not null default '{}'::jsonb,
  client_message_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (tenant_id, conversation_id) references public.ai_conversations(tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);
create index idx_ai_messages_conversation on public.ai_messages(tenant_id, conversation_id, created_at asc);
create unique index idx_ai_messages_client_id on public.ai_messages(tenant_id, conversation_id, client_message_id, role)
  where client_message_id is not null;

create table public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  conversation_id uuid,
  provider text not null default 'openai_compatible',
  model text not null,
  status text not null check (status in ('succeeded','failed','rate_limited','handover')),
  prompt_tokens integer check (prompt_tokens is null or prompt_tokens >= 0),
  completion_tokens integer check (completion_tokens is null or completion_tokens >= 0),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  error_code text,
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (tenant_id, conversation_id) references public.ai_conversations(tenant_id, id) on delete set null (conversation_id)
);
create index idx_ai_usage_tenant_date on public.ai_usage_events(tenant_id, created_at desc);

-- Idempotency links make concurrent AI lead/site-visit tool calls safe to retry.
alter table public.leads add column ai_conversation_id uuid;
alter table public.leads add constraint leads_ai_conversation_fk
  foreign key (tenant_id, ai_conversation_id)
  references public.ai_conversations(tenant_id, id) on delete set null (ai_conversation_id);
create unique index idx_leads_ai_conversation
  on public.leads(tenant_id, ai_conversation_id) where ai_conversation_id is not null;

alter table public.site_visits
  add column ai_conversation_id uuid,
  add column ai_client_message_id uuid;
alter table public.site_visits add constraint site_visits_ai_conversation_fk
  foreign key (tenant_id, ai_conversation_id)
  references public.ai_conversations(tenant_id, id) on delete set null (ai_conversation_id);
create unique index idx_site_visits_ai_request
  on public.site_visits(tenant_id, ai_conversation_id, ai_client_message_id)
  where ai_conversation_id is not null and ai_client_message_id is not null;

-- Store only a hash of the visitor/IP-derived key. The raw IP and session cookie are never persisted.
create table public.ai_rate_limits (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  key_hash char(64) not null check (key_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default timezone('utc', now()),
  request_count integer not null default 0 check (request_count >= 0),
  primary key (tenant_id, key_hash)
);
create index idx_ai_rate_limits_window on public.ai_rate_limits(window_started_at);

create or replace function public.consume_ai_rate_limit(
  p_tenant_id uuid,
  p_key_hash text,
  p_window_seconds integer default 3600,
  p_max_requests integer default 40
)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  current_count integer;
  safe_window integer := greatest(60, least(coalesce(p_window_seconds, 3600), 86400));
  safe_max integer := greatest(1, least(coalesce(p_max_requests, 40), 1000));
begin
  if p_tenant_id is null or p_key_hash is null or p_key_hash !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  insert into public.ai_rate_limits as current_row (tenant_id, key_hash, window_started_at, request_count)
  values (p_tenant_id, p_key_hash, now(), 1)
  on conflict (tenant_id, key_hash) do update
    set window_started_at = case
          when current_row.window_started_at + make_interval(secs => safe_window) <= now() then now()
          else current_row.window_started_at end,
        request_count = case
          when current_row.window_started_at + make_interval(secs => safe_window) <= now() then 1
          else current_row.request_count + 1 end
  returning request_count into current_count;

  return current_count <= safe_max;
end;
$$;
revoke all on function public.consume_ai_rate_limit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_rate_limit(uuid, text, integer, integer) to service_role;

create or replace function public.touch_ai_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;
create trigger ai_assistant_settings_updated_at before update on public.ai_assistant_settings
for each row execute function public.touch_ai_updated_at();
create trigger ai_knowledge_entries_updated_at before update on public.ai_knowledge_entries
for each row execute function public.touch_ai_updated_at();
create trigger ai_conversations_updated_at before update on public.ai_conversations
for each row execute function public.touch_ai_updated_at();

create or replace function public.seed_phase4_workspace_defaults(target_tenant_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.ai_assistant_settings(tenant_id) values (target_tenant_id)
  on conflict (tenant_id) do nothing;
  insert into public.lead_sources(tenant_id, source_key, label, sort_order)
  values (target_tenant_id, 'ai_assistant', 'AI Assistant', 110)
  on conflict (tenant_id, source_key) do nothing;
end;
$$;
create or replace function public.seed_phase4_for_new_tenant()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.seed_phase4_workspace_defaults(new.id);
  return new;
end;
$$;
create trigger tenants_seed_phase4_defaults after insert on public.tenants
for each row execute function public.seed_phase4_for_new_tenant();
select public.seed_phase4_workspace_defaults(id) from public.tenants;
revoke all on function public.seed_phase4_workspace_defaults(uuid) from public, anon, authenticated;
revoke all on function public.seed_phase4_for_new_tenant() from public, anon, authenticated;

insert into public.permissions(key, description) values
  ('ai.manage', 'Configure the public AI assistant, knowledge base and review handover conversations')
on conflict (key) do nothing;
insert into public.role_permissions(role, permission_id)
select r.role, p.id
from (values ('business_owner'::public.app_role), ('business_admin'::public.app_role), ('manager'::public.app_role)) r(role)
join public.permissions p on p.key = 'ai.manage'
on conflict (role, permission_id) do nothing;

alter table public.ai_assistant_settings enable row level security;
alter table public.ai_knowledge_entries enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_usage_events enable row level security;
alter table public.ai_rate_limits enable row level security;

grant select, insert, update, delete on public.ai_assistant_settings, public.ai_knowledge_entries to authenticated;
grant select on public.ai_usage_events to authenticated;
grant all privileges on public.ai_assistant_settings, public.ai_knowledge_entries,
  public.ai_conversations, public.ai_messages, public.ai_usage_events, public.ai_rate_limits to service_role;
revoke all on public.ai_conversations, public.ai_messages, public.ai_rate_limits from anon, authenticated;
revoke insert, update, delete on public.ai_usage_events from anon, authenticated;

create policy "AI managers can read assistant settings" on public.ai_assistant_settings
for select to authenticated using (public.has_tenant_permission(tenant_id, 'ai.manage'));
create policy "AI managers can create assistant settings" on public.ai_assistant_settings
for insert to authenticated with check (public.has_tenant_permission(tenant_id, 'ai.manage'));
create policy "AI managers can update assistant settings" on public.ai_assistant_settings
for update to authenticated using (public.has_tenant_permission(tenant_id, 'ai.manage'))
with check (public.has_tenant_permission(tenant_id, 'ai.manage'));
create policy "AI managers can delete assistant settings" on public.ai_assistant_settings
for delete to authenticated using (public.has_tenant_permission(tenant_id, 'ai.manage'));

create policy "AI managers can read knowledge entries" on public.ai_knowledge_entries
for select to authenticated using (public.has_tenant_permission(tenant_id, 'ai.manage'));
create policy "AI managers can create knowledge entries" on public.ai_knowledge_entries
for insert to authenticated with check (public.has_tenant_permission(tenant_id, 'ai.manage'));
create policy "AI managers can update knowledge entries" on public.ai_knowledge_entries
for update to authenticated using (public.has_tenant_permission(tenant_id, 'ai.manage'))
with check (public.has_tenant_permission(tenant_id, 'ai.manage'));
create policy "AI managers can delete knowledge entries" on public.ai_knowledge_entries
for delete to authenticated using (public.has_tenant_permission(tenant_id, 'ai.manage'));

create policy "AI managers can read usage events" on public.ai_usage_events
for select to authenticated using (public.has_tenant_permission(tenant_id, 'ai.manage'));

-- All conversation content and rate-limit state are server-only. Public clients never query them directly.

-- Scheduled cleanup: conversation retention is enforced by the existing CRON_SECRET-protected worker.
-- Usage aggregates remain for reporting; deleting a conversation sets its usage-event FK to NULL.
create or replace function public.purge_expired_ai_conversations(p_limit integer default 500)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  deleted_count integer := 0;
begin
  with expired as (
    select c.id
    from public.ai_conversations c
    join public.ai_assistant_settings s on s.tenant_id = c.tenant_id
    where c.last_message_at < now() - make_interval(days => s.conversation_retention_days)
    order by c.last_message_at asc
    for update of c skip locked
    limit greatest(1, least(coalesce(p_limit, 500), 5000))
  ), deleted as (
    delete from public.ai_conversations c
    using expired e
    where c.id = e.id
    returning c.id
  ), expired_rate_keys as (
    select r.tenant_id, r.key_hash
    from public.ai_rate_limits r
    where r.window_started_at < now() - interval '2 days'
    order by r.window_started_at asc
    for update of r skip locked
    limit 2000
  ), deleted_rate_keys as (
    delete from public.ai_rate_limits r
    using expired_rate_keys e
    where r.tenant_id = e.tenant_id and r.key_hash = e.key_hash
    returning r.key_hash
  )
  select count(*)::integer into deleted_count from deleted;

  return deleted_count;
end;
$$;
revoke all on function public.purge_expired_ai_conversations(integer) from public, anon, authenticated;
grant execute on function public.purge_expired_ai_conversations(integer) to service_role;

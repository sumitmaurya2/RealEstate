-- ElvoraGo platform operations: platform-admin workflow, custom-domain ownership and privacy requests.
-- Apply after migrations 0001 through 0005.

-- -----------------------------------------------------------------------------
-- Custom-domain verification requests
-- -----------------------------------------------------------------------------
create table public.domain_verification_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  domain text not null check (
    char_length(domain) between 4 and 253
    and domain = lower(domain)
    and domain ~ '^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
  ),
  verification_token text not null check (char_length(verification_token) between 32 and 160),
  status text not null default 'pending' check (status in ('pending','verified','expired','cancelled')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  verified_at timestamptz,
  requested_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, domain),
  unique (tenant_id, id)
);

create unique index idx_domain_verification_one_pending_domain
  on public.domain_verification_requests(domain) where status = 'pending';
create index idx_domain_verification_tenant_status
  on public.domain_verification_requests(tenant_id, status, created_at desc);

alter table public.domain_verification_requests enable row level security;
revoke all on public.domain_verification_requests from public, anon, authenticated;
grant all on public.domain_verification_requests to service_role;
grant select on public.domain_verification_requests to authenticated;

create policy "Website managers can view domain verification requests"
  on public.domain_verification_requests for select to authenticated
  using (public.has_tenant_role(tenant_id, array['business_owner','business_admin']::public.app_role[]));

-- Domain activation is performed only by the server after a DNS TXT proof has been checked.
-- Authenticated clients may edit other tenant branding fields, never domain ownership fields.
revoke update (custom_domain) on public.tenants from authenticated;

create or replace function public.complete_tenant_domain_verification(
  p_tenant_id uuid,
  p_request_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  request_row public.domain_verification_requests%rowtype;
begin
  select * into request_row
  from public.domain_verification_requests
  where tenant_id = p_tenant_id and id = p_request_id
  for update;

  if not found or request_row.status <> 'pending' then
    return false;
  end if;

  if request_row.expires_at <= now() then
    update public.domain_verification_requests
      set status = 'expired', updated_at = now()
      where id = request_row.id;
    return false;
  end if;

  -- The existing trigger clears custom_domain_verified_at when custom_domain changes.
  update public.tenants set custom_domain = request_row.domain where id = p_tenant_id;
  update public.tenants set custom_domain_verified_at = now() where id = p_tenant_id;
  update public.domain_verification_requests
    set status = 'verified', verified_at = now(), updated_at = now()
    where id = request_row.id;

  return true;
exception
  when unique_violation then
    raise exception 'This domain is already connected to another workspace' using errcode = '23505';
end;
$$;

revoke all on function public.complete_tenant_domain_verification(uuid, uuid) from public, anon, authenticated;
grant execute on function public.complete_tenant_domain_verification(uuid, uuid) to service_role;

create trigger domain_verification_requests_updated_at
  before update on public.domain_verification_requests
  for each row execute function public.set_updated_at();

create trigger phase5_audit_domain_verification_requests
  after insert or update or delete on public.domain_verification_requests
  for each row execute function public.write_phase5_audit_event();

-- -----------------------------------------------------------------------------
-- Privacy request intake and controlled fulfilment workflow
-- -----------------------------------------------------------------------------
create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  requester_name text not null check (char_length(requester_name) between 2 and 120),
  requester_email text not null check (char_length(requester_email) between 5 and 254),
  request_type text not null check (request_type in ('access','export','correction','deletion')),
  details text not null default '' check (char_length(details) <= 3000),
  consent_at timestamptz not null,
  status text not null default 'submitted' check (status in ('submitted','needs_information','in_progress','fulfilled','rejected')),
  identity_verified_at timestamptz,
  identity_verification_method text check (identity_verification_method is null or char_length(identity_verification_method) between 3 and 80),
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 3000),
  handled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, id),
  check (status not in ('fulfilled','rejected') or identity_verified_at is not null),
  check (identity_verified_at is null or identity_verification_method is not null)
);

create index idx_privacy_requests_tenant_status
  on public.privacy_requests(tenant_id, status, created_at desc);
create index idx_privacy_requests_tenant_email
  on public.privacy_requests(tenant_id, lower(requester_email), created_at desc);

alter table public.privacy_requests enable row level security;
revoke all on public.privacy_requests from public, anon, authenticated;
grant select on public.privacy_requests to authenticated;
grant update (status, identity_verified_at, identity_verification_method, resolution_note, handled_by)
  on public.privacy_requests to authenticated;
grant all on public.privacy_requests to service_role;

-- Public requests are inserted only by the server after resolving the verified request host,
-- validating consent and consuming tenant-scoped rate limits. The service role is not exposed.


create policy "Privacy managers can review requests"
  on public.privacy_requests for select to authenticated
  using (public.has_tenant_permission(tenant_id, 'privacy.manage'));

create policy "Privacy managers can update request workflow"
  on public.privacy_requests for update to authenticated
  using (public.has_tenant_permission(tenant_id, 'privacy.manage'))
  with check (public.has_tenant_permission(tenant_id, 'privacy.manage'));

create trigger privacy_requests_updated_at
  before update on public.privacy_requests
  for each row execute function public.set_updated_at();

create trigger phase5_audit_privacy_requests
  after insert or update or delete on public.privacy_requests
  for each row execute function public.write_phase5_audit_event();

insert into public.permissions(key, description) values
  ('privacy.manage', 'Review and process workspace privacy requests')
on conflict (key) do nothing;

insert into public.role_permissions(role, permission_id)
select r.role, p.id
from public.permissions p
cross join (values
  ('business_owner'::public.app_role),
  ('business_admin'::public.app_role),
  ('manager'::public.app_role)
) as r(role)
where p.key = 'privacy.manage'
on conflict do nothing;

comment on table public.domain_verification_requests is
  'Tenant-scoped DNS TXT verification requests; visible only to workspace users with website.manage.';
comment on function public.complete_tenant_domain_verification(uuid, uuid) is
  'Activates a custom domain after the server verifies the matching DNS TXT token; service_role only.';
comment on table public.privacy_requests is
  'Public privacy-rights request intake through a server-validated, rate-limited API. Identity verification and fulfilment are manual operational steps; no customer data is automatically deleted or exported.';

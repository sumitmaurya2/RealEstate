-- ElvoraGo Real Estate Platform — Phase 3 automation, communications and analytics
-- Apply after 0001_phase1_foundation.sql and 0002_phase2_crm.sql.
-- Provider credentials are never stored in these tables. Keep API tokens in server-side
-- environment variables or a dedicated secret manager.

-- One-time reminder markers make the 5-minute scheduler progress through large workspaces
-- instead of repeatedly selecting the same first batch of overdue records.
alter table public.tasks
  add column if not exists due_reminder_sent_at timestamptz,
  add column if not exists overdue_reminder_sent_at timestamptz;
alter table public.site_visits
  add column if not exists approaching_reminder_sent_at timestamptz;

create or replace function public.reset_phase3_reminder_markers()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if TG_TABLE_NAME = 'tasks' then
    if new.due_at is distinct from old.due_at
      or (old.status in ('completed','cancelled') and new.status in ('pending','in_progress')) then
      new.due_reminder_sent_at := null;
      new.overdue_reminder_sent_at := null;
    end if;
  elsif TG_TABLE_NAME = 'site_visits' then
    if new.scheduled_at is distinct from old.scheduled_at
      or (old.status in ('completed','cancelled','no_show') and new.status in ('requested','scheduled','confirmed','rescheduled')) then
      new.approaching_reminder_sent_at := null;
    end if;
  end if;
  return new;
end;
$$;
create trigger tasks_reset_phase3_reminders before update of due_at, status on public.tasks
for each row execute function public.reset_phase3_reminder_markers();
create trigger visits_reset_phase3_reminders before update of scheduled_at, status on public.site_visits
for each row execute function public.reset_phase3_reminder_markers();

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  recipient_user_id uuid not null references public.profiles(id) on delete cascade,
  notification_type text not null check (notification_type in (
    'new_lead','lead_assigned','lead_stage_changed','follow_up_due','follow_up_overdue',
    'task_assigned','task_due','task_overdue','site_visit_scheduled','site_visit_approaching',
    'site_visit_changed','lead_converted','system'
  )),
  title text not null check (char_length(title) between 2 and 160),
  body text not null check (char_length(body) between 1 and 1000),
  action_url text,
  entity_type text check (entity_type is null or entity_type in ('lead','task','site_visit','property','system')),
  entity_id uuid,
  dedupe_key text,
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, recipient_user_id, dedupe_key)
);
create index idx_notifications_inbox on public.notifications(tenant_id, recipient_user_id, read_at, created_at desc);

create table public.notification_preferences (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  in_app_enabled boolean not null default true,
  email_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false,
  event_preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (tenant_id, user_id)
);

create table public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  rule_key text not null check (rule_key ~ '^[a-z0-9_]{2,80}$'),
  name text not null check (char_length(name) between 2 and 120),
  description text,
  trigger_event text not null check (trigger_event in (
    'lead.created','lead.assigned','lead.stage_changed','task.created','task.assigned','task.completed',
    'site_visit.scheduled','site_visit.changed'
  )),
  conditions jsonb not null default '{}'::jsonb,
  actions jsonb not null default '[]'::jsonb check (jsonb_typeof(actions) = 'array'),
  is_enabled boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, rule_key),
  unique (tenant_id, id)
);
create index idx_automation_rules_active on public.automation_rules(tenant_id, trigger_event, is_enabled);

create table public.automation_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  event_key text not null,
  idempotency_key text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','processing','processed','failed')),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  processed_at timestamptz,
  unique (tenant_id, idempotency_key)
);
create index idx_automation_events_queue on public.automation_events(status, available_at, created_at) where status in ('pending','processing');

create table public.automation_executions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  rule_id uuid not null,
  event_id uuid not null,
  status text not null check (status in ('running','succeeded','partial','failed','skipped')),
  result jsonb not null default '{}'::jsonb,
  error_message text,
  started_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz,
  foreign key (tenant_id, rule_id) references public.automation_rules(tenant_id, id) on delete cascade,
  foreign key (event_id) references public.automation_events(id) on delete cascade,
  unique (tenant_id, rule_id, event_id)
);
create index idx_automation_executions_rule on public.automation_executions(tenant_id, rule_id, started_at desc);

create table public.message_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  template_key text not null check (template_key ~ '^[a-z0-9_]{2,80}$'),
  name text not null check (char_length(name) between 2 and 120),
  channel text not null check (channel in ('email','whatsapp')),
  category text not null default 'utility' check (category in ('utility','marketing','authentication')),
  subject text,
  body text not null check (char_length(body) between 1 and 10000),
  provider_template_name text,
  language_code text not null default 'en',
  whatsapp_body_parameters jsonb not null default '["name"]'::jsonb
    check (jsonb_typeof(whatsapp_body_parameters) = 'array' and jsonb_array_length(whatsapp_body_parameters) <= 10),
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, template_key),
  unique (tenant_id, id)
);

create table public.integration_settings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  provider text not null check (provider in ('resend','whatsapp_cloud')),
  is_enabled boolean not null default false,
  public_config jsonb not null default '{}'::jsonb,
  secret_reference text,
  last_verified_at timestamptz,
  last_error text,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, provider)
);
create unique index idx_integration_whatsapp_phone_number_unique
  on public.integration_settings ((public_config->>'phone_number_id'))
  where provider = 'whatsapp_cloud' and is_enabled and coalesce(public_config->>'phone_number_id', '') <> '';

alter table public.lead_activities add column if not exists external_event_id text;
create unique index if not exists idx_lead_activities_external_event
  on public.lead_activities(tenant_id, external_event_id)
  where external_event_id is not null;

create table public.communication_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  lead_id uuid,
  site_visit_id uuid,
  channel text not null check (channel in ('email','whatsapp','sms','call')),
  direction text not null check (direction in ('outbound','inbound','manual')),
  status text not null check (status in ('queued','sent','delivered','read','failed','received','unknown')),
  recipient text,
  subject text,
  message_body text,
  provider text,
  provider_message_id text,
  error_code text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  triggered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  sent_at timestamptz,
  delivered_at timestamptz,
  foreign key (tenant_id, lead_id) references public.leads(tenant_id, id) on delete set null (lead_id),
  foreign key (tenant_id, site_visit_id) references public.site_visits(tenant_id, id) on delete set null (site_visit_id)
);
create index idx_communication_logs_lead on public.communication_logs(tenant_id, lead_id, created_at desc);
create index idx_communication_logs_provider on public.communication_logs(provider, provider_message_id) where provider_message_id is not null;
create unique index idx_communication_logs_provider_message_unique
  on public.communication_logs(tenant_id, provider, provider_message_id)
  where provider_message_id is not null and provider is not null;

-- Idempotent outbox events are created inside the same transaction as business changes.
create or replace function public.enqueue_phase3_automation_event()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  target_event text;
  target_payload jsonb;
  target_tenant uuid;
  target_id uuid;
  event_stamp text;
  idem text;
begin
  target_tenant := new.tenant_id;
  target_id := new.id;
  event_stamp := coalesce(to_char(new.updated_at at time zone 'UTC', 'YYYYMMDDHH24MISS.US'), to_char(new.created_at at time zone 'UTC', 'YYYYMMDDHH24MISS.US'));

  if TG_TABLE_NAME = 'leads' then
    if TG_OP = 'INSERT' then
      target_event := 'lead.created';
    elsif new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then
      target_event := 'lead.assigned';
    elsif new.stage_key is distinct from old.stage_key then
      target_event := 'lead.stage_changed';
    else
      return new;
    end if;
    target_payload := jsonb_build_object('lead_id', new.id, 'assigned_to', new.assigned_to, 'stage_key', new.stage_key, 'tenant_id', new.tenant_id);
  elsif TG_TABLE_NAME = 'tasks' then
    if TG_OP = 'INSERT' then
      target_event := 'task.created';
    elsif new.status = 'completed' and old.status is distinct from new.status then
      target_event := 'task.completed';
    elsif new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then
      target_event := 'task.assigned';
    else
      return new;
    end if;
    target_payload := jsonb_build_object('task_id', new.id, 'lead_id', new.lead_id, 'assigned_to', new.assigned_to, 'title', new.title, 'due_at', new.due_at, 'tenant_id', new.tenant_id);
  elsif TG_TABLE_NAME = 'site_visits' then
    if TG_OP = 'INSERT' and new.status in ('scheduled','confirmed') then
      target_event := 'site_visit.scheduled';
    elsif TG_OP = 'UPDATE' and (new.status is distinct from old.status or new.scheduled_at is distinct from old.scheduled_at or new.assigned_to is distinct from old.assigned_to) then
      target_event := 'site_visit.changed';
    else
      return new;
    end if;
    target_payload := jsonb_build_object('site_visit_id', new.id, 'lead_id', new.lead_id, 'property_id', new.property_id, 'assigned_to', new.assigned_to, 'scheduled_at', new.scheduled_at, 'status', new.status, 'tenant_id', new.tenant_id);
  else
    return new;
  end if;

  idem := TG_TABLE_NAME || ':' || target_id::text || ':' || target_event || ':' || event_stamp;
  insert into public.automation_events(tenant_id, event_key, idempotency_key, payload)
  values (target_tenant, target_event, idem, target_payload)
  on conflict (tenant_id, idempotency_key) do nothing;
  return new;
end;
$$;

create trigger leads_enqueue_automation after insert or update of assigned_to, stage_key on public.leads
for each row execute function public.enqueue_phase3_automation_event();
create trigger tasks_enqueue_automation after insert or update of status, assigned_to on public.tasks
for each row execute function public.enqueue_phase3_automation_event();
create trigger site_visits_enqueue_automation after insert or update of status, scheduled_at, assigned_to on public.site_visits
for each row execute function public.enqueue_phase3_automation_event();

-- Claim queue items atomically. Only the server-side service role may call this function.
create or replace function public.claim_automation_events(p_limit integer default 50, p_worker text default 'cron')
returns setof public.automation_events
language sql security definer set search_path = public, pg_temp as $$
  with candidates as (
    select id from public.automation_events
    where (status = 'pending' and available_at <= now())
       or (status = 'processing' and locked_at < now() - interval '10 minutes')
    order by created_at asc
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  )
  update public.automation_events e
  set status = 'processing', locked_at = now(), locked_by = left(coalesce(p_worker, 'cron'), 100), attempts = attempts + 1
  from candidates c where e.id = c.id
  returning e.*;
$$;
revoke all on function public.claim_automation_events(integer, text) from public, anon, authenticated;

-- Seed automation templates/rules for existing and newly created tenants.
create or replace function public.seed_phase3_workspace_defaults(target_tenant_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.automation_rules(tenant_id, rule_key, name, description, trigger_event, actions)
  values
    (target_tenant_id, 'notify_new_lead_assignee', 'Notify agent about new lead', 'Notify the assigned agent, or workspace managers if the lead is unassigned.', 'lead.created', '[{"type":"notify_assignee_or_managers"}]'::jsonb),
    (target_tenant_id, 'initial_contact_task', 'Create initial contact task', 'Create a first-contact task when a new lead enters the workspace.', 'lead.created', '[{"type":"create_task","title":"Contact new lead","due_in_minutes":30,"task_type":"call","priority":"high"}]'::jsonb),
    (target_tenant_id, 'acknowledge_new_lead', 'Acknowledge new lead by email', 'Send the configured acknowledgement email when the customer gave consent and email delivery is enabled.', 'lead.created', '[{"type":"send_email_template","template_key":"lead_acknowledgement_email"}]'::jsonb),
    (target_tenant_id, 'notify_lead_assignment', 'Notify on lead assignment', 'Notify an agent when a lead is assigned or reassigned.', 'lead.assigned', '[{"type":"notify_assignee"}]'::jsonb),
    (target_tenant_id, 'notify_visit_scheduled', 'Notify site visit agent', 'Notify the assigned agent when a site visit is scheduled.', 'site_visit.scheduled', '[{"type":"notify_assignee"}]'::jsonb),
    (target_tenant_id, 'confirm_visit_by_email', 'Confirm site visit by email', 'Send the configured visit confirmation email when the customer gave consent and the integration is active.', 'site_visit.scheduled', '[{"type":"send_email_template","template_key":"site_visit_confirmation_email"}]'::jsonb),
    (target_tenant_id, 'notify_task_assignee', 'Notify agent about assigned task', 'Notify the assigned user when a new task is created.', 'task.created', '[{"type":"notify_task_assignee"}]'::jsonb),
    (target_tenant_id, 'notify_task_reassigned', 'Notify agent when task is reassigned', 'Notify the new task assignee.', 'task.assigned', '[{"type":"notify_task_assignee"}]'::jsonb),
    (target_tenant_id, 'notify_visit_changes', 'Notify agent about visit changes', 'Notify the assigned agent when a visit is rescheduled or its status changes.', 'site_visit.changed', '[{"type":"notify_assignee"}]'::jsonb),
    (target_tenant_id, 'notify_converted_lead', 'Notify team when a lead converts', 'Notify the assigned user and managers when a lead reaches the Converted stage.', 'lead.stage_changed', '[{"type":"notify_assignee_or_managers"}]'::jsonb)
  on conflict (tenant_id, rule_key) do nothing;
  update public.automation_rules set conditions = '{"stage_key":"converted"}'::jsonb
    where tenant_id = target_tenant_id and rule_key = 'notify_converted_lead';

  insert into public.message_templates(tenant_id, template_key, name, channel, category, subject, body, provider_template_name)
  values
    (target_tenant_id, 'lead_acknowledgement_email', 'Lead acknowledgement', 'email', 'utility', 'Thank you for your property enquiry', 'Hello {{name}},\n\nThank you for contacting {{business_name}}. Our team has received your enquiry and will be in touch shortly.\n\nRegards,\n{{business_name}}', null),
    (target_tenant_id, 'site_visit_confirmation_email', 'Site visit confirmation', 'email', 'utility', 'Your property visit is scheduled', 'Hello {{name}},\n\nYour visit for {{property_title}} is scheduled for {{scheduled_at}}. Please contact us if you need to make a change.\n\nRegards,\n{{business_name}}', null)
  on conflict (tenant_id, template_key) do nothing;

  insert into public.integration_settings(tenant_id, provider, is_enabled, public_config)
  values (target_tenant_id, 'resend', false, '{"from_name":"","from_email":""}'::jsonb),
         (target_tenant_id, 'whatsapp_cloud', false, '{"phone_number_id":"","business_account_id":"","api_version":"v26.0"}'::jsonb)
  on conflict (tenant_id, provider) do nothing;
end;
$$;

create or replace function public.seed_phase3_for_new_tenant()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.seed_phase3_workspace_defaults(new.id);
  return new;
end;
$$;
create trigger tenants_seed_phase3_defaults after insert on public.tenants
for each row execute function public.seed_phase3_for_new_tenant();
select public.seed_phase3_workspace_defaults(id) from public.tenants;

-- Permission catalog and role grants.
insert into public.permissions(key, description) values
  ('notifications.read.own', 'Read and acknowledge the current user notification inbox'),
  ('automations.manage', 'View and configure workspace automation rules'),
  ('communications.read.all', 'Read workspace communication logs and templates'),
  ('communications.manage', 'Configure message templates'),
  ('integrations.manage', 'Configure external communication integrations'),
  ('reports.read', 'View workspace analytics and reports')
on conflict (key) do nothing;
insert into public.role_permissions(role, permission_id)
select r.role, p.id from (values ('business_owner'::public.app_role),('business_admin'::public.app_role),('manager'::public.app_role)) r(role)
join public.permissions p on p.key in ('notifications.read.own','automations.manage','communications.read.all','communications.manage','reports.read')
on conflict (role, permission_id) do nothing;
insert into public.role_permissions(role, permission_id)
select r.role, p.id from (values ('business_owner'::public.app_role),('business_admin'::public.app_role)) r(role)
join public.permissions p on p.key = 'integrations.manage'
on conflict (role, permission_id) do nothing;
insert into public.role_permissions(role, permission_id)
select 'agent'::public.app_role, p.id from public.permissions p where p.key = 'notifications.read.own'
on conflict (role, permission_id) do nothing;

-- Notification inbox: recipient-only read/update, service-side creation only.
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.automation_rules enable row level security;
alter table public.automation_events enable row level security;
alter table public.automation_executions enable row level security;
alter table public.message_templates enable row level security;
alter table public.integration_settings enable row level security;
alter table public.communication_logs enable row level security;

grant select on public.notifications to authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all privileges on public.notifications to service_role;
grant select, insert, update on public.notification_preferences to authenticated;
grant all privileges on public.notification_preferences to service_role;
grant select, insert, update, delete on public.automation_rules, public.message_templates, public.integration_settings to authenticated;
grant all privileges on public.automation_rules, public.automation_events, public.automation_executions,
  public.message_templates, public.integration_settings, public.communication_logs to service_role;
grant select on public.automation_executions, public.message_templates, public.integration_settings, public.communication_logs to authenticated;

create policy "Users can read own notifications" on public.notifications
for select to authenticated using (recipient_user_id = auth.uid() and public.is_active_tenant_member(tenant_id));
create policy "Users can acknowledge own notifications" on public.notifications
for update to authenticated using (recipient_user_id = auth.uid() and public.is_active_tenant_member(tenant_id))
with check (recipient_user_id = auth.uid() and public.is_active_tenant_member(tenant_id));

create policy "Users can read own notification preferences" on public.notification_preferences
for select to authenticated using (user_id = auth.uid() and public.is_active_tenant_member(tenant_id));
create policy "Users can manage own notification preferences" on public.notification_preferences
for insert to authenticated with check (user_id = auth.uid() and public.is_active_tenant_member(tenant_id));
create policy "Users can update own notification preferences" on public.notification_preferences
for update to authenticated using (user_id = auth.uid() and public.is_active_tenant_member(tenant_id))
with check (user_id = auth.uid() and public.is_active_tenant_member(tenant_id));

create policy "Managers can read automation rules" on public.automation_rules
for select to authenticated using (public.has_tenant_permission(tenant_id, 'automations.manage'));
create policy "Managers can manage automation rules" on public.automation_rules
for all to authenticated using (public.has_tenant_permission(tenant_id, 'automations.manage'))
with check (public.has_tenant_permission(tenant_id, 'automations.manage'));
create policy "Managers can read automation executions" on public.automation_executions
for select to authenticated using (public.has_tenant_permission(tenant_id, 'automations.manage'));
create policy "Members can read message templates" on public.message_templates
for select to authenticated using (public.is_active_tenant_member(tenant_id));
create policy "Managers can manage message templates" on public.message_templates
for all to authenticated using (public.has_tenant_permission(tenant_id, 'communications.manage'))
with check (public.has_tenant_permission(tenant_id, 'communications.manage'));
create policy "Owners can read integration settings" on public.integration_settings
for select to authenticated using (public.has_tenant_permission(tenant_id, 'integrations.manage'));
create policy "Owners can manage integration settings" on public.integration_settings
for all to authenticated using (public.has_tenant_permission(tenant_id, 'integrations.manage'))
with check (public.has_tenant_permission(tenant_id, 'integrations.manage'));
create policy "Members can read scoped communication logs" on public.communication_logs
for select to authenticated using (
  public.has_tenant_permission(tenant_id, 'communications.read.all')
  or (lead_id is not null and public.can_access_lead(tenant_id, lead_id))
  or (site_visit_id is not null and public.can_access_visit(tenant_id, site_visit_id))
);

-- Queue internals are not accessible to authenticated clients; only service-role processing is allowed.
revoke all on public.automation_events from anon, authenticated;
revoke all on public.notifications from anon;
revoke all on public.communication_logs from anon;
revoke all on function public.enqueue_phase3_automation_event() from public, anon, authenticated;
revoke all on function public.seed_phase3_workspace_defaults(uuid) from public, anon, authenticated;
revoke all on function public.seed_phase3_for_new_tenant() from public, anon, authenticated;
grant execute on function public.claim_automation_events(integer, text) to service_role;

create or replace function public.touch_phase3_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at := timezone('utc', now()); return new; end;
$$;
create trigger automation_rules_updated_at before update on public.automation_rules for each row execute function public.touch_phase3_updated_at();
create trigger integration_settings_updated_at before update on public.integration_settings for each row execute function public.touch_phase3_updated_at();
create trigger message_templates_updated_at before update on public.message_templates for each row execute function public.touch_phase3_updated_at();

-- Aggregate reports in the database to avoid loading entire CRM datasets into the browser/server.
-- The function is permission-gated and returns only tenant-scoped aggregate values.
create or replace function public.get_tenant_report_metrics(target_tenant_id uuid, start_at timestamptz, end_at timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  result jsonb;
begin
  if not public.has_tenant_permission(target_tenant_id, 'reports.read') then
    raise exception 'Not authorized to view workspace reports' using errcode = '42501';
  end if;
  if start_at is null or end_at is null or end_at <= start_at or end_at - start_at > interval '366 days' then
    raise exception 'Invalid report date range';
  end if;

  select jsonb_build_object(
    'period', jsonb_build_object('start_at', start_at, 'end_at', end_at),
    'leads', jsonb_build_object(
      'total', (select count(*) from public.leads l where l.tenant_id = target_tenant_id and l.created_at >= start_at and l.created_at < end_at),
      'new', (select count(*) from public.leads l where l.tenant_id = target_tenant_id and l.stage_key = 'new_lead' and l.created_at >= start_at and l.created_at < end_at),
      'qualified', (select count(*) from public.leads l where l.tenant_id = target_tenant_id and l.stage_key = 'qualified' and l.created_at >= start_at and l.created_at < end_at),
      'converted', (select count(*) from public.leads l where l.tenant_id = target_tenant_id and l.created_at >= start_at and l.created_at < end_at and exists (select 1 from public.lead_stage_history h join public.lead_pipeline_stages ps on ps.tenant_id = h.tenant_id and ps.stage_key = h.to_stage_key where h.tenant_id = l.tenant_id and h.lead_id = l.id and ps.is_won)),
      'converted_in_period', (select count(distinct h.lead_id) from public.lead_stage_history h join public.lead_pipeline_stages ps on ps.tenant_id = h.tenant_id and ps.stage_key = h.to_stage_key where h.tenant_id = target_tenant_id and ps.is_won and h.created_at >= start_at and h.created_at < end_at),
      'lost', (select count(distinct h.lead_id) from public.lead_stage_history h join public.lead_pipeline_stages ps on ps.tenant_id = h.tenant_id and ps.stage_key = h.to_stage_key where h.tenant_id = target_tenant_id and ps.is_lost and h.created_at >= start_at and h.created_at < end_at),
      'by_source', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'count', s.total) order by s.total desc) from (select source, count(*) total from public.leads where tenant_id = target_tenant_id and created_at >= start_at and created_at < end_at group by source) s), '[]'::jsonb),
      'by_stage', coalesce((select jsonb_agg(jsonb_build_object('stage_key', s.stage_key, 'label', s.label, 'count', s.total) order by s.sort_order) from (select l.stage_key, ps.label, ps.sort_order, count(*) total from public.leads l join public.lead_pipeline_stages ps on ps.tenant_id = l.tenant_id and ps.stage_key = l.stage_key where l.tenant_id = target_tenant_id and l.created_at >= start_at and l.created_at < end_at group by l.stage_key, ps.label, ps.sort_order) s), '[]'::jsonb),
      'by_agent', coalesce((select jsonb_agg(jsonb_build_object('agent_id', s.assigned_to, 'agent_name', coalesce(p.full_name, 'Unassigned'), 'leads', s.total, 'converted', s.converted) order by s.total desc) from (select l.assigned_to, count(*) total, count(*) filter (where exists (select 1 from public.lead_stage_history h join public.lead_pipeline_stages ps on ps.tenant_id = h.tenant_id and ps.stage_key = h.to_stage_key where h.tenant_id = l.tenant_id and h.lead_id = l.id and ps.is_won)) converted from public.leads l where l.tenant_id = target_tenant_id and l.created_at >= start_at and l.created_at < end_at group by l.assigned_to) s left join public.profiles p on p.id = s.assigned_to), '[]'::jsonb),
      'conversion_by_source', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'leads', s.total, 'converted', s.converted) order by s.total desc) from (select l.source, count(*) total, count(*) filter (where exists (select 1 from public.lead_stage_history h join public.lead_pipeline_stages ps on ps.tenant_id = h.tenant_id and ps.stage_key = h.to_stage_key where h.tenant_id = l.tenant_id and h.lead_id = l.id and ps.is_won)) converted from public.leads l where l.tenant_id = target_tenant_id and l.created_at >= start_at and l.created_at < end_at group by l.source) s), '[]'::jsonb)
    ),
    'properties', jsonb_build_object(
      'total', (select count(*) from public.properties p where p.tenant_id = target_tenant_id),
      'available', (select count(*) from public.properties p where p.tenant_id = target_tenant_id and p.status = 'available'),
      'sold', (select count(*) from public.properties p where p.tenant_id = target_tenant_id and p.status = 'sold'),
      'rented', (select count(*) from public.properties p where p.tenant_id = target_tenant_id and p.status = 'rented'),
      'published', (select count(*) from public.properties p where p.tenant_id = target_tenant_id and p.is_published)
    ),
    'operations', jsonb_build_object(
      'pending_tasks', (select count(*) from public.tasks t where t.tenant_id = target_tenant_id and t.status in ('pending','in_progress')),
      'overdue_tasks', (select count(*) from public.tasks t where t.tenant_id = target_tenant_id and t.status in ('pending','in_progress') and t.due_at < now()),
      'upcoming_visits', (select count(*) from public.site_visits v where v.tenant_id = target_tenant_id and v.scheduled_at >= now() and v.status in ('requested','scheduled','confirmed','rescheduled')),
      'completed_visits', (select count(*) from public.site_visits v where v.tenant_id = target_tenant_id and v.status = 'completed' and v.updated_at >= start_at and v.updated_at < end_at),
      'visits_by_status', coalesce((select jsonb_agg(jsonb_build_object('status', s.status, 'count', s.total) order by s.total desc) from (select status, count(*) total from public.site_visits where tenant_id = target_tenant_id and scheduled_at >= start_at and scheduled_at < end_at group by status) s), '[]'::jsonb),
      'tasks_by_status', coalesce((select jsonb_agg(jsonb_build_object('status', s.status, 'count', s.total) order by s.total desc) from (select status, count(*) total from public.tasks where tenant_id = target_tenant_id and created_at >= start_at and created_at < end_at group by status) s), '[]'::jsonb)
    ),
    'property_performance', coalesce((select jsonb_agg(jsonb_build_object('property_id', s.property_id, 'property_title', s.property_title, 'interest_count', s.interest_count, 'visit_count', s.visit_count) order by s.interest_count desc, s.visit_count desc) from (select p.id property_id, p.title property_title, count(distinct li.lead_id) interest_count, count(distinct v.id) visit_count from public.properties p left join public.lead_property_interest li on li.tenant_id = p.tenant_id and li.property_id = p.id and li.created_at >= start_at and li.created_at < end_at left join public.site_visits v on v.tenant_id = p.tenant_id and v.property_id = p.id and v.scheduled_at >= start_at and v.scheduled_at < end_at where p.tenant_id = target_tenant_id group by p.id, p.title order by count(distinct li.lead_id) desc, count(distinct v.id) desc limit 20) s), '[]'::jsonb),
    'lost_reasons', coalesce((select jsonb_agg(jsonb_build_object('reason', coalesce(r.reason, 'Not specified'), 'count', r.total) order by r.total desc) from (select h.note as reason, count(distinct h.lead_id) total from public.lead_stage_history h join public.lead_pipeline_stages ps on ps.tenant_id = h.tenant_id and ps.stage_key = h.to_stage_key where h.tenant_id = target_tenant_id and ps.is_lost and h.created_at >= start_at and h.created_at < end_at group by h.note) r), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.get_tenant_report_metrics(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.get_tenant_report_metrics(uuid, timestamptz, timestamptz) to authenticated, service_role;

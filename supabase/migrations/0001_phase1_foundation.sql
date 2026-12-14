-- ElvoraGo Real Estate Platform — Phase 1 foundation
-- Run with Supabase CLI: supabase db push

create extension if not exists pgcrypto;

create type public.app_role as enum ('platform_super_admin', 'business_owner', 'business_admin', 'manager', 'agent');
create type public.listing_type as enum ('buy', 'rent', 'lease');
create type public.property_category as enum ('residential', 'commercial');
create type public.property_status as enum ('draft', 'available', 'under_negotiation', 'booked', 'sold', 'rented', 'unavailable', 'archived');
create type public.furnishing_type as enum ('unfurnished', 'semi_furnished', 'fully_furnished', 'not_applicable');

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  phone text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 140),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  custom_domain text,
  custom_domain_verified_at timestamptz,
  logo_url text,
  phone text,
  email text,
  address text,
  website_enabled boolean not null default true,
  is_active boolean not null default true,
  website_settings jsonb not null default '{}'::jsonb,
  seo_settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.platform_admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null default 'agent' check (role <> 'platform_super_admin'),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, user_id)
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  description text not null
);

create table public.role_permissions (
  role public.app_role not null,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (role, permission_id)
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  city text,
  state text,
  country text not null default 'India',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, name),
  unique (tenant_id, id)
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  property_code text,
  slug text not null,
  title text not null check (char_length(title) between 5 and 140),
  description text,
  listing_type public.listing_type not null,
  property_category public.property_category not null,
  property_type text not null,
  status public.property_status not null default 'draft',
  price numeric(16,2) check (price is null or price >= 0),
  currency char(3) not null default 'INR',
  locality text,
  city text not null,
  state text,
  country text not null default 'India',
  latitude numeric(10,7),
  longitude numeric(10,7),
  area numeric(14,2) check (area is null or area >= 0),
  area_unit text not null default 'sq.ft.',
  bedrooms smallint check (bedrooms is null or bedrooms >= 0),
  bathrooms smallint check (bathrooms is null or bathrooms >= 0),
  floors smallint check (floors is null or floors >= 0),
  furnishing public.furnishing_type not null default 'not_applicable',
  parking_spaces smallint check (parking_spaces is null or parking_spaces >= 0),
  availability text,
  featured boolean not null default false,
  is_published boolean not null default false,
  published_at timestamptz,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, slug),
  unique (tenant_id, property_code),
  unique (tenant_id, id),
  check (latitude is null or latitude between -90 and 90),
  check (longitude is null or longitude between -180 and 180),
  check (not is_published or status = 'available')
);

create table public.property_images (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  property_id uuid not null,
  image_url text not null,
  storage_path text not null,
  alt_text text,
  is_cover boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (tenant_id, property_id) references public.properties(tenant_id, id) on delete cascade,
  unique (tenant_id, storage_path)
);

create table public.amenities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, name),
  unique (tenant_id, id)
);

create table public.property_amenities (
  tenant_id uuid not null,
  property_id uuid not null,
  amenity_id uuid not null,
  primary key (tenant_id, property_id, amenity_id),
  foreign key (tenant_id, property_id) references public.properties(tenant_id, id) on delete cascade,
  foreign key (tenant_id, amenity_id) references public.amenities(tenant_id, id) on delete cascade
);

-- Phase 1 captures website enquiries. Full lead/CRM workflows are intentionally Phase 2.
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  property_id uuid,
  name text not null check (char_length(name) between 2 and 100),
  phone text not null,
  email text,
  message text,
  source text not null default 'website',
  preferred_visit_at timestamptz,
  consent_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (tenant_id, property_id) references public.properties(tenant_id, id) on delete restrict
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_name text not null,
  content text not null,
  role_label text,
  rating smallint check (rating between 1 and 5),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, id)
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  question text not null,
  answer text not null,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create unique index idx_tenants_custom_domain on public.tenants(lower(custom_domain)) where custom_domain is not null;
create index idx_tenant_memberships_user on public.tenant_memberships(user_id, is_active);
create index idx_properties_tenant_status on public.properties(tenant_id, status, is_published);
create index idx_properties_tenant_city on public.properties(tenant_id, city);
create index idx_properties_tenant_purpose on public.properties(tenant_id, listing_type, property_category);
create index idx_properties_tenant_price on public.properties(tenant_id, price) where is_published = true;
create index idx_properties_tenant_created on public.properties(tenant_id, created_at desc);
create index idx_properties_assigned_to on public.properties(tenant_id, assigned_to);
create index idx_property_images_property on public.property_images(tenant_id, property_id, sort_order);
create index idx_property_amenities_amenity on public.property_amenities(tenant_id, amenity_id);
create index idx_inquiries_tenant_created on public.inquiries(tenant_id, created_at desc);
create index idx_inquiries_property on public.inquiries(tenant_id, property_id);
create index idx_locations_tenant_city on public.locations(tenant_id, city);
create index idx_faqs_tenant_published on public.faqs(tenant_id, is_published, sort_order);
create index idx_testimonials_tenant_published on public.testimonials(tenant_id, is_published, sort_order);
create index idx_audit_logs_tenant_created on public.audit_logs(tenant_id, created_at desc);

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger tenants_updated_at before update on public.tenants for each row execute function public.set_updated_at();

create or replace function public.reset_custom_domain_verification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.custom_domain is distinct from old.custom_domain then
    new.custom_domain_verified_at = null;
  end if;
  return new;
end;
$$;
create trigger tenants_reset_custom_domain_verification before update of custom_domain on public.tenants
for each row execute function public.reset_custom_domain_verification();
create trigger memberships_updated_at before update on public.tenant_memberships for each row execute function public.set_updated_at();
create trigger properties_updated_at before update on public.properties for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), new.raw_user_meta_data ->> 'avatar_url')
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();


create or replace function public.try_uuid(value text)
returns uuid language plpgsql immutable set search_path = public as $$
begin
  return value::uuid;
exception when others then
  return null;
end;
$$;

create or replace function public.is_active_tenant_member(target_tenant_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = target_tenant_id and tm.user_id = auth.uid() and tm.is_active = true
  );
$$;

create or replace function public.has_tenant_role(target_tenant_id uuid, allowed_roles public.app_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = target_tenant_id and tm.user_id = auth.uid()
      and tm.is_active = true and tm.role = any(allowed_roles)
  );
$$;

create or replace function public.has_tenant_permission(target_tenant_id uuid, required_permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.tenant_memberships tm
    join public.role_permissions rp on rp.role = tm.role
    join public.permissions p on p.id = rp.permission_id
    where tm.tenant_id = target_tenant_id and tm.user_id = auth.uid()
      and tm.is_active = true and p.key = required_permission
  );
$$;


create or replace function public.can_manage_property_media(target_tenant_id uuid, target_property_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_tenant_permission(target_tenant_id, 'properties.manage')
    and exists (select 1 from public.properties p where p.tenant_id = target_tenant_id and p.id = target_property_id);
$$;

-- Limit helper-function execution to authenticated application/storage requests.
revoke all on function public.try_uuid(text) from public;
revoke all on function public.is_active_tenant_member(uuid) from public;
revoke all on function public.has_tenant_role(uuid, public.app_role[]) from public;
revoke all on function public.has_tenant_permission(uuid, text) from public;
revoke all on function public.can_manage_property_media(uuid, uuid) from public;
grant execute on function public.try_uuid(text) to authenticated;
grant execute on function public.is_active_tenant_member(uuid) to authenticated;
grant execute on function public.has_tenant_role(uuid, public.app_role[]) to authenticated;
grant execute on function public.has_tenant_permission(uuid, text) to authenticated;
grant execute on function public.can_manage_property_media(uuid, uuid) to authenticated;

-- Explicit API privileges complement RLS. Policies remain the row-level tenant boundary.
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant select on public.tenants, public.locations, public.properties, public.property_images,
  public.amenities, public.property_amenities, public.testimonials, public.faqs to anon, authenticated;
grant select, update on public.profiles to authenticated;
revoke update on public.tenants from authenticated;
grant update (name, custom_domain, logo_url, phone, email, address, website_settings, seo_settings) on public.tenants to authenticated;
grant select, insert, update, delete on public.tenant_memberships to authenticated;
grant select on public.permissions, public.role_permissions to authenticated;
grant select, insert, update, delete on public.locations, public.properties, public.property_images,
  public.amenities, public.property_amenities, public.testimonials, public.faqs to authenticated;
grant insert on public.inquiries to anon, authenticated;
grant select on public.inquiries, public.audit_logs to authenticated;
revoke all on public.platform_admins from anon, authenticated;

-- RLS is the tenant-isolation boundary. The service role is reserved for trusted server tasks.
alter table public.profiles enable row level security;
alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.platform_admins enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.locations enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;
alter table public.amenities enable row level security;
alter table public.property_amenities enable row level security;
alter table public.inquiries enable row level security;
alter table public.testimonials enable row level security;
alter table public.faqs enable row level security;
alter table public.audit_logs enable row level security;

create policy "Users can view their own profile" on public.profiles for select to authenticated using (id = auth.uid() or exists (
  select 1 from public.tenant_memberships own
  join public.tenant_memberships peer on peer.tenant_id = own.tenant_id
  where own.user_id = auth.uid() and own.is_active and peer.user_id = profiles.id and peer.is_active
));
create policy "Users can update their own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "Public can view enabled tenant websites" on public.tenants for select to anon, authenticated using (is_active and website_enabled);
create policy "Members can view their tenant" on public.tenants for select to authenticated using (public.is_active_tenant_member(id));
create policy "Owners and admins can update tenant settings" on public.tenants for update to authenticated
  using (public.has_tenant_role(id, array['business_owner','business_admin']::public.app_role[]))
  with check (public.has_tenant_role(id, array['business_owner','business_admin']::public.app_role[]));

create policy "Members can view tenant memberships" on public.tenant_memberships for select to authenticated using (user_id = auth.uid() or public.is_active_tenant_member(tenant_id));
create policy "Owners and admins can manage memberships" on public.tenant_memberships for all to authenticated
  using (public.has_tenant_permission(tenant_id, 'team.manage'))
  with check (public.has_tenant_permission(tenant_id, 'team.manage'));

create policy "Signed in users can view permissions" on public.permissions for select to authenticated using (true);
create policy "Signed in users can view role permissions" on public.role_permissions for select to authenticated using (true);

create policy "Members can view locations" on public.locations for select to authenticated using (public.has_tenant_permission(tenant_id, 'properties.read'));
create policy "Public can view active locations" on public.locations for select to anon, authenticated using (
  is_active and exists (select 1 from public.tenants t where t.id = locations.tenant_id and t.is_active and t.website_enabled)
);
create policy "Managers can manage locations" on public.locations for all to authenticated
  using (public.has_tenant_permission(tenant_id, 'website.manage'))
  with check (public.has_tenant_permission(tenant_id, 'website.manage'));

create policy "Public can view published available properties" on public.properties for select to anon, authenticated
  using (is_published and status = 'available' and exists (select 1 from public.tenants t where t.id = properties.tenant_id and t.is_active and t.website_enabled));
create policy "Members can view tenant properties" on public.properties for select to authenticated using (public.has_tenant_permission(tenant_id, 'properties.read'));
create policy "Managers can create properties" on public.properties for insert to authenticated
  with check (public.has_tenant_permission(tenant_id, 'properties.manage'));
create policy "Managers can update properties" on public.properties for update to authenticated
  using (public.has_tenant_permission(tenant_id, 'properties.manage'))
  with check (public.has_tenant_permission(tenant_id, 'properties.manage'));
create policy "Managers can delete properties" on public.properties for delete to authenticated
  using (public.has_tenant_permission(tenant_id, 'properties.manage'));

create policy "Public can view images of public properties" on public.property_images for select to anon, authenticated
  using (exists (select 1 from public.properties p where p.id = property_images.property_id and p.tenant_id = property_images.tenant_id and p.is_published and p.status = 'available'));
create policy "Members can view tenant property images" on public.property_images for select to authenticated using (public.has_tenant_permission(tenant_id, 'properties.read'));
create policy "Managers can add property images" on public.property_images for insert to authenticated
  with check (public.has_tenant_permission(tenant_id, 'properties.manage'));
create policy "Managers can edit property images" on public.property_images for update to authenticated
  using (public.has_tenant_permission(tenant_id, 'properties.manage'))
  with check (public.has_tenant_permission(tenant_id, 'properties.manage'));
create policy "Managers can delete property images" on public.property_images for delete to authenticated
  using (public.has_tenant_permission(tenant_id, 'properties.manage'));

create policy "Public can view tenant amenities" on public.amenities for select to anon, authenticated using (
  exists (select 1 from public.tenants t where t.id = amenities.tenant_id and t.is_active and t.website_enabled)
);
create policy "Managers can manage amenities" on public.amenities for all to authenticated
  using (public.has_tenant_permission(tenant_id, 'properties.manage'))
  with check (public.has_tenant_permission(tenant_id, 'properties.manage'));

create policy "Public can view amenities on public properties" on public.property_amenities for select to anon, authenticated using (
  exists (select 1 from public.properties p where p.id = property_amenities.property_id and p.tenant_id = property_amenities.tenant_id and p.is_published and p.status = 'available')
);
create policy "Managers can manage property amenities" on public.property_amenities for all to authenticated
  using (public.has_tenant_permission(tenant_id, 'properties.manage'))
  with check (public.has_tenant_permission(tenant_id, 'properties.manage'));

create policy "Website visitors can submit enquiries" on public.inquiries for insert to anon, authenticated
  with check (
    exists (select 1 from public.tenants t where t.id = inquiries.tenant_id and t.is_active and t.website_enabled)
    and (property_id is null or exists (select 1 from public.properties p where p.id = inquiries.property_id and p.tenant_id = inquiries.tenant_id and p.is_published and p.status = 'available'))
  );
create policy "Managers can review enquiries" on public.inquiries for select to authenticated
  using (public.has_tenant_permission(tenant_id, 'inquiries.read'));

create policy "Public can view published testimonials" on public.testimonials for select to anon, authenticated using (
  is_published and exists (select 1 from public.tenants t where t.id = testimonials.tenant_id and t.is_active and t.website_enabled)
);
create policy "Managers can manage testimonials" on public.testimonials for all to authenticated
  using (public.has_tenant_permission(tenant_id, 'website.manage'))
  with check (public.has_tenant_permission(tenant_id, 'website.manage'));

create policy "Public can view published FAQs" on public.faqs for select to anon, authenticated using (
  is_published and exists (select 1 from public.tenants t where t.id = faqs.tenant_id and t.is_active and t.website_enabled)
);
create policy "Managers can manage FAQs" on public.faqs for all to authenticated
  using (public.has_tenant_permission(tenant_id, 'website.manage'))
  with check (public.has_tenant_permission(tenant_id, 'website.manage'));

create policy "Managers can view audit logs" on public.audit_logs for select to authenticated
  using (tenant_id is not null and public.has_tenant_permission(tenant_id, 'audit.read'));

-- Public read / tenant-scoped write for property media. Object path: tenant UUID / property UUID / file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-media', 'property-media', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can view property media" on storage.objects for select to anon, authenticated using (bucket_id = 'property-media');
create policy "Members can upload property media" on storage.objects for insert to authenticated with check (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] is not null
  and public.can_manage_property_media(public.try_uuid((storage.foldername(name))[1]), public.try_uuid((storage.foldername(name))[2]))
);
create policy "Managers can update property media" on storage.objects for update to authenticated
  using (bucket_id = 'property-media' and public.can_manage_property_media(public.try_uuid((storage.foldername(name))[1]), public.try_uuid((storage.foldername(name))[2])))
  with check (bucket_id = 'property-media' and public.can_manage_property_media(public.try_uuid((storage.foldername(name))[1]), public.try_uuid((storage.foldername(name))[2])));
create policy "Managers can delete property media" on storage.objects for delete to authenticated
  using (bucket_id = 'property-media' and public.can_manage_property_media(public.try_uuid((storage.foldername(name))[1]), public.try_uuid((storage.foldername(name))[2])));

-- Minimal initial permissions catalog; granular enforcement remains in app_role RLS policies.
insert into public.permissions (key, description) values
  ('properties.read', 'View tenant properties'),
  ('properties.manage', 'Create and update tenant properties'),
  ('website.manage', 'Manage website and business settings'),
  ('inquiries.read', 'Review website enquiries'),
  ('team.manage', 'Manage workspace memberships'),
  ('audit.read', 'View workspace audit logs')
on conflict (key) do nothing;

-- Default role grants are data-driven and can be changed by a trusted platform operator.
insert into public.role_permissions (role, permission_id)
select 'business_owner'::public.app_role, p.id from public.permissions p
where p.key in ('properties.read','properties.manage','website.manage','inquiries.read','team.manage','audit.read')
union all
select 'business_admin'::public.app_role, p.id from public.permissions p
where p.key in ('properties.read','properties.manage','website.manage','inquiries.read','team.manage','audit.read')
union all
select 'manager'::public.app_role, p.id from public.permissions p
where p.key in ('properties.read','properties.manage','website.manage','inquiries.read','audit.read')
union all
select 'agent'::public.app_role, p.id from public.permissions p
where p.key in ('properties.read')
on conflict (role, permission_id) do nothing;

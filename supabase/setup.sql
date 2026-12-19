-- ResolveEye — complete database setup (all migrations in order).
-- Paste into Supabase Dashboard → SQL Editor → New query → Run. Run it once on an empty project.

-- >>> migrations/20261218000001_schema.sql
-- =====================================================================
-- ResolveEye — core schema
-- Tables, enums, constraints and indexes. Business logic lives in
-- 20261218000002_functions.sql, access rules in 20261218000003_security.sql.
-- =====================================================================

-- ---------- Enums ----------
create type public.user_role as enum ('user', 'management', 'admin');
create type public.management_status as enum ('none', 'pending', 'approved', 'rejected');
create type public.place_category as enum ('restaurant', 'hostel', 'pg');
create type public.approval_status as enum ('pending', 'approved', 'rejected');
create type public.complaint_severity as enum ('low', 'medium', 'high', 'critical');
create type public.complaint_status as enum (
  'reported',     -- saved, no management assigned to the place yet
  'sent',         -- available to the place's management
  'responded',    -- management replied
  'in_progress',  -- "Being fixed"
  'resolved',     -- management says it is fixed; awaiting user confirmation
  'reopened',     -- user disputed the resolution
  'closed',       -- user confirmed and left feedback
  'withdrawn',    -- user cancelled before management action
  'rejected'      -- removed by an admin (fake / inappropriate)
);
create type public.report_status as enum ('open', 'actioned', 'dismissed');

-- ---------- Profiles (1:1 with auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100),
  email text not null,
  phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  avatar_url text,
  role public.user_role not null default 'user',
  management_status public.management_status not null default 'none',
  organization_name text check (organization_name is null or char_length(organization_name) <= 120),
  is_suspended boolean not null default false,
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);
create index profiles_management_status_idx on public.profiles (management_status) where management_status = 'pending';

-- ---------- Issue categories (admin managed) ----------
create table public.issue_categories (
  slug text primary key check (slug ~ '^[a-z][a-z_]{1,39}$'),
  label text not null check (char_length(label) between 2 and 60),
  description text check (description is null or char_length(description) <= 200),
  icon text not null default 'circle-dot',
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.issue_categories (slug, label, description, icon, sort_order) values
  ('cleanliness_hygiene', 'Cleanliness & Hygiene', 'Dirty rooms, washrooms, kitchens or dining areas', 'sparkles', 10),
  ('food_quality', 'Food Quality', 'Stale, undercooked, contaminated or poor quality food', 'utensils', 20),
  ('water_supply', 'Water Supply', 'No water, low pressure, dirty or unsafe drinking water', 'droplets', 30),
  ('electricity', 'Electricity', 'Power cuts, faulty wiring, broken lights or appliances', 'zap', 40),
  ('maintenance', 'Maintenance', 'Broken furniture, leaks, damaged fixtures or repairs', 'wrench', 50),
  ('safety', 'Safety', 'Security, fire safety, locks or unsafe conditions', 'shield-alert', 60),
  ('staff_behaviour', 'Staff Behaviour', 'Rude, unhelpful or inappropriate behaviour by staff', 'user-x', 70),
  ('facilities', 'Facilities', 'Wi-Fi, laundry, parking, common areas and amenities', 'building', 80),
  ('other', 'Other', 'Anything that does not fit the categories above', 'circle-dot', 999);

-- ---------- Places ----------
create table public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  category public.place_category not null,
  description text check (description is null or char_length(description) <= 2000),
  address text not null check (char_length(address) between 5 and 300),
  city text not null check (char_length(city) between 2 and 80),
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  image_url text,
  contact_phone text,
  contact_email text,
  show_contact boolean not null default false,
  management_id uuid references public.profiles (id) on delete set null,
  approval_status public.approval_status not null default 'pending',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index places_listing_idx on public.places (approval_status, category, created_at desc);
create index places_management_idx on public.places (management_id);
create index places_city_idx on public.places (lower(city));

-- ---------- Complaints ----------
create sequence public.complaint_number_seq start 1001;

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  complaint_number text not null unique,
  user_id uuid not null references public.profiles (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 5 and 150),
  description text not null check (char_length(btrim(description)) between 20 and 5000),
  category text not null references public.issue_categories (slug),
  severity public.complaint_severity not null default 'medium',
  status public.complaint_status not null default 'reported',
  location_details text check (location_details is null or char_length(location_details) <= 200),
  occurred_at timestamptz,
  is_public boolean not null default true,
  support_count integer not null default 0 check (support_count >= 0),
  reopen_count integer not null default 0 check (reopen_count >= 0),
  first_response_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  moderation_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index complaints_user_idx on public.complaints (user_id, created_at desc);
create index complaints_place_status_idx on public.complaints (place_id, status);
create index complaints_place_created_idx on public.complaints (place_id, created_at desc);
create index complaints_public_idx on public.complaints (created_at desc) where is_public;

-- ---------- Evidence ----------
create table public.complaint_evidence (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) <= 200),
  file_type text not null check (file_type in ('image', 'video')),
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 20 * 1024 * 1024),
  uploaded_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index complaint_evidence_complaint_idx on public.complaint_evidence (complaint_id);

-- ---------- Status history (timeline) ----------
create table public.complaint_updates (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  updated_by uuid references public.profiles (id) on delete set null,
  old_status public.complaint_status,
  new_status public.complaint_status not null,
  message text check (message is null or char_length(message) <= 2000),
  created_at timestamptz not null default now()
);
create index complaint_updates_complaint_idx on public.complaint_updates (complaint_id, created_at);

-- ---------- Management responses ----------
create table public.complaint_responses (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  management_id uuid references public.profiles (id) on delete set null,
  response text not null check (char_length(btrim(response)) between 2 and 3000),
  created_at timestamptz not null default now()
);
create index complaint_responses_complaint_idx on public.complaint_responses (complaint_id, created_at);

-- ---------- Community support ----------
create table public.complaint_support (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (complaint_id, user_id)
);
create index complaint_support_user_idx on public.complaint_support (user_id);

-- ---------- Community comments / additional information ----------
create table public.complaint_comments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 2 and 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index complaint_comments_complaint_idx on public.complaint_comments (complaint_id, created_at);

-- ---------- AI analysis (suggestions only, never decisions) ----------
create table public.complaint_ai_analysis (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null unique references public.complaints (id) on delete cascade,
  suggested_category text,
  suggested_severity public.complaint_severity,
  summary text check (summary is null or char_length(summary) <= 500),
  next_steps text[] not null default '{}',
  model text,
  created_at timestamptz not null default now()
);

-- ---------- Feedback ----------
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null unique references public.complaints (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  problem_solved boolean not null,
  effectiveness_rating smallint not null check (effectiveness_rating between 1 and 5),
  speed_rating smallint not null check (speed_rating between 1 and 5),
  responsiveness_rating smallint not null check (responsiveness_rating between 1 and 5),
  satisfaction_rating smallint not null check (satisfaction_rating between 1 and 5),
  comments text check (comments is null or char_length(comments) <= 1000),
  created_at timestamptz not null default now()
);
create index feedback_user_idx on public.feedback (user_id);

-- ---------- Notifications ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where not is_read;

-- ---------- Moderation reports ----------
create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  complaint_id uuid references public.complaints (id) on delete cascade,
  comment_id uuid references public.complaint_comments (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(complaint_id, comment_id) = 1)
);
create unique index content_reports_unique_complaint on public.content_reports (reporter_id, complaint_id) where complaint_id is not null;
create unique index content_reports_unique_comment on public.content_reports (reporter_id, comment_id) where comment_id is not null;
create index content_reports_status_idx on public.content_reports (status, created_at desc);

-- ---------- Audit log ----------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------- AI usage (rate limiting) ----------
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage (user_id, created_at desc);

-- >>> migrations/20261218000002_functions.sql
-- =====================================================================
-- ResolveEye — business logic
-- All state transitions run inside SECURITY DEFINER functions that check
-- the caller's permissions themselves. Clients can never write a status,
-- a timeline entry, a notification or an audit record directly.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Permission helpers (used by RLS policies and RPCs)
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and not is_suspended
  );
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not is_suspended);
$$;

create or replace function public.is_approved_manager()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'management' and management_status = 'approved' and not is_suspended
  );
$$;

create or replace function public.is_place_manager(p_place uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.places pl
    join public.profiles pr on pr.id = pl.management_id
    where pl.id = p_place
      and pl.management_id = auth.uid()
      and pr.role = 'management'
      and not pr.is_suspended
  );
$$;

create or replace function public.can_view_complaint(p_complaint uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.complaints c
    where c.id = p_complaint
      and (
        c.user_id = auth.uid()
        or public.is_admin()
        or public.is_place_manager(c.place_id)
        or (c.is_public and c.status not in ('rejected', 'withdrawn'))
      )
  );
$$;

-- True when the caller is a regular API client (anon / authenticated),
-- false inside SECURITY DEFINER functions and for the service role.
create or replace function public.is_direct_api_call()
returns boolean language sql stable set search_path = '' as $$
  select current_user in ('anon', 'authenticated');
$$;

-- ---------------------------------------------------------------------
-- Internal helpers (not callable by clients)
-- ---------------------------------------------------------------------
create or replace function public.notify(p_user uuid, p_title text, p_message text, p_link text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, message, link)
  select p_user, p_title, left(p_message, 500), p_link
  where p_user is not null;
$$;

create or replace function public.notify_admins(p_title text, p_message text, p_link text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, message, link)
  select id, p_title, left(p_message, 500), p_link
  from public.profiles where role = 'admin' and not is_suspended;
$$;

create or replace function public.log_audit(p_action text, p_entity_type text, p_entity_id uuid, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

-- Changes a complaint's status and records the change in the timeline.
create or replace function public.set_complaint_status(
  p_complaint uuid, p_new public.complaint_status, p_actor uuid, p_message text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old public.complaint_status;
begin
  select status into v_old from public.complaints where id = p_complaint for update;
  if v_old is null then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;

  update public.complaints set
    status = p_new,
    updated_at = now(),
    resolved_at = case when p_new = 'resolved' then now()
                       when p_new = 'reopened' then null
                       else resolved_at end,
    closed_at = case when p_new in ('closed', 'withdrawn', 'rejected') then now() else closed_at end
  where id = p_complaint;

  insert into public.complaint_updates (complaint_id, updated_by, old_status, new_status, message, created_at)
  values (p_complaint, p_actor, v_old, p_new, nullif(btrim(p_message), ''), clock_timestamp());
end;
$$;

-- Short display name used for public comment authors: "Aarav S."
create or replace function public.display_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when position(' ' in btrim(full_name)) > 0
      then split_part(btrim(full_name), ' ', 1) || ' ' || left(split_part(btrim(full_name), ' ', 2), 1) || '.'
    else btrim(full_name)
  end
  from public.profiles where id = p_user;
$$;

-- ---------------------------------------------------------------------
-- Generic triggers
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := left(nullif(btrim(v_meta ->> 'full_name'), ''), 100);
  v_phone text := nullif(btrim(v_meta ->> 'phone'), '');
  v_wants_mgmt boolean := lower(coalesce(v_meta ->> 'wants_management', 'false')) = 'true';
  v_org text := left(nullif(btrim(v_meta ->> 'organization_name'), ''), 120);
begin
  if v_name is null or char_length(v_name) < 2 then
    v_name := 'ResolveEye user';
  end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9 ()-]{7,20}$' then
    v_phone := null;
  end if;

  insert into public.profiles (id, full_name, email, phone, management_status, organization_name)
  values (
    new.id, v_name, coalesce(new.email, ''), v_phone,
    case when v_wants_mgmt then 'pending'::public.management_status else 'none'::public.management_status end,
    case when v_wants_mgmt then v_org end
  );

  if v_wants_mgmt then
    perform public.notify_admins(
      'New management account request',
      v_name || coalesce(' (' || v_org || ')', '') || ' has requested a management account.',
      '/admin/approvals'
    );
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- Users may only edit their name, phone, avatar and organisation name.
create or replace function public.profiles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_direct_api_call() then
    new.id := old.id;
    new.email := old.email;
    new.role := old.role;
    new.management_status := old.management_status;
    new.is_suspended := old.is_suspended;
    new.suspended_reason := old.suspended_reason;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------
-- Places
-- ---------------------------------------------------------------------
-- Deliberately NOT security definer: is_direct_api_call() must see the caller's role.
create or replace function public.places_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if public.is_direct_api_call() and not public.is_admin() then
      -- Management users can register their own place; it waits for admin approval.
      new.approval_status := 'pending';
      new.management_id := auth.uid();
      new.created_by := auth.uid();
    else
      new.created_by := coalesce(new.created_by, auth.uid());
    end if;
    new.created_at := now();
  else
    if public.is_direct_api_call() and not public.is_admin() then
      new.approval_status := old.approval_status;
      new.management_id := old.management_id;
      new.created_by := old.created_by;
    end if;
    new.created_at := old.created_at;
  end if;

  if new.management_id is not null and not exists (
    select 1 from public.profiles where id = new.management_id and role = 'management'
  ) then
    raise exception 'The selected manager does not have an approved management account' using errcode = '22023';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger places_before_write before insert or update on public.places
  for each row execute function public.places_before_write();

create or replace function public.places_after_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  if tg_op = 'INSERT' then
    if new.approval_status = 'pending' then
      perform public.notify_admins('New place awaiting approval', new.name || ' was submitted for review.', '/admin/places');
    end if;
    perform public.log_audit('place.created', 'place', new.id, jsonb_build_object('name', new.name, 'status', new.approval_status));
    return new;
  end if;

  -- Manager assigned or changed: hand over waiting complaints.
  if new.management_id is distinct from old.management_id then
    perform public.log_audit('place.manager_changed', 'place', new.id,
      jsonb_build_object('from', old.management_id, 'to', new.management_id));
    if new.management_id is not null then
      perform public.notify(new.management_id, 'Place assigned to you',
        'You now manage ' || new.name || '. New complaints will appear in your dashboard.', '/manage');
      for r in select id, complaint_number from public.complaints
               where place_id = new.id and status = 'reported' loop
        perform public.set_complaint_status(r.id, 'sent', null, 'Complaint sent to the management of ' || new.name);
        perform public.notify(new.management_id, 'New complaint ' || r.complaint_number,
          'A complaint at ' || new.name || ' is waiting for your response.', '/manage/complaints/' || r.id);
      end loop;
    end if;
  end if;

  if new.approval_status is distinct from old.approval_status then
    perform public.log_audit('place.' || new.approval_status::text, 'place', new.id, jsonb_build_object('name', new.name));
    perform public.notify(coalesce(new.management_id, new.created_by),
      'Place ' || new.approval_status::text,
      new.name || ' was ' || new.approval_status::text || ' by an administrator.', '/manage/performance');
  end if;
  return new;
end;
$$;

create trigger places_after_write after insert or update on public.places
  for each row execute function public.places_after_write();

-- ---------------------------------------------------------------------
-- Complaints
-- ---------------------------------------------------------------------
create or replace function public.complaints_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_place public.places%rowtype;
  v_last_hour integer;
  v_last_day integer;
begin
  select * into v_place from public.places where id = new.place_id;
  if not found or v_place.approval_status <> 'approved' then
    raise exception 'This place is not accepting complaints' using errcode = '22023';
  end if;

  if not exists (select 1 from public.issue_categories where slug = new.category and is_active) then
    raise exception 'Please choose a valid problem category' using errcode = '22023';
  end if;

  if new.occurred_at is not null and new.occurred_at > now() + interval '5 minutes' then
    raise exception 'The date of the problem cannot be in the future' using errcode = '22023';
  end if;

  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*) filter (where created_at > now() - interval '1 day')
    into v_last_hour, v_last_day
  from public.complaints where user_id = new.user_id and created_at > now() - interval '1 day';

  if v_last_hour >= 5 or v_last_day >= 15 then
    raise exception 'You have reached the complaint limit. Please try again later.' using errcode = '54000';
  end if;

  new.complaint_number := 'RE-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('public.complaint_number_seq')::text, 5, '0');
  new.status := case when v_place.management_id is not null then 'sent'::public.complaint_status else 'reported'::public.complaint_status end;
  new.title := btrim(new.title);
  new.description := btrim(new.description);
  new.support_count := 0;
  new.reopen_count := 0;
  new.first_response_at := null;
  new.resolved_at := null;
  new.closed_at := null;
  new.moderation_note := null;
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

create trigger complaints_before_insert before insert on public.complaints
  for each row execute function public.complaints_before_insert();

create or replace function public.complaints_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_place public.places%rowtype;
begin
  select * into v_place from public.places where id = new.place_id;

  insert into public.complaint_updates (complaint_id, updated_by, old_status, new_status, message, created_at)
  values (new.id, new.user_id, null, 'reported', 'Complaint submitted', clock_timestamp());

  perform public.notify(new.user_id, 'Complaint submitted',
    'Your complaint ' || new.complaint_number || ' about ' || v_place.name || ' has been registered.',
    '/complaints/' || new.id);

  if new.status = 'sent' then
    insert into public.complaint_updates (complaint_id, updated_by, old_status, new_status, message, created_at)
    values (new.id, null, 'reported', 'sent', 'Complaint sent to the management of ' || v_place.name, clock_timestamp());
    perform public.notify(v_place.management_id, 'New complaint ' || new.complaint_number,
      new.title || ' — reported at ' || v_place.name || '.', '/manage/complaints/' || new.id);
  end if;
  return new;
end;
$$;

create trigger complaints_after_insert after insert on public.complaints
  for each row execute function public.complaints_after_insert();

-- Reporters can edit the content of their complaint, nothing else.
create or replace function public.complaints_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_direct_api_call() then
    new.id := old.id;
    new.complaint_number := old.complaint_number;
    new.user_id := old.user_id;
    new.place_id := old.place_id;
    new.status := old.status;
    new.support_count := old.support_count;
    new.reopen_count := old.reopen_count;
    new.first_response_at := old.first_response_at;
    new.resolved_at := old.resolved_at;
    new.closed_at := old.closed_at;
    new.moderation_note := old.moderation_note;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger complaints_guard before update on public.complaints
  for each row execute function public.complaints_guard();

-- ---------------------------------------------------------------------
-- Evidence
-- ---------------------------------------------------------------------
create or replace function public.evidence_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.complaint_evidence where complaint_id = new.complaint_id) >= 5 then
    raise exception 'A complaint can have at most 5 evidence files' using errcode = '54000';
  end if;
  if split_part(new.storage_path, '/', 1) <> new.uploaded_by::text then
    raise exception 'Invalid evidence path' using errcode = '22023';
  end if;
  new.created_at := now();
  return new;
end;
$$;

create trigger evidence_before_insert before insert on public.complaint_evidence
  for each row execute function public.evidence_before_insert();

create or replace function public.evidence_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  select c.id, c.complaint_number, c.created_at, p.management_id
    into v_c
  from public.complaints c join public.places p on p.id = c.place_id
  where c.id = new.complaint_id;

  -- Evidence attached later (not as part of the original submission).
  if v_c.created_at < now() - interval '10 minutes' then
    perform public.notify(v_c.management_id, 'New evidence on ' || v_c.complaint_number,
      'The reporter attached additional evidence.', '/manage/complaints/' || v_c.id);
  end if;
  return new;
end;
$$;

create trigger evidence_after_insert after insert on public.complaint_evidence
  for each row execute function public.evidence_after_insert();

-- ---------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------
alter table public.complaint_comments add column author_name text not null default 'Resident';

create or replace function public.comments_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.complaint_comments
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'You are commenting too quickly. Please try again later.' using errcode = '54000';
  end if;
  new.author_name := coalesce(public.display_name(new.user_id), 'Resident');
  new.body := btrim(new.body);
  new.is_hidden := false;
  new.created_at := now();
  return new;
end;
$$;

create trigger comments_before_insert before insert on public.complaint_comments
  for each row execute function public.comments_before_insert();

create or replace function public.comments_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  select c.id, c.user_id, c.complaint_number, p.management_id
    into v_c
  from public.complaints c join public.places p on p.id = c.place_id
  where c.id = new.complaint_id;

  if new.user_id = v_c.user_id then
    perform public.notify(v_c.management_id, 'Reporter added information',
      'New information on complaint ' || v_c.complaint_number || '.', '/manage/complaints/' || v_c.id);
  else
    perform public.notify(v_c.user_id, 'New comment on your complaint',
      new.author_name || ' commented on ' || v_c.complaint_number || '.', '/complaints/' || v_c.id);
  end if;
  return new;
end;
$$;

create trigger comments_after_insert after insert on public.complaint_comments
  for each row execute function public.comments_after_insert();

-- ---------------------------------------------------------------------
-- Notifications: users may only toggle is_read
-- ---------------------------------------------------------------------
create or replace function public.notifications_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_direct_api_call() then
    new.id := old.id;
    new.user_id := old.user_id;
    new.title := old.title;
    new.message := old.message;
    new.link := old.link;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

create trigger notifications_guard before update on public.notifications
  for each row execute function public.notifications_guard();

-- ---------------------------------------------------------------------
-- Content reports
-- ---------------------------------------------------------------------
create or replace function public.content_reports_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.status := 'open';
  new.resolved_by := null;
  new.resolved_at := null;
  new.reason := btrim(new.reason);
  new.created_at := now();
  return new;
end;
$$;

create trigger content_reports_before_insert before insert on public.content_reports
  for each row execute function public.content_reports_before_insert();

-- =====================================================================
-- RPCs: reporter actions
-- =====================================================================
create or replace function public.withdraw_complaint(p_complaint uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  select c.*, p.management_id into v_c
  from public.complaints c join public.places p on p.id = c.place_id
  where c.id = p_complaint;

  if v_c.id is null or v_c.user_id <> auth.uid() then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;
  if v_c.status not in ('reported', 'sent') then
    raise exception 'A complaint can only be withdrawn before management responds' using errcode = '22023';
  end if;

  perform public.set_complaint_status(p_complaint, 'withdrawn', auth.uid(), 'Withdrawn by the reporter');
  perform public.notify(v_c.management_id, 'Complaint withdrawn',
    v_c.complaint_number || ' was withdrawn by the reporter.', '/manage/complaints/' || p_complaint);
end;
$$;

create or replace function public.reopen_complaint(p_complaint uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  select c.*, p.management_id into v_c
  from public.complaints c join public.places p on p.id = c.place_id
  where c.id = p_complaint
  for update of c;

  if v_c.id is null or v_c.user_id <> auth.uid() then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;
  if not public.is_active_user() then
    raise exception 'Your account is suspended' using errcode = '42501';
  end if;
  if v_c.status <> 'resolved' then
    raise exception 'Only resolved complaints can be reopened' using errcode = '22023';
  end if;
  if v_c.resolved_at < now() - interval '14 days' then
    raise exception 'Complaints can only be reopened within 14 days of resolution' using errcode = '22023';
  end if;
  if v_c.reopen_count >= 2 then
    raise exception 'This complaint has already been reopened twice. Please leave feedback instead.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then
    raise exception 'Please explain why the problem is not solved (at least 10 characters)' using errcode = '22023';
  end if;

  update public.complaints set reopen_count = reopen_count + 1 where id = p_complaint;
  perform public.set_complaint_status(p_complaint, 'reopened', auth.uid(), 'Reopened by reporter: ' || left(btrim(p_reason), 1000));
  perform public.notify(v_c.management_id, 'Complaint reopened',
    v_c.complaint_number || ' was reopened — the reporter says the problem is not solved.', '/manage/complaints/' || p_complaint);
  perform public.notify(v_c.user_id, 'Complaint reopened',
    'We have notified management that ' || v_c.complaint_number || ' is not solved.', '/complaints/' || p_complaint);
  perform public.log_audit('complaint.reopened', 'complaint', p_complaint, jsonb_build_object('reason', left(p_reason, 500)));
end;
$$;

create or replace function public.submit_feedback(
  p_complaint uuid,
  p_problem_solved boolean,
  p_effectiveness smallint,
  p_speed smallint,
  p_responsiveness smallint,
  p_satisfaction smallint,
  p_comments text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  select c.*, p.management_id into v_c
  from public.complaints c join public.places p on p.id = c.place_id
  where c.id = p_complaint
  for update of c;

  if v_c.id is null or v_c.user_id <> auth.uid() then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;
  if not public.is_active_user() then
    raise exception 'Your account is suspended' using errcode = '42501';
  end if;
  if v_c.status <> 'resolved' then
    raise exception 'Feedback can only be given after management marks the complaint as resolved' using errcode = '22023';
  end if;
  if exists (select 1 from public.feedback where complaint_id = p_complaint) then
    raise exception 'You have already rated this complaint' using errcode = '23505';
  end if;

  insert into public.feedback (
    complaint_id, user_id, problem_solved, effectiveness_rating, speed_rating,
    responsiveness_rating, satisfaction_rating, comments
  ) values (
    p_complaint, auth.uid(), p_problem_solved, p_effectiveness, p_speed,
    p_responsiveness, p_satisfaction, nullif(left(btrim(coalesce(p_comments, '')), 1000), '')
  );

  perform public.set_complaint_status(p_complaint, 'closed', auth.uid(),
    case when p_problem_solved then 'Reporter confirmed the resolution and left feedback'
         else 'Reporter closed the complaint and reported that the problem was not fully solved' end);
  perform public.notify(v_c.management_id, 'New feedback received',
    'The reporter rated the resolution of ' || v_c.complaint_number || '.', '/manage/complaints/' || p_complaint);
end;
$$;

create or replace function public.toggle_support(p_complaint uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Please sign in to support complaints' using errcode = '42501';
  end if;

  select * into v_c from public.complaints where id = p_complaint for update;
  if v_c.id is null or not v_c.is_public or v_c.status in ('withdrawn', 'rejected') then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;
  if v_c.user_id = auth.uid() then
    raise exception 'You cannot support your own complaint' using errcode = '22023';
  end if;

  if exists (select 1 from public.complaint_support where complaint_id = p_complaint and user_id = auth.uid()) then
    delete from public.complaint_support where complaint_id = p_complaint and user_id = auth.uid();
    update public.complaints set support_count = greatest(support_count - 1, 0) where id = p_complaint;
    return false;
  end if;

  if v_c.status = 'closed' then
    raise exception 'This complaint is closed' using errcode = '22023';
  end if;

  insert into public.complaint_support (complaint_id, user_id) values (p_complaint, auth.uid());
  update public.complaints set support_count = support_count + 1 where id = p_complaint;
  return true;
end;
$$;

create or replace function public.request_management_access(p_organization text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_p public.profiles%rowtype;
begin
  select * into v_p from public.profiles where id = auth.uid() for update;
  if not found or v_p.is_suspended then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if v_p.role <> 'user' or v_p.management_status not in ('none', 'rejected') then
    raise exception 'A management request is not possible for this account' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_organization, ''))) < 2 then
    raise exception 'Please enter the name of the place or business you manage' using errcode = '22023';
  end if;

  update public.profiles set management_status = 'pending', organization_name = left(btrim(p_organization), 120)
  where id = auth.uid();
  perform public.notify_admins('New management account request',
    v_p.full_name || ' (' || btrim(p_organization) || ') has requested a management account.', '/admin/approvals');
end;
$$;

-- =====================================================================
-- RPCs: management actions
-- =====================================================================
create or replace function public.respond_to_complaint(p_complaint uuid, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  select c.*, p.name as place_name into v_c
  from public.complaints c join public.places p on p.id = c.place_id
  where c.id = p_complaint
  for update of c;

  if v_c.id is null or not public.is_place_manager(v_c.place_id) then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;
  if v_c.status in ('closed', 'withdrawn', 'rejected') then
    raise exception 'This complaint is no longer active' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) < 2 then
    raise exception 'Response cannot be empty' using errcode = '22023';
  end if;

  insert into public.complaint_responses (complaint_id, management_id, response)
  values (p_complaint, auth.uid(), left(btrim(p_message), 3000));

  update public.complaints set first_response_at = coalesce(first_response_at, now()) where id = p_complaint;

  if v_c.status in ('reported', 'sent', 'reopened') then
    perform public.set_complaint_status(p_complaint, 'responded', auth.uid(), 'Management responded');
  end if;

  perform public.notify(v_c.user_id, 'Management responded',
    v_c.place_name || ' replied to ' || v_c.complaint_number || ': ' || left(btrim(p_message), 140),
    '/complaints/' || p_complaint);
  perform public.log_audit('complaint.responded', 'complaint', p_complaint, '{}'::jsonb);
end;
$$;

create or replace function public.update_complaint_status(
  p_complaint uuid, p_status public.complaint_status, p_message text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  select c.*, p.name as place_name into v_c
  from public.complaints c join public.places p on p.id = c.place_id
  where c.id = p_complaint
  for update of c;

  if v_c.id is null or not public.is_place_manager(v_c.place_id) then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;
  if p_status not in ('in_progress', 'resolved') then
    raise exception 'Management can only set a complaint to "Being fixed" or "Resolved"' using errcode = '22023';
  end if;
  if v_c.status not in ('reported', 'sent', 'responded', 'in_progress', 'reopened') then
    raise exception 'This complaint cannot be updated in its current state' using errcode = '22023';
  end if;
  if v_c.status = p_status then
    raise exception 'The complaint already has this status' using errcode = '22023';
  end if;
  if p_status = 'resolved' and char_length(btrim(coalesce(p_message, ''))) < 10 then
    raise exception 'Please describe what was done to resolve the problem (at least 10 characters)' using errcode = '22023';
  end if;

  update public.complaints set first_response_at = coalesce(first_response_at, now()) where id = p_complaint;
  perform public.set_complaint_status(p_complaint, p_status, auth.uid(),
    coalesce(nullif(btrim(p_message), ''), case when p_status = 'in_progress' then 'Management started working on the problem' end));

  if p_status = 'resolved' then
    perform public.notify(v_c.user_id, 'Complaint marked as resolved',
      v_c.place_name || ' says ' || v_c.complaint_number || ' is fixed. Please confirm and rate the resolution.',
      '/complaints/' || p_complaint);
  else
    perform public.notify(v_c.user_id, 'Your complaint is being fixed',
      v_c.place_name || ' started working on ' || v_c.complaint_number || '.', '/complaints/' || p_complaint);
  end if;
  perform public.log_audit('complaint.status_' || p_status::text, 'complaint', p_complaint,
    jsonb_build_object('from', v_c.status, 'message', left(coalesce(p_message, ''), 500)));
end;
$$;

-- =====================================================================
-- RPCs: admin actions
-- =====================================================================
create or replace function public.admin_review_management(p_user uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_p public.profiles%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select * into v_p from public.profiles where id = p_user for update;
  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
  if v_p.management_status <> 'pending' then
    raise exception 'This request has already been reviewed' using errcode = '22023';
  end if;

  if p_approve then
    update public.profiles set management_status = 'approved',
      role = case when role = 'admin' then role else 'management'::public.user_role end
    where id = p_user;
    perform public.notify(p_user, 'Management account approved',
      'Your management account is active. An administrator will assign your place, or you can register it.', '/manage');
  else
    update public.profiles set management_status = 'rejected' where id = p_user;
    perform public.notify(p_user, 'Management request declined',
      'Your management account request was not approved. Contact support if you think this is a mistake.', '/profile');
  end if;
  perform public.log_audit(case when p_approve then 'management.approved' else 'management.rejected' end, 'profile', p_user, '{}'::jsonb);
end;
$$;

create or replace function public.admin_set_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot change your own role' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  update public.profiles set
    role = p_role,
    management_status = case when p_role = 'management' then 'approved'::public.management_status
                             when management_status = 'approved' then 'none'::public.management_status
                             else management_status end
  where id = p_user;

  if p_role <> 'management' then
    update public.places set management_id = null where management_id = p_user;
  end if;

  perform public.notify(p_user, 'Account role updated', 'Your account role is now: ' || p_role::text || '.', '/profile');
  perform public.log_audit('user.role_changed', 'profile', p_user, jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.admin_set_suspension(p_user uuid, p_suspend boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot suspend your own account' using errcode = '22023';
  end if;
  if p_suspend and char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Please give a reason for the suspension' using errcode = '22023';
  end if;

  update public.profiles set
    is_suspended = p_suspend,
    suspended_reason = case when p_suspend then left(btrim(p_reason), 500) else null end
  where id = p_user;
  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  perform public.log_audit(case when p_suspend then 'user.suspended' else 'user.reinstated' end,
    'profile', p_user, jsonb_build_object('reason', p_reason));
end;
$$;

create or replace function public.admin_moderate_complaint(p_complaint uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c public.complaints%rowtype;
  v_prev public.complaint_status;
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select * into v_c from public.complaints where id = p_complaint for update;
  if not found then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;

  if p_action = 'reject' then
    if v_c.status = 'rejected' then
      raise exception 'Complaint is already rejected' using errcode = '22023';
    end if;
    if char_length(btrim(coalesce(p_note, ''))) < 5 then
      raise exception 'Please give a reason for removing this complaint' using errcode = '22023';
    end if;
    update public.complaints set moderation_note = left(btrim(p_note), 500) where id = p_complaint;
    perform public.set_complaint_status(p_complaint, 'rejected', auth.uid(), 'Removed by moderator: ' || btrim(p_note));
    perform public.notify(v_c.user_id, 'Complaint removed by moderator',
      v_c.complaint_number || ' was removed: ' || btrim(p_note), '/complaints/' || p_complaint);
  elsif p_action = 'restore' then
    if v_c.status <> 'rejected' then
      raise exception 'Only rejected complaints can be restored' using errcode = '22023';
    end if;
    select old_status into v_prev from public.complaint_updates
    where complaint_id = p_complaint and new_status = 'rejected'
    order by created_at desc limit 1;
    update public.complaints set moderation_note = null, closed_at = null where id = p_complaint;
    perform public.set_complaint_status(p_complaint, coalesce(v_prev, 'reported'), auth.uid(), 'Restored by moderator');
    perform public.notify(v_c.user_id, 'Complaint restored', v_c.complaint_number || ' was restored by a moderator.', '/complaints/' || p_complaint);
  else
    raise exception 'Unknown moderation action' using errcode = '22023';
  end if;

  perform public.log_audit('complaint.' || p_action, 'complaint', p_complaint, jsonb_build_object('note', p_note));
end;
$$;

create or replace function public.admin_set_comment_hidden(p_comment uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  update public.complaint_comments set is_hidden = p_hidden where id = p_comment;
  if not found then
    raise exception 'Comment not found' using errcode = 'P0002';
  end if;
  perform public.log_audit(case when p_hidden then 'comment.hidden' else 'comment.unhidden' end, 'comment', p_comment, '{}'::jsonb);
end;
$$;

create or replace function public.admin_resolve_report(p_report uuid, p_status public.report_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_status = 'open' then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  update public.content_reports set status = p_status, resolved_by = auth.uid(), resolved_at = now()
  where id = p_report;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  perform public.log_audit('report.' || p_status::text, 'content_report', p_report, '{}'::jsonb);
end;
$$;

-- =====================================================================
-- Read-only RPCs
-- =====================================================================

-- Anonymous per-complaint facts used to compute Resolution Scores.
-- Exposes no reporter identity or complaint text.
create or replace function public.get_place_score_facts(p_place_ids uuid[])
returns table (
  place_id uuid,
  severity public.complaint_severity,
  status public.complaint_status,
  created_at timestamptz,
  first_response_at timestamptz,
  resolved_at timestamptz,
  reopen_count integer,
  problem_solved boolean,
  effectiveness_rating smallint,
  speed_rating smallint,
  responsiveness_rating smallint,
  satisfaction_rating smallint
) language sql stable security definer set search_path = '' as $$
  select c.place_id, c.severity, c.status, c.created_at, c.first_response_at, c.resolved_at, c.reopen_count,
         f.problem_solved, f.effectiveness_rating, f.speed_rating, f.responsiveness_rating, f.satisfaction_rating
  from public.complaints c
  join public.places p on p.id = c.place_id
  left join public.feedback f on f.complaint_id = c.id
  where c.place_id = any (p_place_ids[1:100])
    and c.status not in ('withdrawn', 'rejected')
    and (p.approval_status = 'approved' or p.management_id = auth.uid() or public.is_admin());
$$;

create or replace function public.get_platform_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'places', (select count(*) from public.places where approval_status = 'approved'),
    'complaints', (select count(*) from public.complaints where status not in ('withdrawn', 'rejected')),
    'resolved', (select count(*) from public.complaints where status in ('resolved', 'closed')),
    'avg_resolution_hours', (
      select round((avg(extract(epoch from (resolved_at - created_at)) / 3600))::numeric, 1)
      from public.complaints where resolved_at is not null and status in ('resolved', 'closed')
    )
  );
$$;

-- Consumes one unit of AI quota; returns false when the caller is over the limit.
create or replace function public.consume_ai_quota(p_kind text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_hour integer;
  v_day integer;
begin
  if auth.uid() is null or not public.is_active_user() then
    return false;
  end if;
  select count(*) filter (where created_at > now() - interval '1 hour'), count(*)
    into v_hour, v_day
  from public.ai_usage where user_id = auth.uid() and created_at > now() - interval '1 day';

  if v_hour >= 20 or v_day >= 60 then
    return false;
  end if;
  insert into public.ai_usage (user_id, kind) values (auth.uid(), left(coalesce(p_kind, 'unknown'), 30));
  return true;
end;
$$;

-- >>> migrations/20261218000003_security.sql
-- =====================================================================
-- ResolveEye — access control (Row Level Security), grants, storage
-- =====================================================================

-- ---------- Internal functions are not callable from the API ----------
revoke execute on function public.notify(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.notify_admins(text, text, text) from public, anon, authenticated;
revoke execute on function public.log_audit(text, text, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.set_complaint_status(uuid, public.complaint_status, uuid, text) from public, anon, authenticated;
revoke execute on function public.display_name(uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

-- RPCs that require a signed-in user
revoke execute on function public.withdraw_complaint(uuid) from public, anon;
revoke execute on function public.reopen_complaint(uuid, text) from public, anon;
revoke execute on function public.submit_feedback(uuid, boolean, smallint, smallint, smallint, smallint, text) from public, anon;
revoke execute on function public.toggle_support(uuid) from public, anon;
revoke execute on function public.respond_to_complaint(uuid, text) from public, anon;
revoke execute on function public.update_complaint_status(uuid, public.complaint_status, text) from public, anon;
revoke execute on function public.admin_review_management(uuid, boolean) from public, anon;
revoke execute on function public.admin_set_role(uuid, public.user_role) from public, anon;
revoke execute on function public.admin_set_suspension(uuid, boolean, text) from public, anon;
revoke execute on function public.admin_moderate_complaint(uuid, text, text) from public, anon;
revoke execute on function public.admin_set_comment_hidden(uuid, boolean) from public, anon;
revoke execute on function public.admin_resolve_report(uuid, public.report_status) from public, anon;
revoke execute on function public.consume_ai_quota(text) from public, anon;
revoke execute on function public.request_management_access(text) from public, anon;

grant execute on function public.withdraw_complaint(uuid) to authenticated;
grant execute on function public.reopen_complaint(uuid, text) to authenticated;
grant execute on function public.submit_feedback(uuid, boolean, smallint, smallint, smallint, smallint, text) to authenticated;
grant execute on function public.toggle_support(uuid) to authenticated;
grant execute on function public.respond_to_complaint(uuid, text) to authenticated;
grant execute on function public.update_complaint_status(uuid, public.complaint_status, text) to authenticated;
grant execute on function public.admin_review_management(uuid, boolean) to authenticated;
grant execute on function public.admin_set_role(uuid, public.user_role) to authenticated;
grant execute on function public.admin_set_suspension(uuid, boolean, text) to authenticated;
grant execute on function public.admin_moderate_complaint(uuid, text, text) to authenticated;
grant execute on function public.admin_set_comment_hidden(uuid, boolean) to authenticated;
grant execute on function public.admin_resolve_report(uuid, public.report_status) to authenticated;
grant execute on function public.consume_ai_quota(text) to authenticated;
grant execute on function public.request_management_access(text) to authenticated;
grant execute on function public.get_place_score_facts(uuid[]) to anon, authenticated;
grant execute on function public.get_platform_stats() to anon, authenticated;

-- ---------- Anonymous visitors can only read ----------
revoke insert, update, delete, truncate on all tables in schema public from anon;

-- ---------- Enable RLS everywhere ----------
alter table public.profiles enable row level security;
alter table public.issue_categories enable row level security;
alter table public.places enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_evidence enable row level security;
alter table public.complaint_updates enable row level security;
alter table public.complaint_responses enable row level security;
alter table public.complaint_support enable row level security;
alter table public.complaint_comments enable row level security;
alter table public.complaint_ai_analysis enable row level security;
alter table public.feedback enable row level security;
alter table public.notifications enable row level security;
alter table public.content_reports enable row level security;
alter table public.audit_logs enable row level security;
alter table public.ai_usage enable row level security;

-- ---------- profiles ----------
create policy "profiles: read own, admin all, managers read their reporters"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.complaints c
      join public.places p on p.id = c.place_id
      where c.user_id = profiles.id and p.management_id = (select auth.uid())
    )
  );

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------- issue_categories ----------
create policy "categories: anyone can read"
  on public.issue_categories for select to anon, authenticated using (true);
create policy "categories: admin insert"
  on public.issue_categories for insert to authenticated with check ((select public.is_admin()));
create policy "categories: admin update"
  on public.issue_categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- places ----------
create policy "places: approved are public; owners and admins see the rest"
  on public.places for select to anon, authenticated
  using (
    approval_status = 'approved'
    or management_id = (select auth.uid())
    or created_by = (select auth.uid())
    or (select public.is_admin())
  );
create policy "places: admins and approved managers can create"
  on public.places for insert to authenticated
  with check ((select public.is_admin()) or (select public.is_approved_manager()));
create policy "places: admins and assigned managers can update"
  on public.places for update to authenticated
  using ((select public.is_admin()) or (management_id = (select auth.uid()) and (select public.is_approved_manager())))
  with check ((select public.is_admin()) or (management_id = (select auth.uid()) and (select public.is_approved_manager())));
create policy "places: admins can delete"
  on public.places for delete to authenticated using ((select public.is_admin()));

-- ---------- complaints ----------
create policy "complaints: reporter, place manager, admin, or public"
  on public.complaints for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (is_public and status not in ('rejected', 'withdrawn'))
    or (select public.is_admin())
    or public.is_place_manager(place_id)
  );
create policy "complaints: active users create their own"
  on public.complaints for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_active_user()));
create policy "complaints: reporter edits before management acts"
  on public.complaints for update to authenticated
  using (user_id = (select auth.uid()) and status in ('reported', 'sent') and (select public.is_active_user()))
  with check (user_id = (select auth.uid()));

-- ---------- complaint_evidence (never public) ----------
create policy "evidence: reporter, place manager, admin"
  on public.complaint_evidence for select to authenticated
  using (exists (
    select 1 from public.complaints c
    where c.id = complaint_id
      and (c.user_id = (select auth.uid()) or (select public.is_admin()) or public.is_place_manager(c.place_id))
  ));
create policy "evidence: reporter adds to own active complaint"
  on public.complaint_evidence for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and (select public.is_active_user())
    and exists (
      select 1 from public.complaints c
      where c.id = complaint_id and c.user_id = (select auth.uid())
        and c.status not in ('closed', 'withdrawn', 'rejected')
    )
  );
create policy "evidence: reporter removes before management acts"
  on public.complaint_evidence for delete to authenticated
  using (
    uploaded_by = (select auth.uid())
    and exists (select 1 from public.complaints c where c.id = complaint_id and c.status in ('reported', 'sent'))
  );

-- ---------- timeline & responses ----------
create policy "updates: visible with complaint"
  on public.complaint_updates for select to anon, authenticated
  using (public.can_view_complaint(complaint_id));
create policy "responses: visible with complaint"
  on public.complaint_responses for select to anon, authenticated
  using (public.can_view_complaint(complaint_id));

-- ---------- support ----------
create policy "support: own rows"
  on public.complaint_support for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ---------- comments ----------
create policy "comments: visible with complaint unless hidden"
  on public.complaint_comments for select to anon, authenticated
  using (
    public.can_view_complaint(complaint_id)
    and (not is_hidden or user_id = (select auth.uid()) or (select public.is_admin()))
  );
create policy "comments: active users comment on visible complaints"
  on public.complaint_comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_active_user())
    and public.can_view_complaint(complaint_id)
    and exists (select 1 from public.complaints c where c.id = complaint_id and c.status not in ('withdrawn', 'rejected'))
  );
create policy "comments: authors delete own"
  on public.complaint_comments for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- AI analysis ----------
create policy "ai analysis: reporter, place manager, admin"
  on public.complaint_ai_analysis for select to authenticated
  using (exists (
    select 1 from public.complaints c
    where c.id = complaint_id
      and (c.user_id = (select auth.uid()) or (select public.is_admin()) or public.is_place_manager(c.place_id))
  ));
create policy "ai analysis: reporter stores suggestions for a new complaint"
  on public.complaint_ai_analysis for insert to authenticated
  with check (exists (
    select 1 from public.complaints c
    where c.id = complaint_id and c.user_id = (select auth.uid()) and c.created_at > now() - interval '1 hour'
  ));

-- ---------- feedback ----------
create policy "feedback: reporter, place manager, admin"
  on public.feedback for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.complaints c where c.id = complaint_id and public.is_place_manager(c.place_id))
  );

-- ---------- notifications ----------
create policy "notifications: own"
  on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark own read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: delete own"
  on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- content reports ----------
create policy "reports: reporter and admins read"
  on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy "reports: active users report visible content"
  on public.content_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (select public.is_active_user())
    and (
      (complaint_id is not null and public.can_view_complaint(complaint_id))
      or (comment_id is not null and exists (
        select 1 from public.complaint_comments cc
        where cc.id = comment_id and public.can_view_complaint(cc.complaint_id)
      ))
    )
  );

-- ---------- audit logs ----------
create policy "audit: admins read"
  on public.audit_logs for select to authenticated using ((select public.is_admin()));

-- ai_usage: no policies → no direct access (only consume_ai_quota()).

-- ---------- Realtime for in-app notifications ----------
alter publication supabase_realtime add table public.notifications;

-- =====================================================================
-- Storage
-- Free plan friendly limits: evidence ≤ 20 MB per file (images are
-- compressed in the browser first), place photos ≤ 3 MB.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('evidence', 'evidence', false, 20971520,
    array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']),
  ('place-images', 'place-images', true, 3145728,
    array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Evidence: path = <uploader uuid>/<complaint uuid>/<file>
create policy "evidence files: upload to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_active_user())
  );

create policy "evidence files: reporter, place manager, admin can read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
      or exists (
        select 1 from public.complaint_evidence e
        join public.complaints c on c.id = e.complaint_id
        where e.storage_path = storage.objects.name and public.is_place_manager(c.place_id)
      )
    )
  );

create policy "evidence files: uploader can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Place photos: path = <uploader uuid>/<file>
create policy "place images: admins and managers upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'place-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and ((select public.is_admin()) or (select public.is_approved_manager()))
  );

create policy "place images: uploader can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'place-images' and (storage.foldername(name))[1] = (select auth.uid())::text);


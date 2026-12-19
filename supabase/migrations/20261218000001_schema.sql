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

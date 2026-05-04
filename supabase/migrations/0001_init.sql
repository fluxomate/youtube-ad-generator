-- ================================================================
-- Ad Generator schema — initial migration
-- Apply via Supabase SQL Editor or `supabase db push`
-- ================================================================

create extension if not exists "pgcrypto";

-- ---------------- CLIENTS ----------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  niche text,
  tagline text,
  audience text,
  tone text,
  brand_colors text[] default '{}',
  fonts text[] default '{}',
  logo_path text,
  photography_style text,
  learned_notes text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index on public.clients (owner_id, created_at desc);

-- ---------------- REFERENCE IMAGES ----------------
create table public.client_reference_images (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  storage_path text not null,
  label text,
  created_at timestamptz default now()
);
create index on public.client_reference_images (client_id);

-- ---------------- AD PROJECTS ----------------
create table public.ad_projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  brief text not null,
  master_aspect_ratio text not null default '1:1'
    check (master_aspect_ratio in ('1:1','9:16','4:5','16:9')),
  approved_version_id uuid,
  status text not null default 'draft'
    check (status in ('draft','approved','archived')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index on public.ad_projects (client_id, created_at desc);

-- ---------------- AD VERSIONS (iteration tree) ----------------
create table public.ad_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.ad_projects(id) on delete cascade,
  parent_version_id uuid references public.ad_versions(id) on delete set null,
  version_number int not null,
  user_feedback text,
  enhanced_prompt text not null,
  fal_request_id text,
  image_storage_path text,
  thumbnail_path text,
  width int,
  height int,
  aspect_ratio text not null default '1:1',
  is_master boolean not null default true,
  thumbs_up boolean,
  feedback_note text,
  created_at timestamptz default now()
);
create unique index on public.ad_versions (project_id, version_number);
create index on public.ad_versions (project_id, created_at);
create index on public.ad_versions (parent_version_id);

alter table public.ad_projects
  add constraint ad_projects_approved_version_fk
  foreign key (approved_version_id) references public.ad_versions(id)
  on delete set null deferrable initially deferred;

-- ---------------- AD RENDERS (fan-out outputs) ----------------
create table public.ad_renders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.ad_projects(id) on delete cascade,
  source_version_id uuid not null references public.ad_versions(id) on delete cascade,
  aspect_ratio text not null check (aspect_ratio in ('1:1','9:16','4:5','16:9')),
  width int not null,
  height int not null,
  storage_path text not null,
  thumbnail_path text,
  fal_request_id text,
  status text not null default 'pending'
    check (status in ('pending','completed','failed')),
  error text,
  created_at timestamptz default now()
);
create unique index on public.ad_renders (project_id, aspect_ratio);
create index on public.ad_renders (project_id);

-- ---------------- updated_at triggers ----------------
create or replace function public.touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end $$ language plpgsql;

create trigger clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();
create trigger ad_projects_touch before update on public.ad_projects
  for each row execute function public.touch_updated_at();

-- ---------------- ROW LEVEL SECURITY ----------------
alter table public.clients enable row level security;
alter table public.client_reference_images enable row level security;
alter table public.ad_projects enable row level security;
alter table public.ad_versions enable row level security;
alter table public.ad_renders enable row level security;

create policy "owner_all_clients" on public.clients for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owner_all_refs" on public.client_reference_images for all
  using (client_id in (select id from public.clients where owner_id = auth.uid()))
  with check (client_id in (select id from public.clients where owner_id = auth.uid()));

create policy "owner_all_projects" on public.ad_projects for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owner_all_versions" on public.ad_versions for all
  using (project_id in (select id from public.ad_projects where owner_id = auth.uid()))
  with check (project_id in (select id from public.ad_projects where owner_id = auth.uid()));

create policy "owner_all_renders" on public.ad_renders for all
  using (project_id in (select id from public.ad_projects where owner_id = auth.uid()))
  with check (project_id in (select id from public.ad_projects where owner_id = auth.uid()));

-- ---------------- STORAGE RLS ----------------
-- Each user can only access files under their own auth.uid() folder.
-- Path convention enforced by the app: {auth.uid()}/{clientId}/...
-- Run after creating the buckets `logos`, `references`, `ads` (all private).

create policy "user_owns_logos" on storage.objects
  for all to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "user_owns_references" on storage.objects
  for all to authenticated
  using (bucket_id = 'references' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'references' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "user_owns_ads" on storage.objects
  for all to authenticated
  using (bucket_id = 'ads' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'ads' and (storage.foldername(name))[1] = auth.uid()::text);

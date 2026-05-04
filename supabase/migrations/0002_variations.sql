-- Variations: a single user request can produce N sibling versions sharing one
-- prompt + variation_group. UI shows them grouped; refining branches off any one.
alter table public.ad_versions
  add column if not exists variation_group uuid,
  add column if not exists variation_index int not null default 0;

-- Backfill: each existing row is its own group of one.
update public.ad_versions
   set variation_group = id
 where variation_group is null;

create index if not exists ad_versions_variation_group_idx
  on public.ad_versions(project_id, variation_group);

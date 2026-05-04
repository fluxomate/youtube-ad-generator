-- The original unique index on (project_id, version_number) prevents N variation
-- siblings from sharing the same version_number. Widen it to include variation_index
-- so each sibling has a distinct (project_id, version_number, variation_index) triple.
drop index if exists public.ad_versions_project_id_version_number_idx;

create unique index if not exists ad_versions_project_version_variation_idx
  on public.ad_versions(project_id, version_number, variation_index);

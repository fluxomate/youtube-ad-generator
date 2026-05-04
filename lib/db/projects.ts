import { createClient } from '@/lib/supabase/server';
import type { AdProject, AdRender, AdVersion } from '@/lib/types';

export async function listProjectsForClient(clientId: string): Promise<AdProject[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('ad_projects')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AdProject[];
}

export async function getProjectFull(projectId: string): Promise<{
  project: AdProject;
  versions: AdVersion[];
  renders: AdRender[];
} | null> {
  const supabase = await createClient();
  const { data: project, error: pErr } = await supabase
    .from('ad_projects')
    .select('*')
    .eq('id', projectId)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!project) return null;

  const [{ data: versions, error: vErr }, { data: renders, error: rErr }] = await Promise.all([
    supabase
      .from('ad_versions')
      .select('*')
      .eq('project_id', projectId)
      .order('version_number', { ascending: true }),
    supabase
      .from('ad_renders')
      .select('*')
      .eq('project_id', projectId)
      .order('aspect_ratio', { ascending: true }),
  ]);
  if (vErr) throw vErr;
  if (rErr) throw rErr;

  return {
    project: project as AdProject,
    versions: (versions ?? []) as AdVersion[],
    renders: (renders ?? []) as AdRender[],
  };
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { ASPECT_DIMENSIONS } from '@/lib/utils';
import type { AdProject, AdVersion } from '@/lib/types';

export const dynamic = 'force-dynamic';

const Body = z.object({
  version_id: z.string().uuid(),
});

/**
 * Mark a specific version as the project's approved master.
 * Does NOT trigger any image generation. Fan-out to other aspect ratios is
 * a separate explicit action at /api/projects/[id]/fan-out; "more like this"
 * variations live at /api/projects/[id]/more-like-this.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 400 });

  const { data: project } = await supabase
    .from('ad_projects')
    .select('*')
    .eq('id', params.id)
    .maybeSingle<AdProject>();
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const { data: version } = await supabase
    .from('ad_versions')
    .select('*')
    .eq('id', parsed.data.version_id)
    .eq('project_id', params.id)
    .maybeSingle<AdVersion>();
  if (!version || !version.image_storage_path) {
    return NextResponse.json({ error: 'version not found' }, { status: 404 });
  }

  const service = createServiceClient();

  const { data: updatedProject, error: pErr } = await service
    .from('ad_projects')
    .update({
      approved_version_id: version.id,
      status: 'approved',
    })
    .eq('id', project.id)
    .select('*')
    .single();
  if (pErr || !updatedProject) {
    return NextResponse.json({ error: pErr?.message || 'failed to approve' }, { status: 500 });
  }

  // Record the master in ad_renders so it appears alongside any future fan-out.
  const masterRatio = version.aspect_ratio;
  await service
    .from('ad_renders')
    .upsert(
      [
        {
          project_id: project.id,
          source_version_id: version.id,
          aspect_ratio: masterRatio,
          width: version.width ?? ASPECT_DIMENSIONS[masterRatio].width,
          height: version.height ?? ASPECT_DIMENSIONS[masterRatio].height,
          storage_path: version.image_storage_path,
          status: 'completed' as const,
        },
      ],
      { onConflict: 'project_id,aspect_ratio' }
    );

  return NextResponse.json({ project: updatedProject });
}

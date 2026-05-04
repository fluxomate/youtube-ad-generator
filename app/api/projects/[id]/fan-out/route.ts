import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { ASPECT_RATIOS, ASPECT_DIMENSIONS } from '@/lib/utils';
import type { AspectRatio } from '@/lib/utils';
import { reframeImage } from '@/lib/fal/outpaint';
import { uploadFromUrl } from '@/lib/storage/upload';
import { getSignedUrl } from '@/lib/storage/signed-url';
import type { AdProject, AdVersion } from '@/lib/types';

export const maxDuration = 120;
export const dynamic = 'force-dynamic';

/**
 * Generate the other 3 aspect ratios from the project's approved master.
 * Idempotent — re-running replaces existing render rows for non-master ratios.
 */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: project } = await supabase
    .from('ad_projects')
    .select('*')
    .eq('id', params.id)
    .maybeSingle<AdProject>();
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (!project.approved_version_id) {
    return NextResponse.json(
      { error: 'project has no approved version yet' },
      { status: 400 }
    );
  }

  const { data: version } = await supabase
    .from('ad_versions')
    .select('*')
    .eq('id', project.approved_version_id)
    .maybeSingle<AdVersion>();
  if (!version || !version.image_storage_path) {
    return NextResponse.json({ error: 'approved version not found' }, { status: 404 });
  }

  const service = createServiceClient();
  const masterUrl = await getSignedUrl('ads', version.image_storage_path);
  const masterRatio = version.aspect_ratio;
  const otherRatios: AspectRatio[] = ASPECT_RATIOS.filter((r) => r !== masterRatio);

  // Pre-create / reset the placeholder rows so the UI shows pending immediately.
  const initialRows = otherRatios.map((ratio) => ({
    project_id: project.id,
    source_version_id: version.id,
    aspect_ratio: ratio,
    width: ASPECT_DIMENSIONS[ratio].width,
    height: ASPECT_DIMENSIONS[ratio].height,
    storage_path: '',
    status: 'pending' as const,
    error: null,
  }));
  await service
    .from('ad_renders')
    .upsert(initialRows, { onConflict: 'project_id,aspect_ratio' });

  const results = await Promise.allSettled(
    otherRatios.map(async (ratio) => {
      const fal = await reframeImage(masterUrl, ratio);
      const path = `${user.id}/${project.client_id}/${project.id}/render-${ratio.replace(':', 'x')}.png`;
      await uploadFromUrl({
        bucket: 'ads',
        path,
        sourceUrl: fal.url,
        contentType: fal.contentType,
      });
      const dims = ASPECT_DIMENSIONS[ratio];
      await service
        .from('ad_renders')
        .update({
          width: fal.width || dims.width,
          height: fal.height || dims.height,
          storage_path: path,
          fal_request_id: fal.requestId,
          status: 'completed',
          error: null,
        })
        .eq('project_id', project.id)
        .eq('aspect_ratio', ratio);
      return { ratio, path };
    })
  );

  await Promise.all(
    results.map(async (res, i) => {
      if (res.status === 'rejected') {
        const ratio = otherRatios[i];
        const message = res.reason instanceof Error ? res.reason.message : 'fan-out failed';
        await service
          .from('ad_renders')
          .update({ status: 'failed', error: message })
          .eq('project_id', project.id)
          .eq('aspect_ratio', ratio);
        console.error(`Fan-out failed for ${ratio}:`, message);
      }
    })
  );

  const { data: renders } = await service
    .from('ad_renders')
    .select('*')
    .eq('project_id', project.id);

  return NextResponse.json({ renders: renders ?? [] });
}

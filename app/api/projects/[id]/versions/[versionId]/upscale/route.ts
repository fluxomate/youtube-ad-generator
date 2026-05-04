import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { getSignedUrl } from '@/lib/storage/signed-url';
import { uploadFromUrl } from '@/lib/storage/upload';
import { upscaleImage } from '@/lib/fal/upscale';
import type { AdProject, AdVersion } from '@/lib/types';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string; versionId: string } }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: project } = await supabase
    .from('ad_projects')
    .select('*')
    .eq('id', params.id)
    .maybeSingle<AdProject>();
  if (!project) return NextResponse.json({ error: 'project not found' }, { status: 404 });

  const { data: version } = await supabase
    .from('ad_versions')
    .select('*')
    .eq('id', params.versionId)
    .eq('project_id', params.id)
    .maybeSingle<AdVersion>();
  if (!version || !version.image_storage_path) {
    return NextResponse.json({ error: 'version not found' }, { status: 404 });
  }

  let upscale;
  try {
    const sourceUrl = await getSignedUrl('ads', version.image_storage_path);
    upscale = await upscaleImage({ imageUrl: sourceUrl, scale: 2 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'upscale failed' },
      { status: 502 }
    );
  }

  // Replace the storage object in place so the existing path keeps working.
  await uploadFromUrl({
    bucket: 'ads',
    path: version.image_storage_path,
    sourceUrl: upscale.url,
    contentType: upscale.contentType,
  });

  // Bump dimensions if the upscaler reported them.
  const service = createServiceClient();
  const { data: updated } = await service
    .from('ad_versions')
    .update({
      width: upscale.width ?? (version.width ? version.width * 2 : null),
      height: upscale.height ?? (version.height ? version.height * 2 : null),
    })
    .eq('id', version.id)
    .select('*')
    .single();

  // Mint a fresh signed URL so the UI can reload the image immediately (cache-busting key).
  const imageUrl = await getSignedUrl('ads', version.image_storage_path);

  return NextResponse.json({ version: updated ?? version, imageUrl });
}

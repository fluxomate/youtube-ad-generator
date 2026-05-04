import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { SSEStream } from '@/lib/sse';
import { ASPECT_DIMENSIONS } from '@/lib/utils';
import { refinePrompt } from '@/lib/ai/refine-prompt';
import { editImage } from '@/lib/fal/edit';
import { uploadFromUrl } from '@/lib/storage/upload';
import { getSignedUrl } from '@/lib/storage/signed-url';
import type { AdProject, AdVersion, Client } from '@/lib/types';
import type { AspectRatio } from '@/lib/utils';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const Body = z.object({
  parent_version_id: z.string().uuid(),
  feedback: z.string().min(1).max(4000),
  ad_reference_paths: z.array(z.string().min(1).max(512)).max(4).optional().default([]),
  num_variations: z.number().int().min(1).max(4).optional().default(1),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: 'invalid input' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Load project + parent version + client
  const { data: project } = await supabase
    .from('ad_projects')
    .select('*')
    .eq('id', params.id)
    .maybeSingle<AdProject>();
  if (!project) {
    return new Response(JSON.stringify({ error: 'not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { data: parent } = await supabase
    .from('ad_versions')
    .select('*')
    .eq('id', parsed.data.parent_version_id)
    .eq('project_id', params.id)
    .maybeSingle<AdVersion>();
  if (!parent || !parent.image_storage_path) {
    return new Response(JSON.stringify({ error: 'parent version not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const parentImagePath: string = parent.image_storage_path;

  const { data: client } = await supabase
    .from('clients')
    .select('*')
    .eq('id', project.client_id)
    .maybeSingle<Client>();
  if (!client) {
    return new Response(JSON.stringify({ error: 'client not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const stream = new SSEStream();
  const service = createServiceClient();

  (async () => {
    try {
      stream.send('status', { stage: 'refining_prompt' });
      const refined = await refinePrompt({
        client,
        previousPrompt: parent.enhanced_prompt,
        feedback: parsed.data.feedback,
        hasAdReferences: parsed.data.ad_reference_paths.length > 0,
      });
      stream.send('prompt', { prompt: refined });

      stream.send('status', { stage: 'preparing_anchor' });
      const parentImageUrl = await getSignedUrl('ads', parentImagePath);
      const refUrls: string[] = [parentImageUrl];
      for (const path of parsed.data.ad_reference_paths) {
        try {
          refUrls.push(await getSignedUrl('references', path));
        } catch (err) {
          console.error('Failed to sign ad reference url', err);
        }
      }

      stream.send('status', { stage: 'generating_image' });
      const aspect: AspectRatio = parent.aspect_ratio;
      const falResult = await editImage({
        prompt: refined,
        imageUrls: refUrls,
        aspectRatio: aspect,
        numImages: parsed.data.num_variations,
      });

      stream.send('status', { stage: 'saving' });

      // Compute next version number
      const { data: maxRow } = await service
        .from('ad_versions')
        .select('version_number')
        .eq('project_id', params.id)
        .order('version_number', { ascending: false })
        .limit(1)
        .maybeSingle();
      const versionNumber = (maxRow?.version_number ?? 0) + 1;

      const dims = ASPECT_DIMENSIONS[aspect];
      const variationGroup = crypto.randomUUID();
      const versionRows = [] as Array<Record<string, unknown>>;

      for (let i = 0; i < falResult.images.length; i++) {
        const img = falResult.images[i];
        const suffix = falResult.images.length === 1 ? '' : `-${i + 1}`;
        const storagePath = `${user.id}/${project.client_id}/${project.id}/v${versionNumber}${suffix}.png`;
        await uploadFromUrl({
          bucket: 'ads',
          path: storagePath,
          sourceUrl: img.url,
          contentType: img.contentType,
        });
        versionRows.push({
          project_id: project.id,
          parent_version_id: parent.id,
          version_number: versionNumber,
          user_feedback: parsed.data.feedback,
          enhanced_prompt: refined,
          fal_request_id: falResult.requestId,
          image_storage_path: storagePath,
          width: img.width || dims.width,
          height: img.height || dims.height,
          aspect_ratio: aspect,
          is_master: true,
          variation_group: variationGroup,
          variation_index: i,
        });
      }

      const { data: versions, error: vErr } = await service
        .from('ad_versions')
        .insert(versionRows)
        .select('*');
      if (vErr || !versions || versions.length === 0)
        throw new Error(vErr?.message || 'failed to save versions');

      const firstPath = versions[0].image_storage_path as string;
      const imageUrl = await getSignedUrl('ads', firstPath);
      stream.send('done', { versions, imageUrl });
    } catch (err) {
      console.error('Iteration failed', err);
      stream.send('error', {
        message: err instanceof Error ? err.message : 'iteration failed',
      });
    } finally {
      stream.close();
    }
  })();

  return new Response(stream.body, { headers: stream.headers });
}

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { SSEStream } from '@/lib/sse';
import { ASPECT_DIMENSIONS } from '@/lib/utils';
import { generateImage } from '@/lib/fal/generate';
import { uploadFromUrl } from '@/lib/storage/upload';
import { getSignedUrl } from '@/lib/storage/signed-url';
import type { AdProject, AdVersion, Client } from '@/lib/types';

export const maxDuration = 180;
export const dynamic = 'force-dynamic';

const Body = z.object({
  /** How many more variations to generate. 1, 4, or 8. */
  count: z.number().int().min(1).max(8),
});

const NB_MAX_PER_CALL = 4;

/**
 * Generate N more variations of the project's approved version using its exact
 * enhanced prompt. New rows are inserted as descendants of the approved version
 * so they appear in the version tree as a follow-up row.
 */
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
  if (!project.approved_version_id) {
    return new Response(JSON.stringify({ error: 'no approved version' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { data: approved } = await supabase
    .from('ad_versions')
    .select('*')
    .eq('id', project.approved_version_id)
    .maybeSingle<AdVersion>();
  if (!approved) {
    return new Response(JSON.stringify({ error: 'approved version not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { data: client } = await supabase
    .from('clients')
    .select('*')
    .eq('id', project.client_id)
    .maybeSingle<Client>();

  const stream = new SSEStream();
  const service = createServiceClient();

  (async () => {
    try {
      stream.send('status', { stage: 'preparing' });

      // Optionally include the logo as visual reference (matches initial-gen behavior).
      const referenceUrls: string[] = [];
      if (client?.logo_path) {
        try {
          referenceUrls.push(await getSignedUrl('logos', client.logo_path));
        } catch (err) {
          console.error('Failed to sign logo url', err);
        }
      }

      // Split count into chunks of at most NB_MAX_PER_CALL and run in parallel.
      const chunks: number[] = [];
      let remaining = parsed.data.count;
      while (remaining > 0) {
        const take = Math.min(NB_MAX_PER_CALL, remaining);
        chunks.push(take);
        remaining -= take;
      }

      stream.send('status', { stage: 'generating_image' });

      const aspect = approved.aspect_ratio;
      const callResults = await Promise.all(
        chunks.map((n) =>
          generateImage({
            prompt: approved.enhanced_prompt,
            aspectRatio: aspect,
            referenceUrls: referenceUrls.length > 0 ? referenceUrls : undefined,
            numImages: n,
          })
        )
      );
      const allImages = callResults.flatMap((r) =>
        r.images.map((img) => ({ img, requestId: r.requestId }))
      );

      stream.send('status', { stage: 'saving' });

      // Compute next version_number (single number for this whole batch).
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
      const versionRows: Array<Record<string, unknown>> = [];

      for (let i = 0; i < allImages.length; i++) {
        const { img, requestId } = allImages[i];
        const storagePath = `${user.id}/${project.client_id}/${project.id}/v${versionNumber}-${i + 1}.png`;
        await uploadFromUrl({
          bucket: 'ads',
          path: storagePath,
          sourceUrl: img.url,
          contentType: img.contentType,
        });
        versionRows.push({
          project_id: project.id,
          parent_version_id: approved.id,
          version_number: versionNumber,
          user_feedback: 'more like this',
          enhanced_prompt: approved.enhanced_prompt,
          fal_request_id: requestId,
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
      if (vErr || !versions) {
        throw new Error(vErr?.message || 'failed to save versions');
      }

      stream.send('done', { versions });
    } catch (err) {
      console.error('More-like-this failed', err);
      stream.send('error', {
        message: err instanceof Error ? err.message : 'failed',
      });
    } finally {
      stream.close();
    }
  })();

  return new Response(stream.body, { headers: stream.headers });
}

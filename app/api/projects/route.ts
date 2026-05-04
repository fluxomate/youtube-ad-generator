import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { SSEStream } from '@/lib/sse';
import { ASPECT_RATIOS, ASPECT_DIMENSIONS } from '@/lib/utils';
import { enhancePrompt } from '@/lib/ai/enhance-prompt';
import { generateImage } from '@/lib/fal/generate';
import { uploadFromUrl } from '@/lib/storage/upload';
import { getSignedUrl } from '@/lib/storage/signed-url';
import type { Client } from '@/lib/types';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const Body = z.object({
  client_id: z.string().uuid(),
  title: z.string().min(1).max(160),
  brief: z.string().min(1).max(4000),
  master_aspect_ratio: z.enum(ASPECT_RATIOS),
  include_logo: z.boolean().optional().default(true),
  ad_reference_paths: z.array(z.string().min(1).max(512)).max(4).optional().default([]),
  num_variations: z.number().int().min(1).max(4).optional().default(1),
});

export async function POST(req: NextRequest) {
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

  const { client_id, title, brief, master_aspect_ratio, include_logo, ad_reference_paths, num_variations } = parsed.data;

  // Verify ownership
  const { data: client, error: cErr } = await supabase
    .from('clients')
    .select('*')
    .eq('id', client_id)
    .maybeSingle<Client>();
  if (cErr || !client) {
    return new Response(JSON.stringify({ error: 'client not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const stream = new SSEStream();
  const service = createServiceClient();

  (async () => {
    try {
      stream.send('status', { stage: 'enhancing_prompt' });

      const enhancedPrompt = await enhancePrompt({
        client,
        brief,
        aspectRatio: master_aspect_ratio,
        hasAdReferences: ad_reference_paths.length > 0,
      });
      stream.send('prompt', { prompt: enhancedPrompt });

      // Build signed URLs for image inputs to Nano Banana.
      // Client-level reference images are NOT passed as image inputs — they only inform brand context via the prompt.
      // Logo is passed only when the user opts in (default on) so it appears in the ad.
      // Per-ad references are passed as image_urls — Nano Banana hits the /edit endpoint.
      stream.send('status', { stage: 'preparing_references' });
      const referenceUrls: string[] = [];
      if (include_logo && client.logo_path) {
        try {
          referenceUrls.push(await getSignedUrl('logos', client.logo_path));
        } catch (err) {
          console.error('Failed to sign logo url', err);
        }
      }
      for (const path of ad_reference_paths) {
        try {
          referenceUrls.push(await getSignedUrl('references', path));
        } catch (err) {
          console.error('Failed to sign ad reference url', err);
        }
      }

      stream.send('status', { stage: 'generating_image' });
      const falResult = await generateImage({
        prompt: enhancedPrompt,
        aspectRatio: master_aspect_ratio,
        referenceUrls: referenceUrls.length > 0 ? referenceUrls : undefined,
        numImages: num_variations,
      });

      // Create the project row
      stream.send('status', { stage: 'saving' });
      const { data: project, error: pErr } = await service
        .from('ad_projects')
        .insert({
          client_id,
          owner_id: user.id,
          title,
          brief,
          master_aspect_ratio,
          status: 'draft',
        })
        .select('*')
        .single();
      if (pErr || !project) throw new Error(pErr?.message || 'failed to create project');

      const dims = ASPECT_DIMENSIONS[master_aspect_ratio];
      const variationGroup = crypto.randomUUID();
      const versionRows = [] as Array<Record<string, unknown>>;

      // Upload each image and prepare the row payload.
      for (let i = 0; i < falResult.images.length; i++) {
        const img = falResult.images[i];
        const suffix = falResult.images.length === 1 ? '' : `-${i + 1}`;
        const storagePath = `${user.id}/${client_id}/${project.id}/v1${suffix}.png`;
        await uploadFromUrl({
          bucket: 'ads',
          path: storagePath,
          sourceUrl: img.url,
          contentType: img.contentType,
        });
        versionRows.push({
          project_id: project.id,
          parent_version_id: null,
          version_number: 1,
          user_feedback: null,
          enhanced_prompt: enhancedPrompt,
          fal_request_id: falResult.requestId,
          image_storage_path: storagePath,
          width: img.width || dims.width,
          height: img.height || dims.height,
          aspect_ratio: master_aspect_ratio,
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

      // Mint a signed URL for immediate display of the first variation.
      const firstPath = versions[0].image_storage_path as string;
      const imageUrl = await getSignedUrl('ads', firstPath);
      stream.send('done', { project, versions, imageUrl });
    } catch (err) {
      console.error('Generation failed', err);
      stream.send('error', {
        message: err instanceof Error ? err.message : 'generation failed',
      });
    } finally {
      stream.close();
    }
  })();

  return new Response(stream.body, { headers: stream.headers });
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { researchClient } from '@/lib/ai/research-client';
import { downloadAndUpload, inferExtension } from '@/lib/research/download-image';
import { getSignedUrl } from '@/lib/storage/signed-url';
import type { ClientResearchPayload } from '@/lib/types';

export const maxDuration = 120;
export const dynamic = 'force-dynamic';

const Body = z.object({
  name: z.string().min(1).max(120),
  website_url: z.string().url().max(512),
});

function rand(): string {
  return Math.random().toString(36).slice(2, 10);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input' }, { status: 400 });
  }
  const { name, website_url } = parsed.data;

  let raw;
  try {
    raw = await researchClient({ name, websiteUrl: website_url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'research failed' },
      { status: 502 }
    );
  }

  // Storage prefix used to scope temp downloads. Storage RLS only requires the first folder = user.id.
  const tempPrefix = `${user.id}/research-temp/${rand()}`;

  // Logo download (best effort).
  let logoPath: string | null = null;
  if (raw.logo_url) {
    try {
      const ext = inferExtension(raw.logo_url);
      const path = `${tempPrefix}/logo.${ext}`;
      await downloadAndUpload({ url: raw.logo_url, path, bucket: 'logos' });
      logoPath = path;
    } catch (err) {
      console.warn('logo download failed:', err);
    }
  }

  // Reference downloads in parallel.
  const refResults = await Promise.allSettled(
    raw.reference_image_urls.map(async (url, i) => {
      const ext = inferExtension(url);
      const path = `${tempPrefix}/ref-${i}.${ext}`;
      await downloadAndUpload({ url, path, bucket: 'references' });
      return path;
    })
  );
  const referencePaths: string[] = refResults
    .filter((r): r is PromiseFulfilledResult<string> => r.status === 'fulfilled')
    .map((r) => r.value);

  // Mint signed URLs for the review UI.
  const signedLogo = logoPath
    ? await getSignedUrl('logos', logoPath).catch(() => null)
    : null;
  const signedRefs: string[] = [];
  for (const p of referencePaths) {
    try {
      signedRefs.push(await getSignedUrl('references', p));
    } catch {
      // skip
    }
  }

  const payload: ClientResearchPayload = {
    research: {
      niche: raw.niche,
      tagline: raw.tagline,
      audience: raw.audience,
      tone: raw.tone,
      photography_style: raw.photography_style,
      brand_colors: raw.brand_colors,
      notes: raw.notes,
    },
    logo_path: logoPath,
    reference_paths: referencePaths,
    signed_urls: { logo: signedLogo, references: signedRefs },
  };

  return NextResponse.json(payload);
}

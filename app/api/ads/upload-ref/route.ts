import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';

const Body = z.object({
  filename: z.string().min(1).max(200),
});

function safeExt(filename: string): string {
  const m = /\.([a-zA-Z0-9]+)$/.exec(filename);
  return m ? m[1].toLowerCase() : 'png';
}

function rand(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Mint a signed-upload URL for a per-ad reference image.
 * Stored in the `references` bucket under `${user.id}/ad-refs-temp/{rand}/{rand}.{ext}`.
 * Storage RLS only requires the first folder segment to equal auth.uid().
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input' }, { status: 400 });
  }

  const ext = safeExt(parsed.data.filename);
  const path = `${user.id}/ad-refs-temp/${rand()}/${rand()}.${ext}`;

  const service = createServiceClient();
  const { data, error } = await service.storage
    .from('references')
    .createSignedUploadUrl(path);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? 'failed to mint signed upload url' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    bucket: 'references',
    path,
    token: data.token,
    signedUrl: data.signedUrl,
  });
}

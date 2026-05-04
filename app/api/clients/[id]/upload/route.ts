import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';

const Body = z.object({
  kind: z.enum(['logo', 'reference']),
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
 * Returns a signed-upload URL for the client to PUT the file directly to Supabase Storage.
 * RLS on storage.objects requires the path to start with `${user.id}/...`.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input' }, { status: 400 });
  }

  // Verify the client belongs to this user
  const { data: client } = await supabase
    .from('clients')
    .select('id')
    .eq('id', params.id)
    .maybeSingle();
  if (!client) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const ext = safeExt(parsed.data.filename);
  const bucket = parsed.data.kind === 'logo' ? 'logos' : 'references';
  const filename =
    parsed.data.kind === 'logo' ? `logo-${rand()}.${ext}` : `${rand()}.${ext}`;
  const path = `${user.id}/${params.id}/${filename}`;

  const service = createServiceClient();
  const { data, error } = await service.storage
    .from(bucket)
    .createSignedUploadUrl(path);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? 'failed to mint signed upload url' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    bucket,
    path,
    token: data.token,
    signedUrl: data.signedUrl,
  });
}

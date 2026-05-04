import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getSignedUrl } from '@/lib/storage/signed-url';

const Body = z.object({
  bucket: z.enum(['logos', 'references', 'ads']),
  path: z.string().min(1),
});

/** Mint a 1-hour signed URL for a path in one of the private buckets. RLS-scoped. */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input' }, { status: 400 });
  }
  if (!parsed.data.path.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  try {
    const url = await getSignedUrl(parsed.data.bucket, parsed.data.path);
    return NextResponse.json({ url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'failed' },
      { status: 500 }
    );
  }
}

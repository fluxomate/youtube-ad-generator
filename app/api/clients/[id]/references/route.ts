import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const Body = z.object({
  storage_path: z.string().min(1),
  label: z.string().max(120).nullable().optional(),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input' }, { status: 400 });
  }
  // Storage path must be inside this user's folder
  if (!parsed.data.storage_path.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: 'invalid storage path' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('client_reference_images')
    .insert({
      client_id: params.id,
      storage_path: parsed.data.storage_path,
      label: parsed.data.label ?? null,
    })
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ reference: data }, { status: 201 });
}

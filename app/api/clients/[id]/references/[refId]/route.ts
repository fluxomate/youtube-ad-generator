import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';

const PatchBody = z.object({
  label: z.string().max(120).nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; refId: string } }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = PatchBody.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('client_reference_images')
    .update({ label: parsed.data.label })
    .eq('id', params.refId)
    .eq('client_id', params.id)
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ reference: data });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string; refId: string } }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: ref, error: rErr } = await supabase
    .from('client_reference_images')
    .select('id, client_id, storage_path')
    .eq('id', params.refId)
    .eq('client_id', params.id)
    .maybeSingle();
  if (rErr) return NextResponse.json({ error: rErr.message }, { status: 500 });
  if (!ref) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const { error: dErr } = await supabase
    .from('client_reference_images')
    .delete()
    .eq('id', params.refId);
  if (dErr) return NextResponse.json({ error: dErr.message }, { status: 500 });

  // Best-effort storage cleanup
  try {
    const service = createServiceClient();
    await service.storage.from('references').remove([ref.storage_path]);
  } catch {
    // ignore — DB row already gone
  }

  return NextResponse.json({ ok: true });
}

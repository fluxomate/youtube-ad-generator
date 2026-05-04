import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const HEX = /^#?[0-9a-fA-F]{6}$/;

const UpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  niche: z.string().max(120).nullable().optional(),
  tagline: z.string().max(280).nullable().optional(),
  audience: z.string().max(2000).nullable().optional(),
  tone: z.string().max(2000).nullable().optional(),
  brand_colors: z.array(z.string().regex(HEX)).max(20).optional(),
  fonts: z.array(z.string().max(60)).max(10).optional(),
  logo_path: z.string().max(500).nullable().optional(),
  photography_style: z.string().max(2000).nullable().optional(),
  learned_notes: z.string().max(10000).optional(),
});

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const [{ data: client, error: cErr }, { data: refs, error: rErr }] = await Promise.all([
    supabase.from('clients').select('*').eq('id', params.id).maybeSingle(),
    supabase
      .from('client_reference_images')
      .select('*')
      .eq('client_id', params.id)
      .order('created_at', { ascending: false }),
  ]);
  if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 });
  if (!client) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (rErr) return NextResponse.json({ error: rErr.message }, { status: 500 });

  return NextResponse.json({ client, references: refs ?? [] });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid input', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const update: Record<string, unknown> = { ...parsed.data };
  if (update.brand_colors) {
    update.brand_colors = (update.brand_colors as string[]).map((c) =>
      c.startsWith('#') ? c.toUpperCase() : `#${c.toUpperCase()}`
    );
  }

  const { data, error } = await supabase
    .from('clients')
    .update(update)
    .eq('id', params.id)
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ client: data });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { error } = await supabase.from('clients').delete().eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

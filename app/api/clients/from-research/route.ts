import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

// Lenient schema — research output can be long or messy; we truncate downstream rather than reject.
const Body = z.object({
  name: z.string().min(1),
  niche: z.string().nullable().optional(),
  tagline: z.string().nullable().optional(),
  audience: z.string().nullable().optional(),
  tone: z.string().nullable().optional(),
  photography_style: z.string().nullable().optional(),
  brand_colors: z.array(z.string()).optional().default([]),
  logo_path: z.string().nullable().optional(),
  reference_paths: z.array(z.string()).optional().default([]),
});

function trim(s: string | null | undefined, max: number): string | null {
  if (!s) return null;
  const t = s.trim();
  if (!t) return null;
  return t.length > max ? t.slice(0, max) : t;
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    const fieldErrs = Object.entries(flat.fieldErrors)
      .filter(([, v]) => v && v.length > 0)
      .map(([k, v]) => `${k}: ${v?.[0]}`)
      .join('; ');
    return NextResponse.json(
      {
        error: fieldErrs ? `invalid input — ${fieldErrs}` : 'invalid input',
        issues: flat,
      },
      { status: 400 }
    );
  }
  const d = parsed.data;

  // Truncate to DB column limits and strip empties/dupes.
  const hexLike = (s: string) => /^#?[0-9a-fA-F]{3,8}$/.test(s.trim());
  const colors = (d.brand_colors ?? [])
    .map((c) => c.trim())
    .filter((c) => c.length > 0 && hexLike(c))
    .map((c) => (c.startsWith('#') ? c : `#${c}`).toUpperCase())
    .slice(0, 20);

  const service = createServiceClient();

  // Insert client.
  const { data: client, error: cErr } = await service
    .from('clients')
    .insert({
      owner_id: user.id,
      name: trim(d.name, 120) ?? d.name.slice(0, 120),
      niche: trim(d.niche, 120),
      tagline: trim(d.tagline, 280),
      audience: trim(d.audience, 2000),
      tone: trim(d.tone, 2000),
      photography_style: trim(d.photography_style, 2000),
      brand_colors: colors,
      logo_path: d.logo_path ?? null,
    })
    .select('*')
    .single();

  if (cErr || !client) {
    return NextResponse.json(
      { error: cErr?.message ?? 'failed to create client' },
      { status: 500 }
    );
  }

  // Insert reference image rows pointing at the temp paths (kept in place — no rename).
  if (d.reference_paths.length > 0) {
    const rows = d.reference_paths.map((storage_path) => ({
      client_id: client.id,
      storage_path,
      label: null,
    }));
    const { error: rErr } = await service.from('client_reference_images').insert(rows);
    if (rErr) {
      // Client is already created — log and continue rather than rollback.
      console.error('reference rows insert failed:', rErr.message);
    }
  }

  return NextResponse.json({ client }, { status: 201 });
}

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getProjectFull } from '@/lib/db/projects';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const full = await getProjectFull(params.id);
  if (!full) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(full);
}

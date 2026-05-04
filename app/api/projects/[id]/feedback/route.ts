import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { extractLearning } from '@/lib/ai/extract-learning';
import { summarizeNotes, NOTES_HARD_CAP } from '@/lib/ai/summarize-notes';
import type { AdVersion, AdProject, Client } from '@/lib/types';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const Body = z.object({
  version_id: z.string().uuid(),
  thumbs_up: z.boolean(),
  note: z.string().max(2000).optional().nullable(),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 400 });

  const { data: project } = await supabase
    .from('ad_projects')
    .select('*')
    .eq('id', params.id)
    .maybeSingle<AdProject>();
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const { data: version } = await supabase
    .from('ad_versions')
    .select('*')
    .eq('id', parsed.data.version_id)
    .eq('project_id', params.id)
    .maybeSingle<AdVersion>();
  if (!version) return NextResponse.json({ error: 'version not found' }, { status: 404 });

  const service = createServiceClient();

  // 1) Save thumbs + note on the version
  const { data: updatedVersion, error: vErr } = await service
    .from('ad_versions')
    .update({
      thumbs_up: parsed.data.thumbs_up,
      feedback_note: parsed.data.note ?? null,
    })
    .eq('id', version.id)
    .select('*')
    .single();
  if (vErr) return NextResponse.json({ error: vErr.message }, { status: 500 });

  // 2) Load client for memory update
  const { data: client } = await supabase
    .from('clients')
    .select('*')
    .eq('id', project.client_id)
    .maybeSingle<Client>();
  if (!client) return NextResponse.json({ version: updatedVersion, learning_added: null });

  // 3) Extract a 1-sentence learning
  const learning = await extractLearning({
    clientName: client.name,
    niche: client.niche,
    prompt: version.enhanced_prompt,
    thumbsUp: parsed.data.thumbs_up,
    feedbackNote: parsed.data.note ?? null,
  });

  if (!learning.formatted) {
    return NextResponse.json({ version: updatedVersion, learning_added: null });
  }

  // 4) Append + maybe summarize
  let nextNotes = client.learned_notes
    ? `${client.learned_notes.trimEnd()}\n${learning.formatted}`
    : learning.formatted;

  if (nextNotes.length > NOTES_HARD_CAP) {
    try {
      nextNotes = await summarizeNotes(nextNotes);
    } catch (err) {
      console.error('Failed to summarize learned_notes', err);
      // Fall back: hard-truncate keeping the most recent N chars
      nextNotes = nextNotes.slice(-NOTES_HARD_CAP);
    }
  }

  await service
    .from('clients')
    .update({ learned_notes: nextNotes })
    .eq('id', client.id);

  return NextResponse.json({
    version: updatedVersion,
    learning_added: learning.sentence,
  });
}

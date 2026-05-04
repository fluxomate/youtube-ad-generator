import { getAnthropic, HAIKU_MODEL } from './anthropic';

const SYSTEM = `You are compressing a brand's accumulated style-learning notes.

The input is a chronological bullet list of observations from past ads. Compress it into a deduped, concise bullet list under 4000 characters total.

Rules:
- Keep the most distinctive, repeated, and recent observations.
- Drop one-offs and contradictions (when in conflict, prefer the more recent observation).
- Preserve the dated bullet format: "- [YYYY-MM-DD] observation"
- Do not invent new observations.
- Do not summarize into paragraphs — keep the bullets.

Output ONLY the new bullet list. No preamble.`;

export async function summarizeNotes(notes: string): Promise<string> {
  const anthropic = getAnthropic();
  const res = await anthropic.messages.create({
    model: HAIKU_MODEL,
    max_tokens: 1500,
    system: SYSTEM,
    messages: [{ role: 'user', content: notes }],
  });

  return res.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('\n')
    .trim();
}

export const NOTES_HARD_CAP = 6000;
export const NOTES_TARGET = 4000;

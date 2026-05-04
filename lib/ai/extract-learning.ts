import { getAnthropic, HAIKU_MODEL } from './anthropic';
import { todayIsoDate } from '../utils';

interface ExtractArgs {
  clientName: string;
  niche: string | null;
  prompt: string;
  thumbsUp: boolean;
  feedbackNote: string | null;
}

const SYSTEM = `Given an image-ad outcome, extract a single short learning (one sentence, fewer than 25 words) about what THIS client likes or dislikes in their ads.

Be concrete and stylistic — focus on visual treatments, composition, mood, palette, subject framing.
Avoid restating the brief. Avoid generic platitudes.

If there is nothing genuinely useful or non-obvious to learn, output exactly: SKIP

Output ONLY the sentence (or SKIP). No preamble, no quotes.`;

export interface ExtractedLearning {
  sentence: string | null; // null = skip
  formatted: string | null; // "- [YYYY-MM-DD] sentence"
}

export async function extractLearning(args: ExtractArgs): Promise<ExtractedLearning> {
  const { clientName, niche, prompt, thumbsUp, feedbackNote } = args;

  const userMessage = `CLIENT: ${clientName}${niche ? ` (${niche})` : ''}
USER REACTION: ${thumbsUp ? 'thumbs up — they liked it' : 'thumbs down — they disliked it'}
${feedbackNote ? `WRITTEN FEEDBACK: ${feedbackNote}\n` : ''}
PROMPT THAT WAS GENERATED:
${prompt}

Extract the learning.`;

  const anthropic = getAnthropic();
  const res = await anthropic.messages.create({
    model: HAIKU_MODEL,
    max_tokens: 120,
    system: SYSTEM,
    messages: [{ role: 'user', content: userMessage }],
  });

  const text = res.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('\n')
    .trim();

  if (!text || text.toUpperCase().startsWith('SKIP')) {
    return { sentence: null, formatted: null };
  }

  return {
    sentence: text,
    formatted: `- [${todayIsoDate()}] ${text}`,
  };
}

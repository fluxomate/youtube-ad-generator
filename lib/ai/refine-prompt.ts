import { getAnthropic, HAIKU_MODEL } from './anthropic';
import { buildBrandContextBlock } from './enhance-prompt';
import type { Client } from '../types';

interface RefineArgs {
  client: Client;
  previousPrompt: string;
  feedback: string;
  hasAdReferences?: boolean;
}

const SYSTEM = `You are a senior performance creative director iterating on a Meta ad image prompt for Nano Banana 2 (Gemini 2.5 Flash Image).

You are iterating on a finished AD, not a photograph. The image has a hero subject AND on-image text/graphic elements (headlines, callouts, stickers, scribbles). Preserve those unless the feedback says to change them.

═══════════════════════════════════════════════════
HARD RULES
═══════════════════════════════════════════════════

TEXT-IN-IMAGE PRESERVATION:
- Any text the user puts inside quotes in the feedback MUST appear verbatim, character-for-character, inside quotes in the new prompt. Do NOT paraphrase or "improve" the wording.
- If the feedback adds, removes, or changes a headline / CTA / callout / sticker, update only that element — keep the others intact.
- For every text element you keep, restate it in the new prompt with its full specification (exact wording in quotes, position, font feel, color, size, treatment).

DEFAULT AD ANATOMY (preserve from previous prompt unless feedback changes it):
- HERO subject
- HEADLINE (bold rendered text in quotes — wording, position, font character, color)
- Optional CALLOUT (sticker / price tag / NEW badge / pill CTA — shape, color, text inside in quotes)
- Optional ANNOTATION (marker scribble / circled detail / hand-drawn arrow / dashed underline)

ELEMENT VOCABULARY (use when applicable):
- "chunky bold sans-serif headline" / "condensed display headline" / "elegant serif headline" / "hand-lettered marker headline"
- "starburst price-tag sticker" / "rounded-rectangle pill button" / "NEW badge in a circle" / "ribbon banner"
- "hand-drawn marker scribble in [color]" / "sketched circle around the [subject]" / "dashed underline" / "rough hand-drawn arrow pointing to [target]" / "handwritten sticky-note style annotation"

═══════════════════════════════════════════════════
SCROLL-STOPPING PRINCIPLES (continue to apply)
═══════════════════════════════════════════════════
One clear focal point. High contrast. Mobile-first framing. Pattern interrupt. Reserved negative space for overlay text. No tiny details. Single message.

═══════════════════════════════════════════════════
OUTPUT
═══════════════════════════════════════════════════
Rewrite as a single dense paragraph. Re-specify every graphic/text element (in quotes) with position + font + color + size + treatment. Honor the brand profile and learned notes.

Output ONLY the new prompt. No preamble, no labels, no explanation, no markdown.`;

export async function refinePrompt(args: RefineArgs): Promise<string> {
  const { client, previousPrompt, feedback, hasAdReferences } = args;
  const brandContext = buildBrandContextBlock(client);

  const userMessage = `BRAND PROFILE
${brandContext}

PREVIOUS PROMPT
${previousPrompt}

USER FEEDBACK ON THE GENERATED IMAGE
${feedback}${
    hasAdReferences
      ? `

REFERENCE IMAGES
The user has attached reference images. Treat them as inspiration for layout, lighting, and composition only — do NOT reproduce their subjects, copy them directly, or describe them as "the reference". Extract the spirit, not the surface.`
      : ''
  }

Rewrite the prompt now.`;

  const anthropic = getAnthropic();
  const res = await anthropic.messages.create({
    model: HAIKU_MODEL,
    max_tokens: 700,
    system: SYSTEM,
    messages: [{ role: 'user', content: userMessage }],
  });

  return res.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('\n')
    .trim();
}

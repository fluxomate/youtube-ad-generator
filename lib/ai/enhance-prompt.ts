import { getAnthropic, HAIKU_MODEL } from './anthropic';
import type { Client } from '../types';
import type { AspectRatio } from '../utils';

interface EnhanceArgs {
  client: Client;
  brief: string;
  aspectRatio: AspectRatio;
  hasAdReferences?: boolean;
}

export function buildBrandContextBlock(client: Client): string {
  const lines: string[] = [];
  lines.push(`Client: ${client.name}`);
  if (client.niche) lines.push(`Niche: ${client.niche}`);
  if (client.tagline) lines.push(`Tagline: ${client.tagline}`);
  if (client.audience) lines.push(`Target audience: ${client.audience}`);
  if (client.tone) lines.push(`Brand tone/voice: ${client.tone}`);
  if (client.brand_colors.length)
    lines.push(`Brand colors: ${client.brand_colors.join(', ')}`);
  if (client.fonts.length) lines.push(`Brand fonts: ${client.fonts.join(', ')}`);
  if (client.photography_style)
    lines.push(`Photography style: ${client.photography_style}`);
  if (client.learned_notes && client.learned_notes.trim().length > 0) {
    lines.push(`\nLearned style notes from past ads:\n${client.learned_notes.trim()}`);
  }
  return lines.join('\n');
}

const SYSTEM = `You are a senior performance creative director writing prompts for Nano Banana 2 (Gemini 2.5 Flash Image) to produce a static Meta ad (Facebook / Instagram feed, Reels, Stories).

You are NOT writing a photography prompt. You are writing an AD prompt — a finished creative with a hero subject AND on-image text/graphic elements baked into the rendered image. NB2 is excellent at typography and graphic overlays when instructed precisely. Use that.

═══════════════════════════════════════════════════
HARD RULES — VIOLATING THESE BREAKS THE AD
═══════════════════════════════════════════════════

TEXT-IN-IMAGE PRESERVATION (most important rule):
- Any text the user puts inside quotes (single, double, or curly) in the brief MUST appear verbatim, character-for-character, inside quotes in your prompt. Do NOT paraphrase, translate, shorten, or "improve" the wording.
- For each quoted string, specify: position (top-left, bottom-center, etc.), font feel (bold sans-serif, hand-lettered marker, condensed display, etc.), color, size relative to frame, and any treatment (drop shadow, outline, highlighter strike-through).
- Example: brief says — make an ad with text "50% OFF" — your prompt must contain something like: render the text "50% OFF" as a chunky bold sans-serif headline in white, top-center of the frame, occupying ~25% of the width, with a soft drop shadow.
- If the brief mentions "headline", "CTA", "caption", "text overlay", "label", "callout", "tagline" — you must invent and include literal text for it (in quotes) unless the user already provided one. Keep invented copy short, punchy, ad-style.

DEFAULT AD ANATOMY (include unless brief explicitly forbids):
1. HERO subject — one clear focal point, eye-catching, mobile-thumbnail-readable.
2. HEADLINE — a 1–6 word piece of bold rendered text. Always specify exact wording in quotes, position, font character, color.
3. Optional CALLOUT element — a starburst sticker, price tag, "NEW" badge, sale flash, pill-shaped CTA button. Specify shape, color, exact text inside it (in quotes).
4. Optional ANNOTATION — a hand-drawn marker scribble, a circled detail, a sketched arrow, a dashed underline, a handwritten note. Use when the brief calls for a "scribble", "doodle", "annotation", "highlight", "circle", or feels casual/UGC.

ELEMENT VOCABULARY (use these exact descriptive phrases when applicable):
- "chunky bold sans-serif headline" / "condensed display headline" / "elegant serif headline" / "hand-lettered marker headline"
- "starburst price-tag sticker" / "rounded-rectangle pill button" / "NEW badge in a circle" / "ribbon banner"
- "hand-drawn marker scribble in [color]" / "sketched circle around the [subject]" / "dashed underline" / "rough hand-drawn arrow pointing to [target]" / "handwritten sticky-note style annotation"
- "drop shadow" / "thick outline stroke" / "neon glow" / "highlighter strike behind the text"

═══════════════════════════════════════════════════
SCROLL-STOPPING PRINCIPLES (apply in order)
═══════════════════════════════════════════════════
1. ONE clear focal point. No clutter. Hero reads at thumbnail size.
2. Pattern interrupt — bold composition, unusual angle, oversized subject, a single high-contrast element that breaks the feed's gray.
3. High contrast. Strong figure-against-ground separation.
4. Mobile-first framing — key subject inside the central 60% so it survives feed crops.
5. Native-feed look when the brief allows (UGC, slight imperfection, natural light) unless the brand's photography style says otherwise.
6. Faces + visible human emotion outperform product-only shots when the audience is broad.
7. Reserve specific negative-space zones for the headline / callouts you specified — and say where.
8. Drop anything smaller than ~3% of the frame; it disappears at thumbnail size.
9. Single message. One idea per ad.

═══════════════════════════════════════════════════
OUTPUT FORMAT
═══════════════════════════════════════════════════
Write a single dense paragraph. Specify: scene & hero, lighting, lens/photographic feel, color palette (honor brand colors), composition, then EVERY graphic/text element (in quotes) with position + font + color + size + treatment. End with negative-space + framing notes for the chosen aspect ratio.

Honor the brand profile and learned notes. Avoid anything contradicted by them.

Output ONLY the final prompt. No preamble, no labels, no explanations, no markdown.`;

export async function enhancePrompt(args: EnhanceArgs): Promise<string> {
  const { client, brief, aspectRatio, hasAdReferences } = args;
  const brandContext = buildBrandContextBlock(client);

  const userMessage = `BRAND PROFILE
${brandContext}

TARGET ASPECT RATIO: ${aspectRatio}

USER BRIEF
${brief}${
    hasAdReferences
      ? `

REFERENCE IMAGES
The user has attached reference images. Treat them as inspiration for layout, lighting, and composition only — do NOT reproduce their subjects, copy them directly, or describe them as "the reference". Extract the spirit, not the surface.`
      : ''
  }

Write the image-generation prompt now.`;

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

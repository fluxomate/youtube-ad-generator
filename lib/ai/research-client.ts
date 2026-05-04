import { getAnthropic, SONNET_MODEL } from './anthropic';
import type { ClientResearchResult } from '../types';

interface ResearchArgs {
  name: string;
  websiteUrl: string;
}

export interface RawResearchResult extends ClientResearchResult {
  /** The logo URL Claude extracted from the site (if any). Server downloads this. */
  logo_url: string | null;
  /** Up to 6 hero / lifestyle image URLs Claude extracted. Server downloads these. */
  reference_image_urls: string[];
}

const SYSTEM = `You are a brand researcher. Given a brand name and their website, use the web_search and web_fetch tools to read their site and gather brand identity information for a marketing platform.

Your goal: produce a structured profile that lets a creative team generate on-brand ads without having met the client.

WHAT TO LOOK FOR
- Niche / category — what they actually sell.
- Tagline or core promise.
- Target audience — who the brand speaks to.
- Tone of voice — adjectives that capture how they write (warm, irreverent, technical, etc.).
- Photography style — lighting, mood, palette, subject choices used in their imagery.
- Brand colors — extract from CSS or visible imagery as hex codes (3–6 max).
- Logo URL — direct link to the highest-quality logo image on the site.
- Hero / lifestyle imagery — 3–6 prominent product or lifestyle images from the site that represent their visual style.

PROCESS
1. Fetch the homepage. If the homepage is sparse, fetch /about, /press, /shop, or similar.
2. If the user-provided URL fails or seems wrong, do one web_search for the brand name and pick the best canonical site.
3. Extract image URLs in absolute form (resolve relative paths against the site origin). Filter to .png / .jpg / .jpeg / .webp / .svg.
4. Skip stock UI assets, social icons, payment provider logos, and anything that isn't representative brand imagery.

OUTPUT
Once you have enough, call the submit_research tool with your findings. If a field is genuinely unknown, leave it null (or empty array). Do NOT invent data. Do not output anything else after the tool call.`;

const SUBMIT_TOOL = {
  name: 'submit_research',
  description: 'Submit the structured brand research result.',
  input_schema: {
    type: 'object' as const,
    properties: {
      niche: { type: ['string', 'null'] },
      tagline: { type: ['string', 'null'] },
      audience: { type: ['string', 'null'] },
      tone: { type: ['string', 'null'] },
      photography_style: { type: ['string', 'null'] },
      brand_colors: {
        type: 'array',
        items: { type: 'string' },
        description: 'Hex color codes like "#1A2B3C". Max 6.',
      },
      logo_url: {
        type: ['string', 'null'],
        description: 'Absolute URL to the brand logo image.',
      },
      reference_image_urls: {
        type: 'array',
        items: { type: 'string' },
        description: 'Absolute URLs of 3–6 representative brand images.',
      },
      notes: {
        type: ['string', 'null'],
        description: 'Anything else worth noting (positioning, voice quirks, etc.).',
      },
    },
    required: [
      'niche',
      'tagline',
      'audience',
      'tone',
      'photography_style',
      'brand_colors',
      'logo_url',
      'reference_image_urls',
      'notes',
    ],
  },
};

export async function researchClient(args: ResearchArgs): Promise<RawResearchResult> {
  const anthropic = getAnthropic();

  const userMessage = `Brand: ${args.name}
Website: ${args.websiteUrl}

Research this brand and submit the result.`;

  const res = await anthropic.messages.create({
    model: SONNET_MODEL,
    max_tokens: 4096,
    system: SYSTEM,
    tools: [
      { type: 'web_search_20250305', name: 'web_search', max_uses: 4 } as never,
      { type: 'web_fetch_20250910', name: 'web_fetch', max_uses: 6 } as never,
      SUBMIT_TOOL as never,
    ],
    messages: [{ role: 'user', content: userMessage }],
  });

  // Find the tool_use block for submit_research.
  const submit = res.content.find(
    (b) => b.type === 'tool_use' && b.name === 'submit_research'
  );
  if (!submit || submit.type !== 'tool_use') {
    throw new Error('Research did not produce a structured result.');
  }
  const input = submit.input as Partial<RawResearchResult>;

  const colors = Array.isArray(input.brand_colors)
    ? input.brand_colors.filter((c): c is string => typeof c === 'string').slice(0, 6)
    : [];
  const refs = Array.isArray(input.reference_image_urls)
    ? input.reference_image_urls.filter((u): u is string => typeof u === 'string').slice(0, 6)
    : [];

  return {
    niche: input.niche ?? null,
    tagline: input.tagline ?? null,
    audience: input.audience ?? null,
    tone: input.tone ?? null,
    photography_style: input.photography_style ?? null,
    brand_colors: colors,
    logo_url: input.logo_url ?? null,
    reference_image_urls: refs,
    notes: input.notes ?? null,
  };
}

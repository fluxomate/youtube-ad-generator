import Anthropic from '@anthropic-ai/sdk';

let cached: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (!cached) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error(
        'ANTHROPIC_API_KEY is missing or empty. If your parent shell has it set to "" (Claude Code does this), run `unset ANTHROPIC_API_KEY` before `npm run dev` so the .env.local value can take effect.'
      );
    }
    cached = new Anthropic({ apiKey });
  }
  return cached;
}

export const HAIKU_MODEL = 'claude-haiku-4-5-20251001';
export const SONNET_MODEL = 'claude-sonnet-4-6';

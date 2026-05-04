import { fal } from '@fal-ai/client';

let configured = false;

export function getFal() {
  if (!configured) {
    const credentials = process.env.FAL_KEY;
    if (!credentials) {
      throw new Error(
        'FAL_KEY is missing or empty. Check .env.local — if a parent shell exports an empty value, `unset FAL_KEY` before `npm run dev`.'
      );
    }
    fal.config({ credentials });
    configured = true;
  }
  return fal;
}

// Nano Banana 2 — Google's Gemini 2.5 Flash Image, latest generation. Use /edit when conditioning on reference images.
export const NANO_BANANA = 'fal-ai/nano-banana-2';
export const NANO_BANANA_EDIT = 'fal-ai/nano-banana-2/edit';

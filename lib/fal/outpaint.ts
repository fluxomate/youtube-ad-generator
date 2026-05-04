import { editImage } from './edit';
import type { AspectRatio } from '../utils';
import type { FalImage } from './generate';

const REFRAME_PROMPT = (target: AspectRatio) =>
  `Re-frame this image to a ${target} aspect ratio. Preserve the subject, brand elements, color palette, lighting, and overall composition. Extend the scene naturally to fill the new aspect ratio. Do not add new subjects or change the existing ones.`;

/**
 * Reframe an existing image into a new aspect ratio via Nano Banana edit.
 * Used by the approval fan-out to produce 9:16 / 4:5 / 16:9 variants from the master.
 */
export async function reframeImage(
  masterImageUrl: string,
  targetAspect: AspectRatio
): Promise<FalImage & { requestId: string }> {
  const result = await editImage({
    prompt: REFRAME_PROMPT(targetAspect),
    imageUrls: [masterImageUrl],
    aspectRatio: targetAspect,
  });
  return { ...result.images[0], requestId: result.requestId };
}

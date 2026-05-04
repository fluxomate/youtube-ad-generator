import { getFal, NANO_BANANA_EDIT } from './client';
import type { AspectRatio } from '../utils';
import type { FalGenerationResult } from './generate';

interface EditArgs {
  prompt: string;
  /** Anchor image(s) — first one is the primary edit target. */
  imageUrls: string[];
  /** "auto" preserves the source ratio. Pass an explicit ratio to reframe (used in fan-out). */
  aspectRatio?: AspectRatio | 'auto';
  /** Number of model-level variations to produce. Defaults to 1. Max 4. */
  numImages?: number;
}

export async function editImage(args: EditArgs): Promise<FalGenerationResult> {
  const { prompt, imageUrls, aspectRatio = 'auto', numImages = 1 } = args;
  if (imageUrls.length === 0) throw new Error('editImage requires at least one image_url');

  const fal = getFal();

  const result = await fal.subscribe(NANO_BANANA_EDIT, {
    input: {
      prompt,
      image_urls: imageUrls,
      num_images: numImages,
      aspect_ratio: aspectRatio,
      output_format: 'png',
      resolution: '2K',
      thinking_level: 'high',
    },
    logs: false,
  });

  const data = result.data as {
    images?: Array<{
      url: string;
      width: number;
      height: number;
      content_type: string;
      file_name: string;
    }>;
  };
  const images = data.images ?? [];
  if (images.length === 0) throw new Error('fal edit returned no images');

  return {
    images: images.map((img) => ({
      url: img.url,
      width: img.width,
      height: img.height,
      contentType: img.content_type,
      fileName: img.file_name,
    })),
    requestId: result.requestId,
  };
}

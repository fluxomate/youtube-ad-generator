import { getFal, NANO_BANANA, NANO_BANANA_EDIT } from './client';
import type { AspectRatio } from '../utils';

interface GenerateArgs {
  prompt: string;
  aspectRatio: AspectRatio;
  /** Optional reference images (logos, per-ad inspiration) — passed to Nano Banana for visual context. */
  referenceUrls?: string[];
  /** Number of model-level variations to produce in a single call. Defaults to 1. Max 4. */
  numImages?: number;
}

export interface FalImage {
  url: string;
  width: number;
  height: number;
  contentType: string;
  fileName: string;
}

export interface FalGenerationResult {
  images: FalImage[];
  requestId: string;
}

export async function generateImage(args: GenerateArgs): Promise<FalGenerationResult> {
  const { prompt, aspectRatio, referenceUrls, numImages = 1 } = args;
  const fal = getFal();

  // When references are present, route through the edit endpoint so they influence the result.
  // Otherwise use the pure text→image endpoint.
  const useEdit = referenceUrls && referenceUrls.length > 0;

  const result = useEdit
    ? await fal.subscribe(NANO_BANANA_EDIT, {
        input: {
          prompt,
          image_urls: referenceUrls,
          num_images: numImages,
          aspect_ratio: aspectRatio,
          output_format: 'png',
          resolution: '2K',
          thinking_level: 'high',
        },
        logs: false,
      })
    : await fal.subscribe(NANO_BANANA, {
        input: {
          prompt,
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
  if (images.length === 0) throw new Error('fal returned no images');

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

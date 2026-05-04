import { getFal } from './client';

interface UpscaleArgs {
  imageUrl: string;
  /** 2 = doubles each dimension. Keep at 2 for "crispier" without huge files. */
  scale?: 2 | 4;
}

export interface UpscaleResult {
  url: string;
  width?: number;
  height?: number;
  contentType: string;
  requestId: string;
}

/**
 * Conservative upscale via Real-ESRGAN. Doesn't reinterpret content — just sharpens
 * and adds resolution. At scale=2 a typical 1080×1080 PNG becomes 2160×2160, ~5–10 MB.
 */
export async function upscaleImage(args: UpscaleArgs): Promise<UpscaleResult> {
  const { imageUrl, scale = 2 } = args;
  const fal = getFal();

  const result = await fal.subscribe('fal-ai/esrgan', {
    input: {
      image_url: imageUrl,
      scale,
      face: false,
    },
    logs: false,
  });

  const data = result.data as {
    image?: { url: string; width?: number; height?: number; content_type?: string };
  };
  const img = data.image;
  if (!img?.url) throw new Error('upscaler returned no image');

  return {
    url: img.url,
    width: img.width,
    height: img.height,
    contentType: img.content_type ?? 'image/png',
    requestId: result.requestId,
  };
}

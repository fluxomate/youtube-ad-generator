import { createServiceClient } from '../supabase/server';
import type { Bucket } from './upload';

const ONE_HOUR = 60 * 60;

export async function getSignedUrl(
  bucket: Bucket,
  path: string,
  expiresIn: number = ONE_HOUR
): Promise<string> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) {
    throw new Error(`Signed URL failed for ${bucket}/${path}: ${error?.message}`);
  }
  return data.signedUrl;
}

/** Batch helper — keeps order. Skips null/undefined paths. */
export async function getSignedUrls(
  bucket: Bucket,
  paths: Array<string | null | undefined>
): Promise<string[]> {
  const out: string[] = [];
  for (const p of paths) {
    if (!p) continue;
    out.push(await getSignedUrl(bucket, p));
  }
  return out;
}

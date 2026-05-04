import { createServiceClient } from '../supabase/server';

export type Bucket = 'logos' | 'references' | 'ads';

interface UploadFromUrlArgs {
  bucket: Bucket;
  /** Storage path under the bucket. Must start with `${ownerId}/...` to satisfy RLS. */
  path: string;
  sourceUrl: string;
  contentType?: string;
}

/**
 * Download a remote URL (e.g. fal.media output) and upload to a private Supabase
 * Storage bucket using the service role. Returns the storage path.
 */
export async function uploadFromUrl(args: UploadFromUrlArgs): Promise<string> {
  const { bucket, path, sourceUrl, contentType } = args;

  const res = await fetch(sourceUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch source image (${res.status}): ${sourceUrl}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const finalContentType =
    contentType ?? res.headers.get('content-type') ?? 'image/png';

  const supabase = createServiceClient();
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, buf, {
      contentType: finalContentType,
      upsert: true,
    });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return path;
}

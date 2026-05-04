import { createServiceClient } from '../supabase/server';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED = /^image\/(png|jpe?g|webp|svg\+xml|gif)$/i;

interface DownloadArgs {
  url: string;
  /** Storage path under the bucket. Must start with `${ownerId}/...` to satisfy RLS. */
  path: string;
  bucket: 'logos' | 'references';
}

/**
 * Fetch a remote image, validate type + size, and upload to Supabase Storage via the service role.
 * Throws on any failure — caller should use Promise.allSettled to tolerate per-image failures.
 */
export async function downloadAndUpload(args: DownloadArgs): Promise<string> {
  const { url, path, bucket } = args;

  let res: Response;
  try {
    res = await fetch(url, { redirect: 'follow' });
  } catch (err) {
    throw new Error(`fetch failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!res.ok) throw new Error(`fetch ${res.status}: ${url}`);

  const contentType = res.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
  if (!ALLOWED.test(contentType)) {
    throw new Error(`unsupported content-type: ${contentType || 'unknown'}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_BYTES) {
    throw new Error(`image too large (${buf.byteLength} bytes)`);
  }
  if (buf.byteLength === 0) throw new Error('empty image');

  const supabase = createServiceClient();
  const { error } = await supabase.storage.from(bucket).upload(path, buf, {
    contentType,
    upsert: true,
  });
  if (error) throw new Error(`storage upload failed: ${error.message}`);

  return path;
}

export function inferExtension(url: string, contentTypeHint?: string | null): string {
  if (contentTypeHint) {
    const ct = contentTypeHint.toLowerCase();
    if (ct.includes('jpeg') || ct.includes('jpg')) return 'jpg';
    if (ct.includes('png')) return 'png';
    if (ct.includes('webp')) return 'webp';
    if (ct.includes('svg')) return 'svg';
    if (ct.includes('gif')) return 'gif';
  }
  const m = /\.([a-zA-Z0-9]{2,4})(?:\?|#|$)/.exec(url);
  if (m) return m[1].toLowerCase();
  return 'png';
}

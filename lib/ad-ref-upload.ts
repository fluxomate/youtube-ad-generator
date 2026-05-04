'use client';

import { createClient } from '@/lib/supabase/client';

export async function uploadAdReference(file: File): Promise<{ path: string }> {
  const res = await fetch('/api/ads/upload-ref', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name }),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || 'Failed to mint upload URL');
  }
  const { bucket, path, token } = await res.json();

  const supabase = createClient();
  const { error } = await supabase.storage
    .from(bucket)
    .uploadToSignedUrl(path, token, file, { contentType: file.type, upsert: true });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);

  return { path };
}

'use client';

import { createClient } from '@/lib/supabase/client';

interface UploadArgs {
  clientId: string;
  kind: 'logo' | 'reference';
  file: File;
}

export async function uploadClientAsset({ clientId, kind, file }: UploadArgs): Promise<{
  bucket: 'logos' | 'references';
  path: string;
}> {
  // 1. Ask the server for a signed upload URL (server enforces RLS path scoping)
  const res = await fetch(`/api/clients/${clientId}/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, filename: file.name }),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || 'Failed to mint upload URL');
  }
  const { bucket, path, token } = await res.json();

  // 2. Upload the file directly to Supabase Storage from the browser
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(bucket)
    .uploadToSignedUrl(path, token, file, { contentType: file.type, upsert: true });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);

  return { bucket, path };
}

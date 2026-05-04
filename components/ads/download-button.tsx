'use client';

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Bucket } from '@/lib/storage/upload';

interface Props {
  bucket: Bucket;
  path: string;
  filename: string;
  className?: string;
  /** "icon" = small floating circle, "inline" = text + icon row. Default "icon". */
  variant?: 'icon' | 'inline';
}

export function DownloadButton({ bucket, path, filename, className, variant = 'icon' }: Props) {
  const [busy, setBusy] = useState(false);

  async function go(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/storage/signed-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bucket, path }),
      });
      if (!res.ok) throw new Error(`Could not sign URL (${res.status})`);
      const { url } = (await res.json()) as { url: string };

      // Fetch the image as a blob so the browser actually downloads it
      // (cross-origin signed URLs ignore the <a download> attribute).
      const imgRes = await fetch(url);
      if (!imgRes.ok) throw new Error(`Download failed (${imgRes.status})`);
      const blob = await imgRes.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setBusy(false);
    }
  }

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className={cn(
          'text-xs text-txt-secondary hover:text-txt-primary inline-flex items-center gap-1 disabled:opacity-50',
          className
        )}
      >
        {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
        Download
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={busy}
      aria-label="Download image"
      title="Download"
      className={cn(
        'rounded-md bg-black/60 hover:bg-black/80 text-white p-1.5 backdrop-blur-sm transition-colors disabled:opacity-50',
        className
      )}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
    </button>
  );
}

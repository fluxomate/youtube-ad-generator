'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { Bucket } from '@/lib/storage/upload';

interface SignedImageProps {
  bucket: Bucket;
  path: string | null;
  alt: string;
  className?: string;
  /** Re-fetch when this value changes. */
  cacheKey?: string;
}

const memCache = new Map<string, { url: string; ts: number }>();
const TTL = 50 * 60 * 1000;

async function fetchSignedUrl(
  bucket: Bucket,
  path: string,
  cacheKey?: string
): Promise<string> {
  const key = `${bucket}:${path}:${cacheKey ?? ''}`;
  const hit = memCache.get(key);
  if (hit && Date.now() - hit.ts < TTL) return hit.url;

  const res = await fetch('/api/storage/signed-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bucket, path }),
  });
  if (!res.ok) throw new Error('Failed to load image');
  const { url } = await res.json();
  memCache.set(key, { url, ts: Date.now() });
  return url;
}

export function SignedImage({ bucket, path, alt, className, cacheKey }: SignedImageProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!path) {
      setUrl(null);
      return;
    }
    setError(false);
    fetchSignedUrl(bucket, path, cacheKey)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [bucket, path, cacheKey]);

  if (!path) return null;

  if (error) {
    return (
      <div className={cn('flex items-center justify-center text-xs text-txt-tertiary bg-surface-2', className)}>
        Failed to load
      </div>
    );
  }

  if (!url) {
    return <div className={cn('animate-pulse bg-surface-2', className)} />;
  }

  /* eslint-disable-next-line @next/next/no-img-element */
  return <img src={url} alt={alt} className={className} />;
}

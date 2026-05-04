'use client';

import { useState } from 'react';
import { Image as ImageIcon, Maximize2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { SignedImage } from '@/components/brand/signed-image';
import type { AdVersion } from '@/lib/types';
import { DownloadButton } from './download-button';

interface Props {
  version: AdVersion | null;
  projectId: string;
  onUpscaled: (next: AdVersion) => void;
}

export function CurrentImage({ version, projectId, onUpscaled }: Props) {
  const [busy, setBusy] = useState(false);
  const [bust, setBust] = useState(0);

  async function upscale() {
    if (!version || busy) return;
    setBusy(true);
    toast.loading('Upscaling…', { id: 'upscale' });
    try {
      const res = await fetch(`/api/projects/${projectId}/versions/${version.id}/upscale`, {
        method: 'POST',
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Upscale failed');
      }
      const { version: updated } = (await res.json()) as { version: AdVersion };
      onUpscaled(updated);
      setBust((n) => n + 1);
      toast.success('Upscaled', { id: 'upscale' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upscale failed', { id: 'upscale' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-center bg-black/20 p-3">
        {!version || !version.image_storage_path ? (
          <div className="aspect-square w-full flex flex-col items-center justify-center text-txt-tertiary text-sm">
            <ImageIcon className="h-8 w-8 mb-2" />
            <span>No image yet</span>
          </div>
        ) : (
          <div className="relative w-full max-h-[70vh] flex items-center justify-center">
            <SignedImage
              bucket="ads"
              path={version.image_storage_path}
              alt={`Version ${version.version_number}`}
              className="max-h-[70vh] w-auto rounded-lg"
              cacheKey={`${version.id}:${bust}`}
            />
            <div className="absolute top-2 right-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={upscale}
                disabled={busy}
                aria-label="Upscale image"
                title="Upscale 2× — sharper, no creative changes"
                className="rounded-md bg-black/60 hover:bg-black/80 text-white p-1.5 backdrop-blur-sm transition-colors disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
              <DownloadButton
                bucket="ads"
                path={version.image_storage_path}
                filename={`ad-v${version.version_number}${
                  version.variation_index > 0 ? `-${version.variation_index + 1}` : ''
                }.png`}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

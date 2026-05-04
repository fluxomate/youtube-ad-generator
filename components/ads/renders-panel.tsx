'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SignedImage } from '@/components/brand/signed-image';
import type { AdRender } from '@/lib/types';
import { ASPECT_LABELS } from '@/lib/utils';
import { DownloadButton } from './download-button';

interface Props {
  renders: AdRender[];
}

export function RendersPanel({ renders }: Props) {
  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-semibold">All sizes</h3>
      </CardHeader>
      <CardContent className="space-y-3">
        {renders
          .slice()
          .sort((a, b) => a.aspect_ratio.localeCompare(b.aspect_ratio))
          .map((r) => (
            <div key={r.id} className="rounded-lg border border-border bg-surface-2 overflow-hidden">
              <div className="relative bg-black/30 flex items-center justify-center min-h-[120px]">
                {r.status === 'completed' && r.storage_path ? (
                  <>
                    <SignedImage
                      bucket="ads"
                      path={r.storage_path}
                      alt={r.aspect_ratio}
                      className="max-h-40 w-auto"
                      cacheKey={r.id}
                    />
                    <DownloadButton
                      bucket="ads"
                      path={r.storage_path}
                      filename={`ad-${r.aspect_ratio.replace(':', 'x')}.png`}
                      className="absolute top-1.5 right-1.5"
                    />
                  </>
                ) : r.status === 'pending' ? (
                  <span className="text-xs text-txt-tertiary py-8">generating…</span>
                ) : (
                  <span className="text-xs text-health-red py-8" title={r.error ?? ''}>
                    failed
                  </span>
                )}
              </div>
              <div className="p-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium">{r.aspect_ratio}</p>
                  <p className="text-[10px] text-txt-tertiary truncate">
                    {ASPECT_LABELS[r.aspect_ratio]}
                  </p>
                </div>
                {r.status === 'completed' && r.storage_path ? (
                  <DownloadButton
                    bucket="ads"
                    path={r.storage_path}
                    filename={`ad-${r.aspect_ratio.replace(':', 'x')}.png`}
                    variant="inline"
                  />
                ) : (
                  <Badge variant={r.status === 'failed' ? 'danger' : 'default'}>
                    {r.status}
                  </Badge>
                )}
              </div>
            </div>
          ))}
      </CardContent>
    </Card>
  );
}

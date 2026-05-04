'use client';

import { useState } from 'react';
import { Sparkles, Layers, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DownloadButton } from './download-button';
import type { AdVersion } from '@/lib/types';

interface Props {
  approvedVersion: AdVersion;
  onMoreLikeThis: (count: number) => Promise<void>;
  onFanOut: () => Promise<void>;
  generatingMore: boolean;
  fanningOut: boolean;
  hasFanOutRenders: boolean;
}

const COUNT_OPTIONS = [1, 4, 8] as const;

export function PostApprovalPanel({
  approvedVersion,
  onMoreLikeThis,
  onFanOut,
  generatingMore,
  fanningOut,
  hasFanOutRenders,
}: Props) {
  const [count, setCount] = useState<number>(4);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-health-green" />
          <h3 className="text-sm font-semibold">Approved — what now?</h3>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Download */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 p-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">Download the approved image</p>
            <p className="text-[11px] text-txt-tertiary">
              {approvedVersion.aspect_ratio} · {approvedVersion.width}×{approvedVersion.height}
            </p>
          </div>
          {approvedVersion.image_storage_path && (
            <DownloadButton
              bucket="ads"
              path={approvedVersion.image_storage_path}
              filename={`ad-approved-${approvedVersion.aspect_ratio.replace(':', 'x')}.png`}
              variant="inline"
            />
          )}
        </div>

        {/* More like this */}
        <div className="rounded-lg border border-border bg-surface-2 p-3 space-y-2.5">
          <div>
            <p className="text-sm font-medium">Generate more like this</p>
            <p className="text-[11px] text-txt-tertiary">
              Same prompt, fresh seeds — new variations join the version tree.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-txt-tertiary mr-1">Count</span>
            {COUNT_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                disabled={generatingMore}
                className={`px-2.5 py-1 rounded text-xs border transition-colors disabled:opacity-50 ${
                  count === n
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border hover:border-primary/40'
                }`}
              >
                {n}
              </button>
            ))}
            <Button
              size="sm"
              className="ml-auto"
              loading={generatingMore}
              disabled={generatingMore}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => onMoreLikeThis(count)}
            >
              Generate {count}
            </Button>
          </div>
        </div>

        {/* Fan-out */}
        <div className="rounded-lg border border-border bg-surface-2 p-3 space-y-2.5">
          <div>
            <p className="text-sm font-medium">Generate other aspect ratios</p>
            <p className="text-[11px] text-txt-tertiary">
              Reframe the approved image into the 3 other ad formats. ~30–90s.
            </p>
          </div>
          <div className="flex items-center justify-end">
            <Button
              size="sm"
              variant="secondary"
              loading={fanningOut}
              disabled={fanningOut}
              leftIcon={<Layers className="h-3.5 w-3.5" />}
              onClick={onFanOut}
            >
              {hasFanOutRenders ? 'Regenerate other sizes' : 'Generate other sizes'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

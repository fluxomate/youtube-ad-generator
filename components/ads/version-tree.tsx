'use client';

import { ThumbsUp, ThumbsDown, Check } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { SignedImage } from '@/components/brand/signed-image';
import { cn } from '@/lib/utils';
import type { AdVersion } from '@/lib/types';
import { DownloadButton } from './download-button';

interface Props {
  versions: AdVersion[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  approvedId: string | null;
}

export function VersionTree({ versions, selectedId, onSelect, approvedId }: Props) {
  // Group siblings by variation_group so a 4-variation generation renders as one row with 4 thumbnails.
  const groups = new Map<string, AdVersion[]>();
  for (const v of versions) {
    const key = v.variation_group ?? v.id;
    const arr = groups.get(key) ?? [];
    arr.push(v);
    groups.set(key, arr);
  }
  const ordered = Array.from(groups.values())
    .map((arr) => arr.slice().sort((a, b) => a.variation_index - b.variation_index))
    .sort((a, b) => b[0].version_number - a[0].version_number);

  return (
    <Card className="lg:sticky lg:top-4">
      <CardHeader>
        <h3 className="text-sm font-semibold">Versions</h3>
      </CardHeader>
      <CardContent className="space-y-3 max-h-[calc(100vh-12rem)] overflow-y-auto">
        {ordered.map((group) => {
          const head = group[0];
          const isApproved = group.some((v) => v.id === approvedId);
          return (
            <div key={head.variation_group ?? head.id} className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-1">
                <span className="text-sm font-medium">v{head.version_number}</span>
                {group.length > 1 && (
                  <span className="text-[10px] text-txt-tertiary">
                    {group.length} variations
                  </span>
                )}
                {isApproved && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-health-green">
                    <Check className="h-3 w-3" /> approved
                  </span>
                )}
              </div>
              {head.user_feedback ? (
                <p className="text-[11px] text-txt-secondary px-1 line-clamp-2">
                  {head.user_feedback}
                </p>
              ) : (
                <p className="text-[11px] text-txt-tertiary px-1 italic">initial generation</p>
              )}
              <div className={cn('flex gap-1.5', group.length > 1 ? 'flex-wrap' : '')}>
                {group.map((v) => {
                  const isSelected = v.id === selectedId;
                  return (
                    <div
                      key={v.id}
                      className={cn(
                        'group/thumb relative h-14 w-14 shrink-0 rounded-md overflow-hidden border transition-colors',
                        isSelected
                          ? 'border-primary ring-2 ring-primary/40'
                          : 'border-border hover:border-primary/40'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onSelect(v.id)}
                        className="absolute inset-0"
                        aria-label={`Select v${v.version_number}-${v.variation_index + 1}`}
                      >
                        {v.image_storage_path && (
                          <SignedImage
                            bucket="ads"
                            path={v.image_storage_path}
                            alt={`v${v.version_number}-${v.variation_index + 1}`}
                            className="h-full w-full object-cover"
                            cacheKey={v.id}
                          />
                        )}
                      </button>
                      {v.image_storage_path && (
                        <div className="absolute top-0.5 right-0.5 opacity-0 group-hover/thumb:opacity-100 transition-opacity">
                          <DownloadButton
                            bucket="ads"
                            path={v.image_storage_path}
                            filename={`ad-v${v.version_number}${
                              v.variation_index > 0 ? `-${v.variation_index + 1}` : ''
                            }.png`}
                            className="!p-1"
                          />
                        </div>
                      )}
                      {(v.thumbs_up === true || v.thumbs_up === false) && (
                        <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 p-0.5 pointer-events-none">
                          {v.thumbs_up ? (
                            <ThumbsUp className="h-2.5 w-2.5 text-health-green" />
                          ) : (
                            <ThumbsDown className="h-2.5 w-2.5 text-health-red" />
                          )}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

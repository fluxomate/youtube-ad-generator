'use client';

import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { uploadClientAsset } from '@/lib/client-upload';
import { SignedImage } from './signed-image';
import type { ClientReferenceImage } from '@/lib/types';

interface Props {
  clientId: string;
  references: ClientReferenceImage[];
  onChange: (next: ClientReferenceImage[]) => void;
}

export function ReferenceImageGrid({ clientId, references, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingLabels, setPendingLabels] = useState<Record<string, string>>({});

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const created: ClientReferenceImage[] = [];
      for (const file of files) {
        const { path } = await uploadClientAsset({ clientId, kind: 'reference', file });
        const res = await fetch(`/api/clients/${clientId}/references`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storage_path: path, label: null }),
        });
        if (!res.ok) {
          toast.error(`Failed to register ${file.name}`);
          continue;
        }
        const { reference } = await res.json();
        created.push(reference);
      }
      if (created.length > 0) {
        onChange([...created, ...references]);
        toast.success(`${created.length} reference image${created.length === 1 ? '' : 's'} uploaded`);
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function remove(ref: ClientReferenceImage) {
    const res = await fetch(`/api/clients/${clientId}/references/${ref.id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      toast.error('Failed to remove');
      return;
    }
    onChange(references.filter((r) => r.id !== ref.id));
  }

  async function saveLabel(ref: ClientReferenceImage) {
    const next = pendingLabels[ref.id];
    if (next === undefined || next === (ref.label ?? '')) return;
    const label = next.trim() || null;
    const res = await fetch(`/api/clients/${clientId}/references/${ref.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label }),
    });
    if (!res.ok) {
      toast.error('Failed to save label');
      return;
    }
    onChange(references.map((r) => (r.id === ref.id ? { ...r, label } : r)));
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={onFiles}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {references.map((ref) => (
          <div key={ref.id} className="rounded-lg border border-border bg-surface-2 overflow-hidden">
            <div className="relative aspect-square bg-background">
              <SignedImage
                bucket="references"
                path={ref.storage_path}
                alt={ref.label ?? 'Reference'}
                className="absolute inset-0 h-full w-full object-cover"
                cacheKey={ref.storage_path}
              />
              <button
                type="button"
                onClick={() => remove(ref)}
                className="absolute top-1 right-1 rounded-md bg-black/60 hover:bg-black/80 text-white p-1"
                aria-label="Remove"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            <div className="p-2">
              <Input
                size="sm"
                placeholder="Label (optional)"
                defaultValue={ref.label ?? ''}
                onChange={(e) =>
                  setPendingLabels({ ...pendingLabels, [ref.id]: e.target.value })
                }
                onBlur={() => saveLabel(ref)}
              />
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="aspect-square rounded-lg border border-dashed border-border hover:border-primary/50 hover:bg-surface-2 transition-colors flex items-center justify-center text-txt-tertiary disabled:opacity-50"
        >
          {uploading ? (
            <span className="text-xs">Uploading…</span>
          ) : (
            <span className="flex flex-col items-center gap-1">
              <Plus className="h-5 w-5" />
              <span className="text-xs">Add references</span>
            </span>
          )}
        </button>
      </div>

      <p className="text-xs text-txt-tertiary">
        References are sent to the image generator as visual context. Labels help the prompt builder pick the most relevant ones.
      </p>
    </div>
  );
}

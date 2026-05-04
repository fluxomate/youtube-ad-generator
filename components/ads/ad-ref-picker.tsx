'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { uploadAdReference } from '@/lib/ad-ref-upload';

interface PickerItem {
  path: string;
  previewUrl: string;
}

interface Props {
  paths: string[];
  onChange: (paths: string[]) => void;
  max?: number;
  disabled?: boolean;
  compact?: boolean;
}

export function AdRefPicker({ paths, onChange, max = 4, disabled, compact }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<PickerItem[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (paths.length === 0 && items.length > 0) setItems([]);
  }, [paths, items.length]);

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const remaining = max - paths.length;
    if (remaining <= 0) {
      toast.error(`Up to ${max} reference images`);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    const toUpload = files.slice(0, remaining);
    setUploading(true);
    try {
      const newItems: PickerItem[] = [];
      for (const file of toUpload) {
        try {
          const { path } = await uploadAdReference(file);
          newItems.push({ path, previewUrl: URL.createObjectURL(file) });
        } catch (err) {
          toast.error(err instanceof Error ? err.message : `Failed to upload ${file.name}`);
        }
      }
      if (newItems.length > 0) {
        setItems((prev) => [...prev, ...newItems]);
        onChange([...paths, ...newItems.map((i) => i.path)]);
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function remove(path: string) {
    const next = paths.filter((p) => p !== path);
    onChange(next);
    setItems((prev) => {
      const removed = prev.find((i) => i.path === path);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((i) => i.path !== path);
    });
  }

  const tileSize = compact ? 'h-16 w-16' : 'aspect-square';
  const gridCls = compact
    ? 'flex flex-wrap gap-2'
    : 'grid grid-cols-3 sm:grid-cols-4 gap-2';

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={onFiles}
        disabled={disabled}
      />

      <div className={gridCls}>
        {items.map((item) => (
          <div
            key={item.path}
            className={`relative ${tileSize} rounded-md border border-border overflow-hidden bg-surface-2`}
          >
            <img
              src={item.previewUrl}
              alt="reference"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => remove(item.path)}
              disabled={disabled}
              className="absolute top-0.5 right-0.5 rounded bg-black/60 hover:bg-black/80 text-white p-0.5"
              aria-label="Remove"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}

        {paths.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || disabled}
            className={`${tileSize} rounded-md border border-dashed border-border hover:border-primary/50 hover:bg-surface-2 transition-colors flex items-center justify-center text-txt-tertiary disabled:opacity-50`}
          >
            {uploading ? (
              <span className="text-[10px]">Uploading…</span>
            ) : (
              <span className="flex flex-col items-center gap-0.5">
                <Plus className="h-4 w-4" />
                <span className="text-[10px]">Add</span>
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

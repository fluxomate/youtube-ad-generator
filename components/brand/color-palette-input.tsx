'use client';

import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Props {
  value: string[];
  onChange: (next: string[]) => void;
}

const HEX = /^#?[0-9a-fA-F]{6}$/;

export function ColorPaletteInput({ value, onChange }: Props) {
  const [draft, setDraft] = useState('');

  function add() {
    const trimmed = draft.trim();
    if (!HEX.test(trimmed)) return;
    const normalized = (trimmed.startsWith('#') ? trimmed : `#${trimmed}`).toUpperCase();
    if (value.includes(normalized)) {
      setDraft('');
      return;
    }
    onChange([...value, normalized]);
    setDraft('');
  }

  function remove(hex: string) {
    onChange(value.filter((h) => h !== hex));
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {value.map((hex) => (
          <span
            key={hex}
            className="inline-flex items-center gap-1.5 rounded-md bg-surface-2 border border-border px-2 py-1 text-xs"
          >
            <span
              className="h-3.5 w-3.5 rounded-full border border-border"
              style={{ background: hex }}
            />
            <span className="font-mono">{hex}</span>
            <button
              type="button"
              onClick={() => remove(hex)}
              className="text-txt-tertiary hover:text-txt-primary"
              aria-label={`Remove ${hex}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          size="sm"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder="#FF7300 or FF7300"
          className="font-mono"
        />
        <Button type="button" variant="secondary" size="sm" onClick={add} leftIcon={<Plus className="h-3 w-3" />}>
          Add
        </Button>
      </div>
    </div>
  );
}

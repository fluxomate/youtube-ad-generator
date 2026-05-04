'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/ui/form-field';
import { ASPECT_RATIOS, ASPECT_LABELS, type AspectRatio } from '@/lib/utils';
import type { Client } from '@/lib/types';
import { AdRefPicker } from './ad-ref-picker';

interface Props {
  clients: Client[];
  initialClientId?: string;
}

export function NewAdForm({ clients, initialClientId }: Props) {
  const router = useRouter();
  const [clientId, setClientId] = useState(initialClientId ?? clients[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [aspect, setAspect] = useState<AspectRatio>('1:1');
  const [includeLogo, setIncludeLogo] = useState(true);
  const [adRefPaths, setAdRefPaths] = useState<string[]>([]);
  const [variations, setVariations] = useState(1);
  const [creating, setCreating] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (creating || !clientId) return;
    setCreating(true);

    // Kick off generation. The workspace page subscribes to the SSE — but our
    // POST already creates the project and version synchronously, so we just
    // need to consume the SSE here, capture the project id, and redirect.
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          title: title || brief.slice(0, 80),
          brief,
          master_aspect_ratio: aspect,
          include_logo: includeLogo,
          ad_reference_paths: adRefPaths,
          num_variations: variations,
        }),
      });
      if (!res.ok || !res.body) {
        const err = await res.text();
        throw new Error(err || 'Failed to start generation');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let projectId: string | null = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Parse SSE events: split on \n\n
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const chunk = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);

          let event = 'message';
          let data = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event: ')) event = line.slice(7).trim();
            else if (line.startsWith('data: ')) data += line.slice(6);
          }
          if (!data) continue;

          try {
            const payload = JSON.parse(data);
            if (event === 'status') {
              toast.loading(stageLabel(payload.stage), { id: 'gen-status' });
            } else if (event === 'done') {
              projectId = payload.project?.id ?? null;
              toast.success('First version ready', { id: 'gen-status' });
            } else if (event === 'error') {
              toast.error(payload.message || 'Generation failed', { id: 'gen-status' });
              setCreating(false);
              return;
            }
          } catch {
            // ignore malformed
          }
        }
      }

      if (projectId) {
        router.push(`/clients/${clientId}/ads/${projectId}`);
      } else {
        setCreating(false);
        toast.error('No project id returned');
      }
    } catch (err) {
      setCreating(false);
      toast.error(err instanceof Error ? err.message : 'Failed');
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <FormField label="Client" required>
        {({ inputId }) => (
          <Select
            id={inputId}
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            required
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.niche ? ` — ${c.niche}` : ''}
              </option>
            ))}
          </Select>
        )}
      </FormField>

      <FormField label="Title" hint="A short label for this ad (auto-filled from brief if blank)">
        {({ inputId }) => (
          <Input
            id={inputId}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Fall menu launch — latte hero"
          />
        )}
      </FormField>

      <FormField label="Brief" required hint="Plain English. We expand it into a detailed prompt automatically.">
        {({ inputId }) => (
          <Textarea
            id={inputId}
            rows={5}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="Latte art hero shot for fall menu launch, cozy autumn vibe, ceramic cup with steam, warm window light"
            required
          />
        )}
      </FormField>

      <FormField
        label="Reference images (optional)"
        hint="Up to 4. Used as inspiration for layout and composition — the model will not copy them directly."
      >
        <AdRefPicker paths={adRefPaths} onChange={setAdRefPaths} max={4} disabled={creating} />
      </FormField>

      <FormField label="Master format" hint="Iterate on this one. After approval we generate the other 3 sizes from the master.">
        {({ inputId }) => (
          <Select
            id={inputId}
            value={aspect}
            onChange={(e) => setAspect(e.target.value as AspectRatio)}
          >
            {ASPECT_RATIOS.map((r) => (
              <option key={r} value={r}>
                {r} — {ASPECT_LABELS[r]}
              </option>
            ))}
          </Select>
        )}
      </FormField>

      <FormField label="Variations" hint="How many alternative takes of the same idea to generate. Each is a distinct image; pick the strongest one to refine.">
        {() => (
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setVariations(n)}
                className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                  variations === n
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border hover:border-primary/40'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </FormField>

      <label className="flex items-start gap-3 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={includeLogo}
          onChange={(e) => setIncludeLogo(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary/40"
        />
        <span className="text-sm">
          <span className="font-medium">Include logo on this ad</span>
          <span className="block text-xs text-txt-tertiary mt-0.5">
            Sends the client's logo to the generator as an image input. Turn off if the logo should not appear in the ad.
          </span>
        </span>
      </label>

      <div className="flex items-center justify-end pt-2">
        <Button
          type="submit"
          loading={creating}
          leftIcon={<Sparkles className="h-4 w-4" />}
          disabled={!brief || !clientId}
        >
          Generate first version
        </Button>
      </div>
    </form>
  );
}

function stageLabel(stage: string): string {
  switch (stage) {
    case 'enhancing_prompt':
      return 'Enhancing prompt with brand context…';
    case 'preparing_references':
      return 'Preparing reference images…';
    case 'generating_image':
      return 'Generating image (5–30s)…';
    case 'saving':
      return 'Saving…';
    default:
      return 'Working…';
  }
}

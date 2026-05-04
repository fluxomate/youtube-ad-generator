'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Save, Trash2, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { ColorPaletteInput } from './color-palette-input';
import { LogoUpload } from './logo-upload';
import { ReferenceImageGrid } from './reference-image-grid';
import type { Client, ClientReferenceImage } from '@/lib/types';
import Link from 'next/link';

interface Props {
  initialClient: Client;
  initialReferences: ClientReferenceImage[];
}

export function BrandProfileForm({ initialClient, initialReferences }: Props) {
  const router = useRouter();
  const [client, setClient] = useState<Client>(initialClient);
  const [references, setReferences] = useState<ClientReferenceImage[]>(initialReferences);
  const [saving, setSaving] = useState(false);
  const [resettingNotes, setResettingNotes] = useState(false);

  async function save() {
    setSaving(true);
    const res = await fetch(`/api/clients/${client.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: client.name,
        niche: client.niche,
        tagline: client.tagline,
        audience: client.audience,
        tone: client.tone,
        photography_style: client.photography_style,
        brand_colors: client.brand_colors,
        fonts: client.fonts,
        logo_path: client.logo_path,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      toast.error(j.error || 'Save failed');
      return;
    }
    toast.success('Brand profile saved');
    router.refresh();
  }

  async function clearLearnedNotes() {
    if (!confirm('Reset all learned notes for this client? This cannot be undone.')) return;
    setResettingNotes(true);
    const res = await fetch(`/api/clients/${client.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ learned_notes: '' }),
    });
    setResettingNotes(false);
    if (!res.ok) {
      toast.error('Failed to reset memory');
      return;
    }
    setClient({ ...client, learned_notes: '' });
    toast.success('Memory cleared');
  }

  function update<K extends keyof Client>(key: K, value: Client[K]) {
    setClient({ ...client, [key]: value });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <h3 className="text-sm font-semibold">Basics</h3>
        </CardHeader>
        <CardContent className="space-y-5">
          <FormField label="Name" required>
            {({ inputId }) => (
              <Input
                id={inputId}
                value={client.name}
                onChange={(e) => update('name', e.target.value)}
              />
            )}
          </FormField>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <FormField label="Niche">
              {({ inputId }) => (
                <Input
                  id={inputId}
                  value={client.niche ?? ''}
                  onChange={(e) => update('niche', e.target.value || null)}
                />
              )}
            </FormField>
            <FormField label="Tagline">
              {({ inputId }) => (
                <Input
                  id={inputId}
                  value={client.tagline ?? ''}
                  onChange={(e) => update('tagline', e.target.value || null)}
                />
              )}
            </FormField>
          </div>
          <FormField label="Target audience">
            {({ inputId }) => (
              <Textarea
                id={inputId}
                rows={2}
                value={client.audience ?? ''}
                onChange={(e) => update('audience', e.target.value || null)}
              />
            )}
          </FormField>
          <FormField label="Tone / voice">
            {({ inputId }) => (
              <Textarea
                id={inputId}
                rows={2}
                value={client.tone ?? ''}
                onChange={(e) => update('tone', e.target.value || null)}
              />
            )}
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-sm font-semibold">Visual identity</h3>
        </CardHeader>
        <CardContent className="space-y-5">
          <FormField
            label="Logo"
            hint="Sent to the generator as a visual anchor for every ad."
          >
            <LogoUpload
              clientId={client.id}
              logoPath={client.logo_path}
              onChange={(p) => update('logo_path', p)}
            />
          </FormField>

          <FormField label="Brand colors" hint="Hex codes — used in the prompt as palette guidance.">
            <ColorPaletteInput
              value={client.brand_colors}
              onChange={(next) => update('brand_colors', next)}
            />
          </FormField>

          <FormField label="Photography style" hint="e.g. warm, candid, 35mm grain, golden hour">
            {({ inputId }) => (
              <Textarea
                id={inputId}
                rows={2}
                value={client.photography_style ?? ''}
                onChange={(e) => update('photography_style', e.target.value || null)}
              />
            )}
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-sm font-semibold">Reference images</h3>
        </CardHeader>
        <CardContent>
          <ReferenceImageGrid
            clientId={client.id}
            references={references}
            onChange={setReferences}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Learned style notes
            </h3>
            {client.learned_notes.trim().length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={clearLearnedNotes}
                loading={resettingNotes}
                leftIcon={<Trash2 className="h-3 w-3" />}
              >
                Clear
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {client.learned_notes.trim().length === 0 ? (
            <p className="text-xs text-txt-tertiary">
              Auto-populated from your thumbs-up / thumbs-down feedback on generated ads.
            </p>
          ) : (
            <pre className="whitespace-pre-wrap text-xs text-txt-secondary font-mono leading-relaxed bg-surface-2 border border-border rounded-lg p-3 max-h-96 overflow-auto">
              {client.learned_notes}
            </pre>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between sticky bottom-4 bg-surface/95 backdrop-blur border border-border rounded-xl p-3 shadow-lg">
        <Link href={`/clients/${client.id}`}>
          <Button variant="ghost" type="button">Back</Button>
        </Link>
        <Button onClick={save} loading={saving} leftIcon={<Save className="h-4 w-4" />}>
          Save brand profile
        </Button>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Save, X } from 'lucide-react';
import { PageContainer } from '@/components/ui/page-container';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { ColorPaletteInput } from '@/components/brand/color-palette-input';
import type { ClientResearchPayload } from '@/lib/types';

interface Stash {
  name: string;
  payload: ClientResearchPayload;
}

export default function ReviewPage() {
  const router = useRouter();
  const params = useSearchParams();
  const stashKey = params.get('k') ?? '';

  const [loaded, setLoaded] = useState<Stash | null>(null);
  const [missing, setMissing] = useState(false);

  // Editable fields
  const [name, setName] = useState('');
  const [niche, setNiche] = useState('');
  const [tagline, setTagline] = useState('');
  const [audience, setAudience] = useState('');
  const [tone, setTone] = useState('');
  const [photographyStyle, setPhotographyStyle] = useState('');
  const [brandColors, setBrandColors] = useState<string[]>([]);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [logoSigned, setLogoSigned] = useState<string | null>(null);
  const [refs, setRefs] = useState<{ path: string; signedUrl: string }[]>([]);
  const [notes, setNotes] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!stashKey) {
      setMissing(true);
      return;
    }
    const raw = sessionStorage.getItem(stashKey);
    if (!raw) {
      setMissing(true);
      return;
    }
    try {
      const stash: Stash = JSON.parse(raw);
      setLoaded(stash);
      setName(stash.name);
      setNiche(stash.payload.research.niche ?? '');
      setTagline(stash.payload.research.tagline ?? '');
      setAudience(stash.payload.research.audience ?? '');
      setTone(stash.payload.research.tone ?? '');
      setPhotographyStyle(stash.payload.research.photography_style ?? '');
      setBrandColors(stash.payload.research.brand_colors ?? []);
      setLogoPath(stash.payload.logo_path);
      setLogoSigned(stash.payload.signed_urls.logo);
      setRefs(
        stash.payload.reference_paths.map((path, i) => ({
          path,
          signedUrl: stash.payload.signed_urls.references[i] ?? '',
        }))
      );
      setNotes(stash.payload.research.notes);
    } catch {
      setMissing(true);
    }
  }, [stashKey]);

  function removeLogo() {
    setLogoPath(null);
    setLogoSigned(null);
  }

  function removeRef(path: string) {
    setRefs((prev) => prev.filter((r) => r.path !== path));
  }

  async function onCreate() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/clients/from-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          niche: niche || null,
          tagline: tagline || null,
          audience: audience || null,
          tone: tone || null,
          photography_style: photographyStyle || null,
          brand_colors: brandColors,
          logo_path: logoPath,
          reference_paths: refs.map((r) => r.path),
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        const detail = j.issues?.fieldErrors
          ? Object.entries(j.issues.fieldErrors)
              .map(([k, v]) => `${k}: ${(v as string[])[0]}`)
              .join('; ')
          : '';
        throw new Error(j.error || detail || 'Failed to create client');
      }
      const { client } = await res.json();
      sessionStorage.removeItem(stashKey);
      toast.success('Client created');
      router.push(`/clients/${client.id}/brand`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
      setSubmitting(false);
    }
  }

  if (missing) {
    return (
      <PageContainer width="narrow">
        <PageHeader
          breadcrumbs={[{ label: 'Clients', href: '/clients' }, { label: 'New', href: '/clients/new' }, { label: 'Review' }]}
          title="Research not found"
        />
        <Card>
          <CardContent>
            <p className="text-sm text-txt-secondary">
              The research result for this session is missing. It may have expired — start over.
            </p>
            <div className="pt-3">
              <Link href="/clients/new">
                <Button>Back to new client</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  if (!loaded) {
    return (
      <PageContainer width="narrow">
        <p className="text-sm text-txt-tertiary">Loading…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="narrow">
      <PageHeader
        breadcrumbs={[
          { label: 'Clients', href: '/clients' },
          { label: 'New', href: '/clients/new' },
          { label: 'Review' },
        ]}
        title="Review research"
        description="Edit anything that's wrong. Hit Create when you're happy."
      />

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">Basics</h3>
          </CardHeader>
          <CardContent className="space-y-5">
            <FormField label="Name" required>
              {({ inputId }) => (
                <Input id={inputId} value={name} onChange={(e) => setName(e.target.value)} required />
              )}
            </FormField>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <FormField label="Niche">
                {({ inputId }) => (
                  <Input id={inputId} value={niche} onChange={(e) => setNiche(e.target.value)} />
                )}
              </FormField>
              <FormField label="Tagline">
                {({ inputId }) => (
                  <Input id={inputId} value={tagline} onChange={(e) => setTagline(e.target.value)} />
                )}
              </FormField>
            </div>
            <FormField label="Target audience">
              {({ inputId }) => (
                <Textarea
                  id={inputId}
                  rows={2}
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                />
              )}
            </FormField>
            <FormField label="Tone / voice">
              {({ inputId }) => (
                <Textarea
                  id={inputId}
                  rows={2}
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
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
            <FormField label="Logo">
              {() =>
                logoSigned ? (
                  <div className="relative inline-block">
                    <img
                      src={logoSigned}
                      alt="logo"
                      className="h-24 w-24 object-contain rounded-md border border-border bg-surface-2 p-2"
                    />
                    <button
                      type="button"
                      onClick={removeLogo}
                      className="absolute -top-2 -right-2 rounded-full bg-black/70 hover:bg-black text-white p-1"
                      aria-label="Remove logo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-txt-tertiary">
                    No logo found. You can upload one on the next page after creating the client.
                  </p>
                )
              }
            </FormField>
            <FormField label="Brand colors">
              <ColorPaletteInput value={brandColors} onChange={setBrandColors} />
            </FormField>
            <FormField label="Photography style">
              {({ inputId }) => (
                <Textarea
                  id={inputId}
                  rows={2}
                  value={photographyStyle}
                  onChange={(e) => setPhotographyStyle(e.target.value)}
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
            {refs.length === 0 ? (
              <p className="text-xs text-txt-tertiary">
                No reference images were extracted. You can upload them on the next page.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {refs.map((r) => (
                  <div
                    key={r.path}
                    className="relative aspect-square rounded-md overflow-hidden border border-border bg-surface-2"
                  >
                    <img
                      src={r.signedUrl}
                      alt="reference"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeRef(r.path)}
                      className="absolute top-1 right-1 rounded-md bg-black/60 hover:bg-black/80 text-white p-1"
                      aria-label="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {notes && (
          <Card>
            <CardHeader>
              <h3 className="text-sm font-semibold">Researcher notes</h3>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-txt-secondary whitespace-pre-wrap">{notes}</p>
            </CardContent>
          </Card>
        )}

        <div className="flex items-center justify-between sticky bottom-4 bg-surface/95 backdrop-blur border border-border rounded-xl p-3 shadow-lg">
          <Link href="/clients/new">
            <Button variant="ghost" type="button">Back</Button>
          </Link>
          <Button onClick={onCreate} loading={submitting} leftIcon={<Save className="h-4 w-4" />}>
            Create client
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}

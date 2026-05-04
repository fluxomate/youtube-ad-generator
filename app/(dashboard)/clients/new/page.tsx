'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Sparkles } from 'lucide-react';
import { PageContainer } from '@/components/ui/page-container';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import type { ClientResearchPayload } from '@/lib/types';

type Tab = 'manual' | 'research';

export default function NewClientPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('manual');

  // Manual form state
  const [name, setName] = useState('');
  const [niche, setNiche] = useState('');
  const [tagline, setTagline] = useState('');
  const [audience, setAudience] = useState('');
  const [tone, setTone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Research form state
  const [researchName, setResearchName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [researching, setResearching] = useState(false);

  async function onSubmitManual(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, niche, tagline, audience, tone }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      toast.error(j.error || 'Failed to create client');
      setSubmitting(false);
      return;
    }
    const { client } = await res.json();
    toast.success('Client created');
    router.push(`/clients/${client.id}/brand`);
  }

  async function onSubmitResearch(e: React.FormEvent) {
    e.preventDefault();
    if (researching) return;
    if (!researchName.trim() || !websiteUrl.trim()) return;
    setResearching(true);
    toast.loading('Researching brand… (~30–60s)', { id: 'research' });

    try {
      const res = await fetch('/api/clients/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: researchName, website_url: websiteUrl }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `Research failed (${res.status})`);
      }
      const payload = (await res.json()) as ClientResearchPayload;

      const stashKey = `client-research:${Date.now().toString(36)}`;
      sessionStorage.setItem(
        stashKey,
        JSON.stringify({ name: researchName, payload })
      );
      toast.success('Research done — review the result', { id: 'research' });
      router.push(`/clients/new/review?k=${encodeURIComponent(stashKey)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Research failed', {
        id: 'research',
      });
      setResearching(false);
    }
  }

  return (
    <PageContainer width="narrow">
      <PageHeader
        breadcrumbs={[{ label: 'Clients', href: '/clients' }, { label: 'New' }]}
        title="New client"
        description="Add manually, or have AI research an existing brand from their website."
      />

      <div className="flex gap-1 mb-4 rounded-lg bg-surface-2 p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('manual')}
          className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
            tab === 'manual'
              ? 'bg-surface text-txt-primary shadow-sm'
              : 'text-txt-secondary hover:text-txt-primary'
          }`}
        >
          Manual
        </button>
        <button
          type="button"
          onClick={() => setTab('research')}
          className={`px-3 py-1.5 rounded-md text-sm transition-colors flex items-center gap-1.5 ${
            tab === 'research'
              ? 'bg-surface text-txt-primary shadow-sm'
              : 'text-txt-secondary hover:text-txt-primary'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Research with AI
        </button>
      </div>

      {tab === 'manual' ? (
        <Card>
          <CardContent>
            <form onSubmit={onSubmitManual} className="space-y-5">
              <FormField label="Name" required>
                {({ inputId }) => (
                  <Input
                    id={inputId}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Acme Coffee"
                    required
                  />
                )}
              </FormField>

              <FormField label="Niche" hint="e.g. specialty coffee, fintech SaaS, fitness coaching">
                {({ inputId }) => (
                  <Input
                    id={inputId}
                    value={niche}
                    onChange={(e) => setNiche(e.target.value)}
                    placeholder="Specialty coffee"
                  />
                )}
              </FormField>

              <FormField label="Tagline">
                {({ inputId }) => (
                  <Input
                    id={inputId}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Slow-roasted, fast-served."
                  />
                )}
              </FormField>

              <FormField label="Target audience">
                {({ inputId }) => (
                  <Textarea
                    id={inputId}
                    rows={2}
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder="Urban professionals 25–40 who care about ethical sourcing"
                  />
                )}
              </FormField>

              <FormField label="Tone / voice" hint="Adjectives or short phrases that describe the brand vibe">
                {({ inputId }) => (
                  <Textarea
                    id={inputId}
                    rows={2}
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    placeholder="Warm, artisanal, unpretentious"
                  />
                )}
              </FormField>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Link href="/clients">
                  <Button variant="ghost" type="button">Cancel</Button>
                </Link>
                <Button type="submit" loading={submitting}>Create</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent>
            <form onSubmit={onSubmitResearch} className="space-y-5">
              <p className="text-sm text-txt-secondary">
                Enter the brand name and their website. Claude will read their site, extract brand identity,
                pull the logo and a few hero images, then drop you on a review screen.
              </p>

              <FormField label="Brand name" required>
                {({ inputId }) => (
                  <Input
                    id={inputId}
                    value={researchName}
                    onChange={(e) => setResearchName(e.target.value)}
                    placeholder="Acme Coffee"
                    required
                  />
                )}
              </FormField>

              <FormField label="Website URL" required hint="The brand's homepage. Must include https://">
                {({ inputId }) => (
                  <Input
                    id={inputId}
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://acmecoffee.com"
                    required
                  />
                )}
              </FormField>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Link href="/clients">
                  <Button variant="ghost" type="button">Cancel</Button>
                </Link>
                <Button
                  type="submit"
                  loading={researching}
                  leftIcon={<Sparkles className="h-4 w-4" />}
                  disabled={!researchName || !websiteUrl}
                >
                  Research brand
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}

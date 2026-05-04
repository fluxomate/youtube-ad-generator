import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Sparkles, Settings2, Image as ImageIcon } from 'lucide-react';
import { getClient, getClientReferences } from '@/lib/db/clients';
import { listProjectsForClient } from '@/lib/db/projects';
import { PageContainer } from '@/components/ui/page-container';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ClientDetailPage({
  params,
}: {
  params: { clientId: string };
}) {
  const [client, references, projects] = await Promise.all([
    getClient(params.clientId),
    getClientReferences(params.clientId),
    listProjectsForClient(params.clientId),
  ]);
  if (!client) notFound();

  return (
    <PageContainer>
      <PageHeader
        breadcrumbs={[{ label: 'Clients', href: '/clients' }, { label: client.name }]}
        title={client.name}
        description={client.tagline ?? client.niche ?? undefined}
        actions={
          <>
            <Link href={`/clients/${client.id}/brand`}>
              <Button variant="secondary" leftIcon={<Settings2 className="h-4 w-4" />}>
                Edit brand
              </Button>
            </Link>
            <Link href={`/ads/new?client=${client.id}`}>
              <Button leftIcon={<Sparkles className="h-4 w-4" />}>New ad</Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <h3 className="text-sm font-semibold">Brand snapshot</h3>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row label="Niche" value={client.niche} />
            <Row label="Audience" value={client.audience} />
            <Row label="Tone" value={client.tone} />
            <Row label="Photography" value={client.photography_style} />
            {client.brand_colors.length > 0 && (
              <div>
                <p className="text-xs text-txt-tertiary mb-1.5">Colors</p>
                <div className="flex flex-wrap gap-1.5">
                  {client.brand_colors.map((hex) => (
                    <span
                      key={hex}
                      className="inline-flex items-center gap-1.5 rounded-md bg-surface-2 border border-border px-2 py-0.5 text-[11px] font-mono"
                    >
                      <span className="h-3 w-3 rounded-full border border-border" style={{ background: hex }} />
                      {hex}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <Row label="References" value={`${references.length} image${references.length === 1 ? '' : 's'}`} />
            <Row
              label="Memory"
              value={
                client.learned_notes.trim().length === 0
                  ? 'No learned notes yet'
                  : `${client.learned_notes.split('\n').filter(Boolean).length} note${
                      client.learned_notes.split('\n').filter(Boolean).length === 1 ? '' : 's'
                    }`
              }
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Ad projects</h3>
              <Badge>{projects.length}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {projects.length === 0 ? (
              <EmptyState
                icon={ImageIcon}
                title="No ads yet"
                description="Generate the first ad to start building this client's memory."
                action={
                  <Link href={`/ads/new?client=${client.id}`}>
                    <Button leftIcon={<Sparkles className="h-4 w-4" />}>New ad</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-border -my-2">
                {projects.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/clients/${client.id}/ads/${p.id}`}
                      className="flex items-center justify-between py-3 group"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                          {p.title}
                        </p>
                        <p className="text-xs text-txt-tertiary truncate mt-0.5">
                          {p.brief}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        <Badge variant={p.status === 'approved' ? 'success' : 'default'}>
                          {p.status}
                        </Badge>
                        <span className="text-xs text-txt-tertiary">
                          {formatDate(p.created_at)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs text-txt-tertiary">{label}</p>
      <p className="text-sm text-txt-primary mt-0.5 whitespace-pre-wrap">{value}</p>
    </div>
  );
}

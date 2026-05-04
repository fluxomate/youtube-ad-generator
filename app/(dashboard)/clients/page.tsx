import Link from 'next/link';
import { Plus, Users } from 'lucide-react';
import { listClients } from '@/lib/db/clients';
import { PageContainer } from '@/components/ui/page-container';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ClientsPage() {
  const clients = await listClients();

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Clients"
        title="Your clients"
        description="Each client has its own brand profile, memory, and ad history."
        actions={
          <Link href="/clients/new">
            <Button leftIcon={<Plus className="h-4 w-4" />}>New client</Button>
          </Link>
        }
      />

      {clients.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={Users}
              title="No clients yet"
              description="Add your first client to start generating ads."
              action={
                <Link href="/clients/new">
                  <Button leftIcon={<Plus className="h-4 w-4" />}>Add client</Button>
                </Link>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map((c) => (
            <Link
              key={c.id}
              href={`/clients/${c.id}`}
              className="group block"
            >
              <Card className="h-full hover:border-primary/40 transition-colors">
                <CardContent>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-heading-md truncate group-hover:text-primary transition-colors">
                        {c.name}
                      </h3>
                      {c.niche && (
                        <p className="text-xs text-txt-secondary mt-1 truncate">
                          {c.niche}
                        </p>
                      )}
                    </div>
                    {c.brand_colors.length > 0 && (
                      <div className="flex -space-x-1 shrink-0">
                        {c.brand_colors.slice(0, 4).map((hex) => (
                          <span
                            key={hex}
                            className="h-4 w-4 rounded-full border border-border"
                            style={{ background: hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-txt-tertiary mt-4">
                    Created {formatDate(c.created_at)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  );
}

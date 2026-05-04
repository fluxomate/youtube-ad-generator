import { listClients } from '@/lib/db/clients';
import { PageContainer } from '@/components/ui/page-container';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Sparkles, Users } from 'lucide-react';
import Link from 'next/link';
import { NewAdForm } from '@/components/ads/new-ad-form';

export const dynamic = 'force-dynamic';

export default async function NewAdPage({
  searchParams,
}: {
  searchParams: { client?: string };
}) {
  const clients = await listClients();

  if (clients.length === 0) {
    return (
      <PageContainer width="narrow">
        <PageHeader title="New ad" />
        <Card>
          <CardContent>
            <EmptyState
              icon={Users}
              title="No clients yet"
              description="Create a client first — every ad belongs to one."
              action={
                <Link href="/clients/new">
                  <Button leftIcon={<Sparkles className="h-4 w-4" />}>
                    Create your first client
                  </Button>
                </Link>
              }
            />
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="narrow">
      <PageHeader
        eyebrow="New ad"
        title="What are we making?"
        description="Pick a client, write a brief, choose a master format. We iterate from there."
      />
      <Card>
        <CardContent>
          <NewAdForm clients={clients} initialClientId={searchParams.client} />
        </CardContent>
      </Card>
    </PageContainer>
  );
}

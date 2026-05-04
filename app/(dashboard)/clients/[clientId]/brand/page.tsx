import { notFound } from 'next/navigation';
import { getClient, getClientReferences } from '@/lib/db/clients';
import { PageContainer } from '@/components/ui/page-container';
import { PageHeader } from '@/components/ui/page-header';
import { BrandProfileForm } from '@/components/brand/brand-profile-form';

export const dynamic = 'force-dynamic';

export default async function BrandPage({
  params,
}: {
  params: { clientId: string };
}) {
  const [client, references] = await Promise.all([
    getClient(params.clientId),
    getClientReferences(params.clientId),
  ]);
  if (!client) notFound();

  return (
    <PageContainer width="narrow">
      <PageHeader
        breadcrumbs={[
          { label: 'Clients', href: '/clients' },
          { label: client.name, href: `/clients/${client.id}` },
          { label: 'Brand profile' },
        ]}
        title="Brand profile"
        description="Everything in here gets fed into the prompt for every new ad."
      />
      <BrandProfileForm initialClient={client} initialReferences={references} />
    </PageContainer>
  );
}

import { notFound } from 'next/navigation';
import { getClient } from '@/lib/db/clients';
import { getProjectFull } from '@/lib/db/projects';
import { PageContainer } from '@/components/ui/page-container';
import { PageHeader } from '@/components/ui/page-header';
import { AdWorkspace } from '@/components/ads/workspace';

export const dynamic = 'force-dynamic';

export default async function AdProjectPage({
  params,
}: {
  params: { clientId: string; projectId: string };
}) {
  const [client, full] = await Promise.all([
    getClient(params.clientId),
    getProjectFull(params.projectId),
  ]);
  if (!client || !full) notFound();

  return (
    <PageContainer width="full">
      <PageHeader
        breadcrumbs={[
          { label: 'Clients', href: '/clients' },
          { label: client.name, href: `/clients/${client.id}` },
          { label: full.project.title },
        ]}
        title={full.project.title}
        description={full.project.brief}
      />
      <AdWorkspace
        client={client}
        initialProject={full.project}
        initialVersions={full.versions}
        initialRenders={full.renders}
      />
    </PageContainer>
  );
}

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/supabase/server';
import { Sidebar } from '@/components/layout/sidebar';
import { RouteProgress } from '@/components/ui/route-progress';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCachedUser();
  if (!user) redirect('/login');

  const userName = user.email || 'You';

  return (
    <>
      <Suspense fallback={null}>
        <RouteProgress />
      </Suspense>
      <div className="flex min-h-screen">
        <div className="hidden md:block fixed inset-y-0 left-0 z-30">
          <Sidebar userName={userName} />
        </div>
        <main className="flex-1 md:ml-60 bg-background min-h-screen">
          <div className="p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </>
  );
}

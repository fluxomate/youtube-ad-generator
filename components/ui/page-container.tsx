import { cn } from '@/lib/utils';

interface PageContainerProps {
  children: React.ReactNode;
  width?: 'default' | 'wide' | 'narrow' | 'full';
  className?: string;
}

export function PageContainer({ children, width = 'default', className }: PageContainerProps) {
  const maxWidth =
    width === 'narrow'
      ? 'max-w-3xl'
      : width === 'wide'
      ? 'max-w-screen-2xl'
      : width === 'full'
      ? 'max-w-none'
      : 'max-w-6xl';

  return (
    <div className={cn(maxWidth, 'mx-auto py-2 space-y-8', className)}>
      {children}
    </div>
  );
}

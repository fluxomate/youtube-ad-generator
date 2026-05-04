import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-12 text-txt-secondary',
        className
      )}
    >
      {Icon && (
        <div className="mb-3 inline-flex items-center justify-center h-10 w-10 rounded-lg bg-surface-2">
          <Icon className="h-5 w-5 text-txt-tertiary" />
        </div>
      )}
      <p className="text-sm font-medium text-txt-primary">{title}</p>
      {description && <p className="text-xs text-txt-secondary mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

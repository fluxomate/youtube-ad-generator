import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-surface-2 text-txt-secondary border-border',
  success: 'bg-[rgba(52,211,153,0.12)] text-health-green border-[rgba(52,211,153,0.30)]',
  warning: 'bg-[rgba(251,191,36,0.12)] text-health-amber border-[rgba(251,191,36,0.30)]',
  danger: 'bg-[rgba(248,113,113,0.12)] text-health-red border-[rgba(248,113,113,0.30)]',
  info: 'bg-[rgba(96,165,250,0.12)] text-[#60A5FA] border-[rgba(96,165,250,0.30)]',
};

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border tracking-wide',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

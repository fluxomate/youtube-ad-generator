import { forwardRef, InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  invalid?: boolean;
  size?: 'sm' | 'md';
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, size = 'md', ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'bg-surface-2 border border-border text-txt-primary rounded-lg text-sm placeholder:text-txt-tertiary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary disabled:opacity-50 disabled:cursor-not-allowed w-full',
          size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm',
          invalid && 'border-health-red focus:border-health-red focus:ring-health-red/40',
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

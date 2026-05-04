import { forwardRef, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, invalid, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          'bg-surface-2 border border-border text-txt-primary rounded-lg px-3 py-2 text-sm placeholder:text-txt-tertiary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary disabled:opacity-50 disabled:cursor-not-allowed w-full',
          invalid && 'border-health-red focus:border-health-red focus:ring-health-red/40',
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

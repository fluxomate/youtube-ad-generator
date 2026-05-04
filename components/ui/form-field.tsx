import { ReactNode, useId } from 'react';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  label?: ReactNode;
  description?: ReactNode;
  error?: string | null;
  required?: boolean;
  hint?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode | ((ids: { inputId: string; descriptionId?: string; errorId?: string }) => ReactNode);
}

export function FormField({
  label,
  description,
  error,
  required,
  hint,
  htmlFor,
  className,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const inputId = htmlFor ?? `field-${generatedId}`;
  const descriptionId = description ? `${inputId}-desc` : undefined;
  const errorId = error ? `${inputId}-err` : undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-txt-secondary">
          {label}
          {required && <span className="text-health-red ml-0.5">*</span>}
        </label>
      )}
      {description && (
        <p id={descriptionId} className="text-xs text-txt-tertiary">
          {description}
        </p>
      )}
      {typeof children === 'function'
        ? children({ inputId, descriptionId, errorId })
        : children}
      {error ? (
        <p id={errorId} className="text-xs text-health-red" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-txt-tertiary">{hint}</p>
      ) : null}
    </div>
  );
}

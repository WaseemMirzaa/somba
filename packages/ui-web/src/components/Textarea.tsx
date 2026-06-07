import { forwardRef, type TextareaHTMLAttributes } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, id, className = '', ...rest },
  ref,
) {
  const areaId = id ?? rest.name;
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={areaId} className="mb-1 block text-sm font-medium text-ink-2">
          {label}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={areaId}
        className={`focus-ring min-h-24 w-full rounded-md border bg-surface px-3 py-2 text-base text-ink placeholder:text-muted ${error ? 'border-danger' : 'border-line'}`}
        {...rest}
      />
      {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
    </div>
  );
});

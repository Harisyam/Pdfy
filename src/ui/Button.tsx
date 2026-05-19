import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'icon';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { className, variant = 'secondary', size = 'md', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent-500 disabled:opacity-50 disabled:pointer-events-none',
        variant === 'primary' && 'bg-accent-500 text-white hover:bg-accent-600',
        variant === 'secondary' && 'bg-ink-700 text-ink-100 hover:bg-ink-600 border border-ink-600',
        variant === 'ghost' && 'text-ink-200 hover:bg-ink-700',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
        size === 'sm' && 'h-7 px-2 text-[12px]',
        size === 'md' && 'h-8 px-3 text-[13px]',
        size === 'icon' && 'h-8 w-8',
        className
      )}
      {...props}
    />
  );
});

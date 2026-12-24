import type { HTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl bg-white dark:bg-[#121726] border border-slate-200/80 dark:border-slate-800/90',
        className
      )}
      {...props}
    />
  );
}

'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export function ScrollArea({
  className,
  children,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="scroll-area"
      className={cn('relative overflow-hidden', className)}
      {...props}
    >
      <div
        data-slot="scroll-area-viewport"
        className="h-full w-full overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:var(--color-rule-2)_transparent]"
      >
        {children}
      </div>
    </div>
  );
}

import * as RT from '@radix-ui/react-tooltip';
import { type ReactNode } from 'react';

export function TooltipProvider({ children }: { children: ReactNode }) {
  return <RT.Provider delayDuration={250}>{children}</RT.Provider>;
}

export function Tooltip({ label, children, side = 'bottom' }: { label: ReactNode; children: ReactNode; side?: 'top' | 'right' | 'bottom' | 'left' }) {
  return (
    <RT.Root>
      <RT.Trigger asChild>{children}</RT.Trigger>
      <RT.Portal>
        <RT.Content side={side} sideOffset={6} className="z-50 rounded bg-ink-900 border border-ink-700 px-2 py-1 text-[11px] text-ink-100 shadow-lg animate-fade-in">
          {label}
          <RT.Arrow className="fill-ink-900" />
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}

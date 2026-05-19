import * as RD from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { type ReactNode } from 'react';

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const widthCls = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }[size];
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-40 bg-black/60 animate-fade-in" />
        <RD.Content className={`fixed inset-0 z-50 grid place-items-center p-4 ${widthCls} mx-auto top-1/2 -translate-y-1/2 h-fit`}>
          <div className="w-full bg-ink-900 border border-ink-700 rounded-lg shadow-2xl animate-slide-up">
            <div className="flex items-start justify-between p-4 border-b border-ink-700">
              <div>
                <RD.Title className="text-base font-semibold text-ink-50">{title}</RD.Title>
                {description && <RD.Description className="text-sm text-ink-300 mt-1">{description}</RD.Description>}
              </div>
              <RD.Close className="p-1 hover:bg-ink-700 rounded">
                <X size={16} />
              </RD.Close>
            </div>
            <div className="p-4 max-h-[70vh] overflow-y-auto">{children}</div>
            {footer && <div className="p-3 border-t border-ink-700 flex justify-end gap-2">{footer}</div>}
          </div>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}

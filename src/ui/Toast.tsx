import { useStore } from '@/stores';
import { CheckCircle2, AlertCircle, Info, XCircle, X } from 'lucide-react';
import { cn } from '@/lib/cn';

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warn: AlertCircle,
  error: XCircle,
};

export function ToastStack() {
  const toasts = useStore((s) => s.ui.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            className={cn(
              'flex items-start gap-2 rounded-md px-3 py-2 text-sm shadow-lg animate-slide-up border max-w-sm',
              t.kind === 'info' && 'bg-ink-800 border-ink-600 text-ink-100',
              t.kind === 'success' && 'bg-emerald-900 border-emerald-700 text-emerald-50',
              t.kind === 'warn' && 'bg-amber-900 border-amber-700 text-amber-50',
              t.kind === 'error' && 'bg-red-900 border-red-700 text-red-50'
            )}
          >
            <Icon size={16} className="mt-0.5 shrink-0" />
            <span className="flex-1">{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="opacity-60 hover:opacity-100">
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

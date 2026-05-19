import { Files, BookOpen, Paperclip, Layers } from 'lucide-react';
import { useStore } from '@/stores';
import { PageThumbnailList } from '@/pillars/1-viewing/components/PageThumbnailList';
import { OutlinePanel } from '@/pillars/1-viewing/components/OutlinePanel';
import { AttachmentsPanel } from '@/pillars/1-viewing/components/AttachmentsPanel';
import { LayersPanel } from '@/pillars/1-viewing/components/LayersPanel';
import { cn } from '@/lib/cn';

const TABS: Array<{ id: string; icon: React.ComponentType<any>; label: string; render: () => JSX.Element }> = [
  { id: 'thumbnails', icon: Files, label: 'Pages', render: () => <PageThumbnailList /> },
  { id: 'outline', icon: BookOpen, label: 'Bookmarks', render: () => <OutlinePanel /> },
  { id: 'attachments', icon: Paperclip, label: 'Attachments', render: () => <AttachmentsPanel /> },
  { id: 'layers', icon: Layers, label: 'Layers', render: () => <LayersPanel /> },
];

export function LeftPanel() {
  const open = useStore((s) => s.ui.panels.left);
  const toggle = useStore((s) => s.togglePanel);
  const cur = TABS.find((t) => t.id === open);

  return (
    <aside className="border-r border-ink-700 bg-ink-900 flex" data-testid="left-panel">
      <nav className="flex flex-col items-center py-2 gap-1 w-10 border-r border-ink-700">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={cn('w-8 h-8 grid place-items-center rounded', open === t.id ? 'bg-accent-500/20 text-accent-300' : 'text-ink-300 hover:bg-ink-700')}
              onClick={() => toggle('left', t.id)}
              title={t.label}
              aria-label={t.label}
            >
              <Icon size={14} />
            </button>
          );
        })}
      </nav>
      {cur && (
        <div className="w-64 flex flex-col">
          <div className="px-3 py-2 text-[11px] uppercase tracking-wider text-ink-400 border-b border-ink-700">{cur.label}</div>
          <div className="flex-1 min-h-0">{cur.render()}</div>
        </div>
      )}
    </aside>
  );
}

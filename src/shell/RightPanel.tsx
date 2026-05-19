import { MessageSquare, FileSignature, ScanLine, Type, Stamp, Sliders, FileSearch, Files, Wand2, List } from 'lucide-react';
import { useStore } from '@/stores';
import { ResizablePanel } from '@/ui/ResizablePanel';
import { CommentPanel } from '@/pillars/3-annotation/review/CommentPanel';
import { AnnotationListPanel } from '@/pillars/3-annotation/review/AnnotationListPanel';
import { PropertiesPanel } from '@/pillars/3-annotation/review/PropertiesPanel';
import { SignaturePanel } from '@/pillars/6-security/signatures/SignaturePanel';
import { RedactionPanel } from '@/pillars/6-security/redaction/RedactionPanel';
import { FormsPanel } from '@/pillars/4-forms/builder/FormsPanel';
import { StampsPanel } from '@/pillars/3-annotation/stamps/StampsPanel';
import { OcrPanel } from '@/pillars/7-ocr-a11y/pipeline/OcrPanel';
import { PagesPanel } from '@/pillars/5-pages/components/PagesPanel';
import { ProductionPanel } from '@/pillars/8-production/ProductionPanel';
import { cn } from '@/lib/cn';

const TABS = [
  { id: 'properties', icon: Sliders, label: 'Properties', render: () => <PropertiesPanel /> },
  { id: 'comments', icon: MessageSquare, label: 'Comments', render: () => <CommentPanel /> },
  { id: 'annotations', icon: List, label: 'Annotation list', render: () => <AnnotationListPanel /> },
  { id: 'pages', icon: Files, label: 'Pages', render: () => <PagesPanel /> },
  { id: 'forms', icon: Type, label: 'Forms', render: () => <FormsPanel /> },
  { id: 'stamps', icon: Stamp, label: 'Stamps', render: () => <StampsPanel /> },
  { id: 'signatures', icon: FileSignature, label: 'Sign', render: () => <SignaturePanel /> },
  { id: 'redact', icon: ScanLine, label: 'Redact', render: () => <RedactionPanel /> },
  { id: 'ocr', icon: FileSearch, label: 'OCR & A11y', render: () => <OcrPanel /> },
  { id: 'production', icon: Wand2, label: 'Production', render: () => <ProductionPanel /> },
];

export function RightPanel() {
  const open = useStore((s) => s.ui.panels.right);
  const toggle = useStore((s) => s.togglePanel);
  const cur = TABS.find((t) => t.id === open);

  return (
    <aside className="border-l border-ink-700 bg-ink-900 flex flex-row-reverse" data-testid="right-panel">
      <nav className="flex flex-col items-center py-2 gap-1 w-10 border-l border-ink-700">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={cn('w-8 h-8 grid place-items-center rounded', open === t.id ? 'bg-accent-500/20 text-accent-300' : 'text-ink-300 hover:bg-ink-700')}
              onClick={() => toggle('right', t.id)}
              title={t.label}
              aria-label={t.label}
            >
              <Icon size={14} />
            </button>
          );
        })}
      </nav>
      {cur && (
        <ResizablePanel side="right" storageKey="right" defaultWidth={300} minWidth={240} maxWidth={560}>
          <div className="px-3 py-2 text-[11px] uppercase tracking-wider text-ink-400 border-b border-ink-700 flex items-center justify-between">
            <span>{cur.label}</span>
            <span className="text-ink-600 text-[10px]">resize ⇔</span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">{cur.render()}</div>
        </ResizablePanel>
      )}
    </aside>
  );
}

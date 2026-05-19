import { useStore } from '@/stores';

export function StatusBar() {
  const doc = useStore((s) => s.doc);
  const cur = useStore((s) => s.viewport.currentPage);
  const zoom = useStore((s) => s.viewport.zoom);
  const mode = useStore((s) => s.viewport.mode);
  const tool = useStore((s) => s.tool.active);
  const annotCount = useStore((s) => {
    if (!s.doc) return 0;
    const map = s.annotations.byDoc[s.doc.id] ?? {};
    return Object.values(map).reduce((acc, m) => acc + Object.keys(m).length, 0);
  });
  const fieldCount = useStore((s) => Object.keys(s.forms.fields).length);

  return (
    <footer className="h-7 shrink-0 border-t border-ink-700 bg-ink-900 px-3 flex items-center text-[11px] text-ink-300 gap-4" data-testid="statusbar">
      <span>Page {cur + 1} of {doc?.pageOrder.length ?? 0}</span>
      <span>Zoom {Math.round(zoom * 100)}%</span>
      <span>Mode {mode}</span>
      <span>Tool {tool}</span>
      <span>Annotations {annotCount}</span>
      <span>Fields {fieldCount}</span>
      <span className="ml-auto">{doc?.summary.pdfVersion ? `PDF ${doc.summary.pdfVersion}` : ''}</span>
    </footer>
  );
}

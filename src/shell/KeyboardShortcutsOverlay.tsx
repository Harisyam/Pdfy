interface Shortcut {
  keys: string;
  action: string;
  group: string;
}

const SHORTCUTS: Shortcut[] = [
  { group: 'File', keys: '⌘ O', action: 'Open file' },
  { group: 'File', keys: '⌘ S', action: 'Save / download' },
  { group: 'Edit', keys: '⌘ Z', action: 'Undo' },
  { group: 'Edit', keys: '⇧ ⌘ Z', action: 'Redo' },
  { group: 'Edit', keys: '⌘ F', action: 'Find in document' },
  { group: 'View', keys: '⌘ +', action: 'Zoom in' },
  { group: 'View', keys: '⌘ −', action: 'Zoom out' },
  { group: 'View', keys: '⌘ 0', action: 'Fit page' },
  { group: 'View', keys: '⌘ 1', action: 'Actual size (100%)' },
  { group: 'View', keys: '⌘ 9', action: 'Fit width' },
  { group: 'View', keys: '⇧ ⌘ F', action: 'Zen mode (toggle panels)' },
  { group: 'Navigation', keys: '↑ / ↓', action: 'Scroll' },
  { group: 'Navigation', keys: 'PgUp / PgDn', action: 'Previous / Next page' },
  { group: 'Navigation', keys: 'Home / End', action: 'First / Last page' },
  { group: 'Tools', keys: 'V', action: 'Select' },
  { group: 'Tools', keys: 'H', action: 'Hand / Pan' },
  { group: 'Tools', keys: 'R', action: 'Rectangle' },
  { group: 'Tools', keys: 'E', action: 'Ellipse' },
  { group: 'Tools', keys: 'L', action: 'Line' },
  { group: 'Tools', keys: 'I', action: 'Ink' },
  { group: 'Tools', keys: 'N', action: 'Sticky note' },
  { group: 'Tools', keys: 'G', action: 'Highlight' },
  { group: 'Tools', keys: 'T', action: 'Text box' },
  { group: 'Tools', keys: 'S', action: 'Stamp' },
  { group: 'Command', keys: '⌘ K', action: 'Command palette' },
  { group: 'Command', keys: '?', action: 'This cheat sheet' },
];

export function KeyboardShortcutsOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const grouped = SHORTCUTS.reduce<Record<string, Shortcut[]>>((acc, s) => {
    (acc[s.group] ??= []).push(s);
    return acc;
  }, {});
  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/60 animate-fade-in" onClick={onClose} />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[61] w-[720px] max-w-[92vw] max-h-[80vh] overflow-y-auto bg-ink-900 border border-ink-700 rounded-xl shadow-2xl animate-slide-up">
        <div className="px-5 py-4 border-b border-ink-700 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink-50">Keyboard shortcuts</h2>
            <p className="text-[12px] text-ink-400">Press ? anywhere to open this. ⌘K opens the command palette.</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-100 text-[11px] font-mono">ESC</button>
        </div>
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 p-5">
          {Object.entries(grouped).map(([group, items]) => (
            <div key={group}>
              <div className="text-[10px] uppercase tracking-wider text-ink-400 mb-2">{group}</div>
              <ul className="space-y-1.5">
                {items.map((s, i) => (
                  <li key={i} className="flex items-center justify-between text-[12px]">
                    <span className="text-ink-200">{s.action}</span>
                    <span className="font-mono text-[11px] text-ink-300 bg-ink-800 border border-ink-700 px-1.5 py-0.5 rounded">{s.keys}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

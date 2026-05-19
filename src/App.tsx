import { useEffect, useState } from 'react';
import { TopBar } from '@/shell/TopBar';
import { ToolRail } from '@/shell/ToolRail';
import { LeftPanel } from '@/shell/LeftPanel';
import { RightPanel } from '@/shell/RightPanel';
import { StatusBar } from '@/shell/StatusBar';
import { EditorRoute } from '@/routes/EditorRoute';
import { TooltipProvider } from '@/ui/Tooltip';
import { ToastStack } from '@/ui/Toast';
import { useStore } from '@/stores';
import { useKeyboardShortcuts } from '@/shell/useKeyboardShortcuts';
import { FindBar } from '@/pillars/1-viewing/components/FindBar';
import { CommandPalette } from '@/shell/CommandPalette';
import { KeyboardShortcutsOverlay } from '@/shell/KeyboardShortcutsOverlay';
import { AnnotationContextMenu } from '@/pillars/3-annotation/overlay/AnnotationContextMenu';
import { SelectionToolbar } from '@/pillars/3-annotation/overlay/SelectionToolbar';

export function App() {
  const theme = useStore((s) => s.ui.theme);
  const [findOpen, setFindOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const onKey = (e: KeyboardEvent) => {
      const meta = e.ctrlKey || e.metaKey;
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;
      if (meta && (e.key === 'f' || e.key === 'F') && !e.shiftKey) {
        e.preventDefault();
        setFindOpen(true);
      } else if (meta && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === '?' && !isInput && !meta) {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [theme]);
  useKeyboardShortcuts();

  return (
    <TooltipProvider>
      <AppShell findOpen={findOpen} setFindOpen={setFindOpen} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onFind={() => setFindOpen(true)} />
      <KeyboardShortcutsOverlay open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </TooltipProvider>
  );
}

function AppShell({ findOpen, setFindOpen }: { findOpen: boolean; setFindOpen: (v: boolean) => void }) {
  const hasDoc = useStore((s) => !!s.doc);
  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-br from-ink-950 via-ink-900 to-ink-950 text-ink-50" data-testid="app">
      <TopBar onFind={() => setFindOpen(true)} />
      <div className="flex-1 flex min-h-0">
        {hasDoc && <ToolRail />}
        {hasDoc && <LeftPanel />}
        <main className="flex-1 flex flex-col min-w-0 relative">
          <EditorRoute />
        </main>
        {hasDoc && <RightPanel />}
      </div>
      <StatusBar />
      <ToastStack />
      <FindBar open={findOpen} onClose={() => setFindOpen(false)} />
      {hasDoc && <AnnotationContextMenu />}
      {hasDoc && <SelectionToolbar />}
    </div>
  );
}

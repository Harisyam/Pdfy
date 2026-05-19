import { useEffect } from 'react';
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

export function App() {
  const theme = useStore((s) => s.ui.theme);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  useKeyboardShortcuts();

  return (
    <TooltipProvider>
      <div className="h-full w-full flex flex-col bg-ink-950 text-ink-50" data-testid="app">
        <TopBar />
        <div className="flex-1 flex min-h-0">
          <ToolRail />
          <LeftPanel />
          <main className="flex-1 flex flex-col min-w-0">
            <EditorRoute />
          </main>
          <RightPanel />
        </div>
        <StatusBar />
        <ToastStack />
      </div>
    </TooltipProvider>
  );
}

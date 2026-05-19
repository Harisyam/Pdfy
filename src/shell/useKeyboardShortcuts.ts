import { useEffect } from 'react';
import { useStore } from '@/stores';
import { openFileAndLoad, finishDocumentHydration } from '@/core/pdf/openDocument';
import { undoAnnotation, redoAnnotation } from '@/core/history/AnnotationHistory';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';

export function useKeyboardShortcuts() {
  useEffect(() => {
    const handler = async (e: KeyboardEvent) => {
      const meta = e.ctrlKey || e.metaKey;
      const state = useStore.getState();
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;
      if (isInput && !(meta && (e.key === 's' || e.key === 'S'))) return;

      if (meta && (e.key === 'o' || e.key === 'O')) {
        e.preventDefault();
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/pdf';
        input.onchange = async () => {
          const f = input.files?.[0];
          if (!f) return;
          try {
            const { doc, bytes, contentHash } = await openFileAndLoad(f);
            state.openDocument(doc, f.name, f.size);
            await finishDocumentHydration(bytes, contentHash);
            state.toast(`Opened ${f.name}`, 'success');
          } catch (err: any) {
            state.toast(`Open failed: ${err?.message ?? err}`, 'error');
          }
        };
        input.click();
        return;
      }
      if (meta && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (!state.doc) return;
        try {
          const blob = await exportCurrentDocument();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = state.doc.name.replace(/\.pdf$/i, '') + '-edited.pdf';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          state.toast('Saved.', 'success');
        } catch (err: any) {
          state.toast(`Save failed: ${err?.message ?? err}`, 'error');
        }
        return;
      }
      if (meta && e.key === '=') {
        e.preventDefault();
        state.setZoom(Math.min(64, state.viewport.zoom * 1.2));
        return;
      }
      if (meta && e.key === '-') {
        e.preventDefault();
        state.setZoom(Math.max(0.1, state.viewport.zoom / 1.2));
        return;
      }
      if (meta && e.key === '0') {
        e.preventDefault();
        state.setFit('page');
        return;
      }
      if (meta && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        e.preventDefault();
        undoAnnotation();
        return;
      }
      if (meta && ((e.key === 'z' || e.key === 'Z') && e.shiftKey || e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        redoAnnotation();
        return;
      }
      if (!isInput) {
        if (e.key === 'PageDown' || e.key === 'ArrowRight') {
          state.goToPage(state.viewport.currentPage + 1);
        } else if (e.key === 'PageUp' || e.key === 'ArrowLeft') {
          state.goToPage(state.viewport.currentPage - 1);
        } else if (e.key === 'Home') {
          state.goToPage(0);
        } else if (e.key === 'End') {
          state.goToPage((state.doc?.pageOrder.length ?? 1) - 1);
        } else if (e.key.toLowerCase() === 'v') state.setActiveTool('select');
        else if (e.key.toLowerCase() === 'h') state.setActiveTool('hand');
        else if (e.key.toLowerCase() === 'r') state.setActiveTool('rect');
        else if (e.key.toLowerCase() === 'e') state.setActiveTool('ellipse');
        else if (e.key.toLowerCase() === 'l') state.setActiveTool('line');
        else if (e.key.toLowerCase() === 'i') state.setActiveTool('ink');
        else if (e.key.toLowerCase() === 'n') state.setActiveTool('sticky');
        else if (e.key.toLowerCase() === 'g') state.setActiveTool('highlight');
        else if (e.key.toLowerCase() === 's') state.setActiveTool('stamp');
        else if (e.key.toLowerCase() === 't') state.setActiveTool('freetext');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}

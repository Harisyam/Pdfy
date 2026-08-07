import { useEffect } from 'react';
import { useStore } from '@/stores';
import { openFileAndLoad, finishDocumentHydration } from '@/core/pdf/openDocument';
import { undoAnnotation, redoAnnotation } from '@/core/history/AnnotationHistory';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';
import { printCurrentDocument } from '@/core/pdf/printDocument';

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
      if (meta && (e.key === 'p' || e.key === 'P') && !isInput) {
        e.preventDefault();
        if (state.doc) printCurrentDocument().catch((err) => state.toast(`Print failed: ${err?.message ?? err}`, 'error'));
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
      if (meta && e.key === '1') {
        e.preventDefault();
        state.setZoom(1);
        return;
      }
      if (meta && e.key === '9') {
        e.preventDefault();
        state.setFit('width');
        return;
      }
      // Zen mode: Cmd+Shift+F toggles all panels
      if (meta && e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        const cur = state.ui.panels;
        const anyVisible = !!(cur.left || cur.right);
        useStore.setState((s) => {
          if (anyVisible) {
            (s.ui as any)._zenBackup = { ...s.ui.panels };
            s.ui.panels.left = null;
            s.ui.panels.right = null;
            s.ui.panels.bottom = null;
          } else {
            const backup = (s.ui as any)._zenBackup ?? { left: 'thumbnails', right: 'properties', bottom: null };
            s.ui.panels.left = backup.left ?? 'thumbnails';
            s.ui.panels.right = backup.right ?? 'properties';
            s.ui.panels.bottom = backup.bottom ?? null;
          }
        });
        state.toast(anyVisible ? 'Zen mode on' : 'Zen mode off', 'info');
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
      // Select all annotations (Cmd/Ctrl+A)
      if (meta && (e.key === 'a' || e.key === 'A') && !isInput) {
        e.preventDefault();
        const docId = state.doc?.id;
        if (!docId) return;
        const map = state.annotations.byDoc[docId] ?? {};
        const ids: string[] = [];
        for (const pageMap of Object.values(map)) for (const a of Object.values(pageMap)) ids.push(a.id);
        useStore.setState((s) => { s.selection.annotationIds = ids; });
        return;
      }
      // Duplicate selected annotations (Cmd+D)
      if (meta && (e.key === 'd' || e.key === 'D') && !isInput) {
        const docId = state.doc?.id;
        const ids = state.selection.annotationIds;
        if (!docId || !ids.length) return;
        e.preventDefault();
        const map = state.annotations.byDoc[docId] ?? {};
        const newIds: string[] = [];
        for (const pageMap of Object.values(map)) {
          for (const a of Object.values(pageMap)) {
            if (ids.includes(a.id)) {
              const copy = JSON.parse(JSON.stringify(a));
              copy.id = 'a_' + Math.random().toString(36).slice(2, 12);
              copy.rect.x += 12;
              copy.rect.y += 12;
              state.addAnnotation(copy);
              newIds.push(copy.id);
            }
          }
        }
        useStore.setState((s) => { s.selection.annotationIds = newIds; });
        state.toast(`Duplicated ${ids.length} annotation(s).`, 'success');
        return;
      }
      // Copy / paste
      if (meta && (e.key === 'c' || e.key === 'C') && !isInput) {
        const docId = state.doc?.id;
        const ids = state.selection.annotationIds;
        if (!docId || !ids.length) return;
        const map = state.annotations.byDoc[docId] ?? {};
        const picked: any[] = [];
        for (const pageMap of Object.values(map)) for (const a of Object.values(pageMap)) if (ids.includes(a.id)) picked.push(a);
        if (picked.length) {
          (window as any).__pdfyClipboard = JSON.parse(JSON.stringify(picked));
          state.toast(`Copied ${picked.length} annotation(s).`, 'info');
        }
        return;
      }
      if (meta && (e.key === 'v' || e.key === 'V') && !isInput) {
        const board: any[] = (window as any).__pdfyClipboard ?? [];
        if (!board.length) return;
        e.preventDefault();
        const newIds: string[] = [];
        for (const orig of board) {
          const copy = JSON.parse(JSON.stringify(orig));
          copy.id = 'a_' + Math.random().toString(36).slice(2, 12);
          copy.rect.x += 12;
          copy.rect.y += 12;
          copy.pageIndex = state.viewport.currentPage;
          state.addAnnotation(copy);
          newIds.push(copy.id);
        }
        useStore.setState((s) => { s.selection.annotationIds = newIds; });
        state.toast(`Pasted ${board.length} annotation(s).`, 'success');
        return;
      }
      // Delete / Backspace removes selected
      if ((e.key === 'Delete' || e.key === 'Backspace') && !isInput && state.selection.annotationIds.length) {
        e.preventDefault();
        const docId = state.doc?.id;
        const map = docId ? state.annotations.byDoc[docId] ?? {} : {};
        const lockedIds = new Set<string>();
        for (const pageMap of Object.values(map)) for (const a of Object.values(pageMap)) if (a.locked) lockedIds.add(a.id);
        const removable = state.selection.annotationIds.filter((id) => !lockedIds.has(id));
        const skipped = state.selection.annotationIds.length - removable.length;
        for (const id of removable) state.removeAnnotation(id);
        useStore.setState((s) => { s.selection.annotationIds = []; });
        if (skipped > 0) state.toast(`${skipped} locked annotation(s) skipped.`, 'info');
        return;
      }
      // Arrow keys: if annotation selected, nudge it. Otherwise navigate.
      if (!isInput && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && state.selection.annotationIds.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        for (const id of state.selection.annotationIds) {
          state.updateAnnotation(id, (a) => {
            if (a.locked) return;
            a.rect.x += dx;
            a.rect.y += dy;
          });
        }
        return;
      }
      if (!isInput) {
        if (e.key === 'Escape') {
          if (state.selection.annotationIds.length) {
            useStore.setState((s) => { s.selection.annotationIds = []; });
            return;
          }
          if (state.tool.active !== 'select') {
            state.setActiveTool('select');
            return;
          }
        }
        // These four keys also scroll the viewport natively. Without
        // preventDefault the browser's scroll lands *on top of* our page jump,
        // so one PageDown advanced two pages (and Home/End jumped past the
        // target) by an amount that varied with zoom.
        if (e.key === 'PageDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          state.goToPage(state.viewport.currentPage + 1);
        } else if (e.key === 'PageUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          state.goToPage(state.viewport.currentPage - 1);
        } else if (e.key === 'Home') {
          e.preventDefault();
          state.goToPage(0);
        } else if (e.key === 'End') {
          e.preventDefault();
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

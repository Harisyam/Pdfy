import { useEffect, useRef, useState } from 'react';
import { DocumentStore } from '@/core/storage/DocumentStore';

interface Props {
  side: 'left' | 'right';
  storageKey: string;
  defaultWidth: number;
  minWidth?: number;
  maxWidth?: number;
  children: React.ReactNode;
}

export function ResizablePanel({ side, storageKey, defaultWidth, minWidth = 200, maxWidth = 720, children }: Props) {
  const [width, setWidth] = useState(defaultWidth);
  const draggingRef = useRef(false);

  useEffect(() => {
    DocumentStore.getPref<number>(`panelWidth.${storageKey}`).then((v) => {
      if (typeof v === 'number' && v >= minWidth && v <= maxWidth) setWidth(v);
    });
  }, [storageKey, minWidth, maxWidth]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const next = side === 'left'
        ? Math.max(minWidth, Math.min(maxWidth, e.clientX - 40))
        : Math.max(minWidth, Math.min(maxWidth, window.innerWidth - e.clientX - 40));
      setWidth(next);
    };
    const onUp = () => {
      if (draggingRef.current) {
        draggingRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        DocumentStore.setPref(`panelWidth.${storageKey}`, width).catch(() => {});
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [side, minWidth, maxWidth, width, storageKey]);

  const startDrag = () => {
    draggingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  return (
    <div className="flex" style={{ flexDirection: side === 'left' ? 'row' : 'row-reverse' }}>
      <div style={{ width }} className="flex flex-col min-h-0">
        {children}
      </div>
      <div
        onMouseDown={startDrag}
        className="w-1 cursor-col-resize bg-transparent hover:bg-accent-500/30 transition-colors"
        title="Drag to resize"
      />
    </div>
  );
}

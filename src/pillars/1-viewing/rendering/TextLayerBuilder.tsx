import { useEffect, useRef } from 'react';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { pdfjs } from '@/core/pdf/pdfjsSetup';

// Renders a transparent text layer over the canvas so users can select text natively.
interface Props {
  doc: PdfDocument;
  pageIndex: number;
  zoom: number;
  rotation: number;
  width: number;
  height: number;
}

export function TextLayer({ doc, pageIndex, zoom, rotation, width, height }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const page = await doc.getPage(pageIndex);
      const viewport = page.getViewport({ scale: zoom, rotation });
      const content = await page.getTextContent();
      const container = ref.current;
      if (!container || cancelled) return;
      container.innerHTML = '';
      container.style.width = `${width}px`;
      container.style.height = `${height}px`;
      try {
        // pdf.js >= 4 exposes TextLayer constructor
        const TL: any = (pdfjs as any).TextLayer;
        if (TL) {
          const tl = new TL({ textContentSource: content, container, viewport });
          await tl.render();
          return;
        }
      } catch {
        /* fall through to manual */
      }

      // Manual layout fallback: place spans with PDF.js standard transform
      const items = content.items as any[];
      for (const item of items) {
        const span = document.createElement('span');
        span.textContent = item.str;
        span.style.position = 'absolute';
        const tx = pdfjs.Util.transform(viewport.transform, item.transform);
        const fontSize = Math.hypot(tx[2], tx[3]);
        span.style.fontSize = `${fontSize}px`;
        span.style.fontFamily = 'sans-serif';
        span.style.color = 'transparent';
        span.style.left = `${tx[4]}px`;
        span.style.top = `${tx[5] - fontSize}px`;
        span.style.whiteSpace = 'pre';
        span.style.transformOrigin = '0 0';
        container.appendChild(span);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, pageIndex, zoom, rotation, width, height]);

  return (
    <div
      ref={ref}
      className="textLayer absolute inset-0 select-text"
      style={{ width, height, color: 'transparent', overflow: 'hidden' }}
    />
  );
}

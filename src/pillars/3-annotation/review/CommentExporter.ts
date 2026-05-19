import { useStore } from '@/stores';

// Minimal XFDF (XML Forms Data Format) export of comments/annotations.
// Conforms to Adobe XFDF 3.0 schema for `annots` element.
export async function exportAnnotationsToXfdf(): Promise<Blob> {
  const state = useStore.getState();
  const doc = state.doc;
  if (!doc) throw new Error('No document');
  const all: { page: number; a: any }[] = [];
  const map = state.annotations.byDoc[doc.id] ?? {};
  for (const [page, pm] of Object.entries(map)) {
    for (const a of Object.values(pm)) all.push({ page: parseInt(page, 10), a });
  }
  const escape = (s: string) =>
    s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));
  const rectStr = (a: any) => `${a.rect.x},${a.rect.y},${a.rect.x + a.rect.width},${a.rect.y + a.rect.height}`;

  const annots = all
    .map(({ page, a }) => {
      const common = `page="${page}" date="D:${new Date(a.createdAt).toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}"
        rect="${rectStr(a)}" color="${a.color}" opacity="${a.opacity}"`;
      switch (a.type) {
        case 'sticky':
          return `<text ${common} icon="${a.icon}">
            <contents>${escape(a.contents ?? '')}</contents>
          </text>`;
        case 'freetext':
          return `<freetext ${common}>
            <contents>${escape(a.text ?? '')}</contents>
          </freetext>`;
        case 'highlight':
        case 'underline':
        case 'strikeout':
        case 'squiggly':
          return `<${a.type} ${common}>
            <contents>${escape(a.contents ?? '')}</contents>
          </${a.type}>`;
        case 'rect':
          return `<square ${common} width="${a.strokeWidth}" />`;
        case 'ellipse':
          return `<circle ${common} width="${a.strokeWidth}" />`;
        case 'line':
        case 'arrow':
          return `<line ${common} start="${a.x1},${a.y1}" end="${a.x2},${a.y2}" width="${a.strokeWidth}" />`;
        case 'polygon':
          return `<polygon ${common} vertices="${a.points.map((p: any) => `${p.x},${p.y}`).join(';')}" width="${a.strokeWidth}" />`;
        case 'polyline':
          return `<polyline ${common} vertices="${a.points.map((p: any) => `${p.x},${p.y}`).join(';')}" width="${a.strokeWidth}" />`;
        case 'ink': {
          const gestures = a.strokes.map((s: any[]) => s.map((p) => `${p.x},${p.y}`).join(';')).join('|');
          return `<ink ${common} width="${a.strokeWidth}"><inklist>${gestures}</inklist></ink>`;
        }
        case 'stamp':
          return `<stamp ${common} name="${a.stampId}" />`;
        default:
          return '';
      }
    })
    .filter(Boolean)
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<xfdf xmlns="http://ns.adobe.com/xfdf/" xml:space="preserve">
  <annots>
    ${annots}
  </annots>
</xfdf>`;
  return new Blob([xml], { type: 'application/vnd.adobe.xfdf' });
}

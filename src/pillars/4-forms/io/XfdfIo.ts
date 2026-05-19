import { useStore } from '@/stores';

export async function exportXfdf(): Promise<Blob> {
  const { fields, values } = useStore.getState().forms;
  const escape = (s: string) =>
    s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));
  const items = Object.values(fields)
    .map((f) => {
      const v = values[f.id];
      const str = Array.isArray(v) ? v.join(',') : v === true ? 'Yes' : v === false ? 'Off' : (v ?? '') + '';
      return `<field name="${escape(f.name)}"><value>${escape(str)}</value></field>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<xfdf xmlns="http://ns.adobe.com/xfdf/" xml:space="preserve">
  <fields>
    ${items}
  </fields>
</xfdf>`;
  return new Blob([xml], { type: 'application/vnd.adobe.xfdf' });
}

export function importXfdf(xmlText: string) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const set = useStore.getState().setFieldValue;
  const fields = useStore.getState().forms.fields;
  const nameToId = new Map(Object.values(fields).map((f) => [f.name, f.id]));
  for (const fld of Array.from(doc.getElementsByTagName('field'))) {
    const name = fld.getAttribute('name');
    if (!name) continue;
    const id = nameToId.get(name);
    if (!id) continue;
    const valueEl = fld.getElementsByTagName('value')[0];
    set(id, valueEl?.textContent ?? '');
  }
}

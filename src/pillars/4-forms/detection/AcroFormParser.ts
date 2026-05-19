import { PDFDocument, PDFName } from 'pdf-lib';
import { newId } from '@/lib/id';
import type { FormField } from '../types';

export async function detectAcroForm(bytes: Uint8Array): Promise<FormField[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const form = doc.getForm();
  if (!form) return [];
  const out: FormField[] = [];
  for (const f of form.getFields()) {
    try {
      const name = f.getName();
      // Try to get widget rect via underlying acroField
      const widgets = (f as any).acroField.getWidgets?.() ?? [];
      for (const w of widgets) {
        try {
          const rect = w.getRectangle?.();
          const pageIdx = findPageIndexForWidget(doc, w);
          if (!rect || pageIdx === -1) continue;
          // pdf-lib rect is { x, y, width, height } in PDF user space (origin bottom-left).
          // Convert to top-left origin for our store
          const page = doc.getPage(pageIdx);
          const pageHeight = page.getHeight();
          const r = {
            x: rect.x,
            y: pageHeight - rect.y - rect.height,
            width: rect.width,
            height: rect.height,
          };
          const id = newId('fld');
          const cls = (f.constructor as any).name as string;
          if (cls.includes('Text')) {
            const tf = f as any;
            out.push({
              id,
              name,
              type: 'text',
              pageIndex: pageIdx,
              rect: r,
              multiline: !!tf.isMultiline?.(),
              password: !!tf.isPassword?.(),
              maxLength: tf.getMaxLength?.(),
              defaultValue: tf.getText?.() ?? '',
              tooltip: name,
            });
          } else if (cls.includes('CheckBox')) {
            const cf = f as any;
            out.push({
              id,
              name,
              type: 'checkbox',
              pageIndex: pageIdx,
              rect: r,
              defaultValue: !!cf.isChecked?.(),
              tooltip: name,
            });
          } else if (cls.includes('RadioGroup')) {
            const rf = f as any;
            const opts: string[] = rf.getOptions?.() ?? [];
            for (const opt of opts) {
              out.push({
                id: newId('fld'),
                name: `${name}.${opt}`,
                type: 'radio',
                pageIndex: pageIdx,
                rect: r,
                groupName: name,
                exportValue: opt,
                tooltip: name,
              });
            }
          } else if (cls.includes('Dropdown')) {
            const df = f as any;
            const opts: string[] = df.getOptions?.() ?? [];
            out.push({
              id,
              name,
              type: 'dropdown',
              pageIndex: pageIdx,
              rect: r,
              options: opts.map((o) => ({ value: o, label: o })),
              defaultValue: df.getSelected?.()?.[0] ?? '',
              tooltip: name,
            });
          } else if (cls.includes('OptionList')) {
            const lf = f as any;
            const opts: string[] = lf.getOptions?.() ?? [];
            out.push({
              id,
              name,
              type: 'listbox',
              pageIndex: pageIdx,
              rect: r,
              options: opts.map((o) => ({ value: o, label: o })),
              multiSelect: !!lf.isMultiselect?.(),
              tooltip: name,
            });
          } else if (cls.includes('Button')) {
            out.push({
              id,
              name,
              type: 'button',
              pageIndex: pageIdx,
              rect: r,
              label: name,
              tooltip: name,
            });
          } else if (cls.includes('Signature')) {
            out.push({
              id,
              name,
              type: 'signature',
              pageIndex: pageIdx,
              rect: r,
              tooltip: name,
            });
          }
        } catch {
          /* skip widget */
        }
      }
    } catch {
      /* skip field */
    }
  }
  return out;
}

function findPageIndexForWidget(doc: PDFDocument, widget: any): number {
  const ref = widget.P?.() ?? widget.dict?.get?.(PDFName.of('P'));
  if (!ref) return -1;
  const pages = doc.getPages();
  for (let i = 0; i < pages.length; i++) {
    if (pages[i]!.ref === ref) return i;
  }
  return -1;
}

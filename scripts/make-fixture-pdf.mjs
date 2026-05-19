#!/usr/bin/env node
// Generate a multi-page test PDF with bookmarks, form fields, and annotations.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const OUT = process.argv[2] ?? './tests/fixtures/pdfs/sample.pdf';
mkdirSync(dirname(OUT), { recursive: true });

const pdf = await PDFDocument.create();
const helv = await pdf.embedFont(StandardFonts.Helvetica);
const helvBold = await pdf.embedFont(StandardFonts.HelveticaBold);

const N = 5;
for (let i = 0; i < N; i++) {
  const p = pdf.addPage([612, 792]); // US Letter
  p.drawText(`Pdfy Sample — Page ${i + 1}`, { x: 50, y: 740, font: helvBold, size: 22, color: rgb(0.1, 0.1, 0.2) });
  p.drawLine({ start: { x: 50, y: 730 }, end: { x: 562, y: 730 }, thickness: 1, color: rgb(0.2, 0.4, 0.8) });
  p.drawText(
    'The quick brown fox jumps over the lazy dog. ' +
      'Pack my box with five dozen liquor jugs. ' +
      'How vexingly quick daft zebras jump.',
    { x: 50, y: 690, font: helv, size: 12, maxWidth: 512, lineHeight: 18, color: rgb(0.1, 0.1, 0.1) }
  );
  p.drawRectangle({ x: 50, y: 540, width: 200, height: 100, borderColor: rgb(0.7, 0.2, 0.2), borderWidth: 1.2 });
  p.drawText(`This is a rectangular region on page ${i + 1}.`, { x: 60, y: 600, font: helv, size: 11 });
  p.drawText('Body text for testing scrolling, zoom, and text selection.', { x: 50, y: 480, font: helv, size: 12 });
  // Foot
  p.drawText(`${i + 1} / ${N}`, { x: 562 - 30, y: 40, font: helv, size: 10, color: rgb(0.4, 0.4, 0.4) });
}

// Add a simple form field on page 1
const form = pdf.getForm();
const textFld = form.createTextField('full_name');
textFld.setText('');
textFld.addToPage(pdf.getPage(0), { x: 50, y: 420, width: 220, height: 24, borderColor: rgb(0.3, 0.3, 0.6), backgroundColor: rgb(0.97, 0.98, 1) });
const cb = form.createCheckBox('agree');
cb.addToPage(pdf.getPage(0), { x: 50, y: 380, width: 14, height: 14 });

const bytes = await pdf.save();
writeFileSync(OUT, bytes);
console.log(`Wrote ${OUT} (${bytes.byteLength} bytes)`);

import { PDFDocument, PDFName, PDFDict, PDFString, PDFHexString, PDFNumber, PDFArray, rgb, StandardFonts } from 'pdf-lib';
import { loadPkcs12, signBytes, type SignerCertificate } from './Pkcs7Signer';

export interface PadesOptions {
  p12Bytes: Uint8Array;
  passphrase: string;
  page: number; // 0-based
  rect: { x: number; y: number; width: number; height: number }; // PDF user-space (origin top-left in our model)
  reason?: string;
  location?: string;
  contactInfo?: string;
  name?: string;
  /** Visible appearance text (overrides default cert CN) */
  appearance?: string;
}

const PLACEHOLDER_SIZE = 16384; // 8 KB CMS, padded

/**
 * Apply a PAdES-B-B style signature to a PDF.
 *
 * Two-pass approach:
 *   1. Insert a /Sig dict with a fixed-length /Contents <hex placeholder> and a /ByteRange placeholder.
 *      Save the doc → produces a byte stream we can search.
 *   2. Locate /ByteRange and /Contents byte offsets, compute the real ByteRange, zero the placeholder,
 *      hash the document (excluding the /Contents bytes), build CMS SignedData, and patch /Contents back.
 *
 * The output is byte-identical to a vanilla PDF except for the /Contents hex.
 */
export async function signPdfPades(srcBytes: Uint8Array | ArrayBuffer, opts: PadesOptions): Promise<Uint8Array> {
  const signer = loadPkcs12(opts.p12Bytes, opts.passphrase);

  // Phase 1: write skeleton with placeholders
  const doc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const page = doc.getPage(opts.page);
  const { height } = page.getSize();

  // Convert top-left rect to bottom-left
  const llx = opts.rect.x;
  const lly = height - opts.rect.y - opts.rect.height;
  const urx = opts.rect.x + opts.rect.width;
  const ury = height - opts.rect.y;

  const helv = await doc.embedFont(StandardFonts.HelveticaBold);
  const appearance = opts.appearance ?? opts.name ?? signer.cert.subject.getField('CN')?.value ?? 'Signed';
  // Draw visible appearance directly onto the page
  page.drawRectangle({ x: llx, y: lly, width: opts.rect.width, height: opts.rect.height, borderColor: rgb(0.2, 0.4, 0.8), borderWidth: 1 });
  page.drawText(`Digitally signed by ${appearance}`, { x: llx + 4, y: ury - 14, size: 8, font: helv, color: rgb(0.1, 0.1, 0.4) });
  page.drawText(`Date: ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`, {
    x: llx + 4,
    y: ury - 26,
    size: 7,
    font: helv,
    color: rgb(0.1, 0.1, 0.4),
  });
  if (opts.reason) page.drawText(`Reason: ${opts.reason}`, { x: llx + 4, y: ury - 38, size: 7, font: helv, color: rgb(0.1, 0.1, 0.4) });

  // Build /Sig dict
  const ctx = doc.context;
  const placeholderHex = '0'.repeat(PLACEHOLDER_SIZE);
  const sigDict = PDFDict.fromMapWithContext(
    new Map<PDFName, any>([
      [PDFName.of('Type'), PDFName.of('Sig')],
      [PDFName.of('Filter'), PDFName.of('Adobe.PPKLite')],
      [PDFName.of('SubFilter'), PDFName.of('adbe.pkcs7.detached')],
      [PDFName.of('Contents'), PDFHexString.of(placeholderHex)],
      [
        PDFName.of('ByteRange'),
        ctx.obj([PDFNumber.of(0), PDFNumber.of(0), PDFNumber.of(0), PDFNumber.of(0)]),
      ],
      [PDFName.of('M'), PDFString.of(`D:${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}Z`)],
      [PDFName.of('Name'), PDFString.of(opts.name ?? appearance)],
      ...(opts.reason ? [[PDFName.of('Reason'), PDFString.of(opts.reason)]] as [any, any][] : []),
      ...(opts.location ? [[PDFName.of('Location'), PDFString.of(opts.location)]] as [any, any][] : []),
      ...(opts.contactInfo ? [[PDFName.of('ContactInfo'), PDFString.of(opts.contactInfo)]] as [any, any][] : []),
    ]),
    ctx
  );
  const sigRef = ctx.register(sigDict);

  // Widget annotation
  const widget = PDFDict.fromMapWithContext(
    new Map<PDFName, any>([
      [PDFName.of('Type'), PDFName.of('Annot')],
      [PDFName.of('Subtype'), PDFName.of('Widget')],
      [PDFName.of('FT'), PDFName.of('Sig')],
      [PDFName.of('T'), PDFString.of(`Signature_${Date.now()}`)],
      [PDFName.of('F'), PDFNumber.of(132)],
      [PDFName.of('V'), sigRef],
      [PDFName.of('P'), page.ref],
      [PDFName.of('Rect'), ctx.obj([PDFNumber.of(llx), PDFNumber.of(lly), PDFNumber.of(urx), PDFNumber.of(ury)])],
    ]),
    ctx
  );
  const widgetRef = ctx.register(widget);
  // Add to page annots
  const pageDict = page.node;
  const existingAnnots = pageDict.lookup(PDFName.of('Annots')) as PDFArray | undefined;
  if (existingAnnots && existingAnnots instanceof PDFArray) {
    existingAnnots.push(widgetRef);
  } else {
    pageDict.set(PDFName.of('Annots'), ctx.obj([widgetRef]));
  }

  // AcroForm entry
  let acroForm = doc.catalog.lookup(PDFName.of('AcroForm')) as PDFDict | undefined;
  if (!acroForm || !(acroForm instanceof PDFDict)) {
    acroForm = PDFDict.fromMapWithContext(new Map(), ctx);
    doc.catalog.set(PDFName.of('AcroForm'), acroForm);
  }
  const fields = acroForm.lookup(PDFName.of('Fields')) as PDFArray | undefined;
  if (fields && fields instanceof PDFArray) fields.push(widgetRef);
  else acroForm.set(PDFName.of('Fields'), ctx.obj([widgetRef]));
  acroForm.set(PDFName.of('SigFlags'), PDFNumber.of(3));

  const skeleton = await doc.save({ useObjectStreams: false });

  // Phase 2: locate /ByteRange and /Contents in the serialized bytes
  const bytes = new Uint8Array(skeleton);
  const text = new TextDecoder('latin1').decode(bytes);
  const contentsTagIdx = text.indexOf('/Contents <');
  if (contentsTagIdx === -1) throw new Error('Could not locate /Contents placeholder.');
  const contentsStart = contentsTagIdx + '/Contents '.length; // position of `<`
  const contentsEnd = text.indexOf('>', contentsStart) + 1; // exclusive (past `>`)
  // ByteRange: [0 contentsStart contentsEnd (totalLen - contentsEnd)]
  const totalLen = bytes.length;
  const byteRange = [0, contentsStart, contentsEnd, totalLen - contentsEnd];

  // Patch the /ByteRange placeholder
  const brTagIdx = text.indexOf('/ByteRange [');
  if (brTagIdx === -1) throw new Error('Could not locate /ByteRange placeholder.');
  const brStart = brTagIdx + '/ByteRange '.length;
  const brEnd = text.indexOf(']', brStart) + 1;
  const brStr = `[${byteRange.join(' ')}]`;
  if (brStr.length > brEnd - brStart) throw new Error('ByteRange placeholder too small.');
  const brPadded = brStr.padEnd(brEnd - brStart, ' ');
  for (let i = 0; i < brPadded.length; i++) bytes[brStart + i] = brPadded.charCodeAt(i);

  // Build the byte view that excludes the /Contents bytes
  const toHash = new Uint8Array(byteRange[1]! + byteRange[3]!);
  toHash.set(bytes.subarray(0, byteRange[1]!), 0);
  toHash.set(bytes.subarray(byteRange[2]!, totalLen), byteRange[1]!);

  // Sign
  const cms = signBytes(toHash, signer, opts.reason, opts.location);
  let hex = '';
  for (const b of cms) hex += b.toString(16).padStart(2, '0').toUpperCase();
  if (hex.length > PLACEHOLDER_SIZE) throw new Error(`CMS signature too large (${hex.length} > ${PLACEHOLDER_SIZE})`);
  const padded = hex.padEnd(PLACEHOLDER_SIZE, '0');

  // Replace the placeholder hex between `<` and `>` (exclusive of brackets)
  const innerStart = contentsStart + 1; // skip `<`
  const innerEnd = contentsEnd - 1; // skip `>`
  for (let i = 0; i < padded.length; i++) bytes[innerStart + i] = padded.charCodeAt(i);

  return bytes;
}

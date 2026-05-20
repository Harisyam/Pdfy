// Font registry: maps logical font requests → embeddable font data.
// Built-in support for Helvetica, Times, Courier (standard 14 PDF fonts via pdf-lib),
// plus extensible registry for custom uploaded fonts.

import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

export interface FontEntry {
  id: string;
  family: string;
  weight: 'normal' | 'bold';
  style: 'normal' | 'italic';
  source: 'standard' | 'embedded';
  data?: ArrayBuffer;
}

const STANDARD_FONTS: FontEntry[] = [
  { id: 'Helvetica', family: 'Helvetica', weight: 'normal', style: 'normal', source: 'standard' },
  { id: 'Helvetica-Bold', family: 'Helvetica', weight: 'bold', style: 'normal', source: 'standard' },
  { id: 'Helvetica-Oblique', family: 'Helvetica', weight: 'normal', style: 'italic', source: 'standard' },
  { id: 'Helvetica-BoldOblique', family: 'Helvetica', weight: 'bold', style: 'italic', source: 'standard' },
  { id: 'Times-Roman', family: 'Times', weight: 'normal', style: 'normal', source: 'standard' },
  { id: 'Times-Bold', family: 'Times', weight: 'bold', style: 'normal', source: 'standard' },
  { id: 'Times-Italic', family: 'Times', weight: 'normal', style: 'italic', source: 'standard' },
  { id: 'Times-BoldItalic', family: 'Times', weight: 'bold', style: 'italic', source: 'standard' },
  { id: 'Courier', family: 'Courier', weight: 'normal', style: 'normal', source: 'standard' },
  { id: 'Courier-Bold', family: 'Courier', weight: 'bold', style: 'normal', source: 'standard' },
  { id: 'Courier-Oblique', family: 'Courier', weight: 'normal', style: 'italic', source: 'standard' },
  { id: 'Courier-BoldOblique', family: 'Courier', weight: 'bold', style: 'italic', source: 'standard' },
  { id: 'Symbol', family: 'Symbol', weight: 'normal', style: 'normal', source: 'standard' },
  { id: 'ZapfDingbats', family: 'ZapfDingbats', weight: 'normal', style: 'normal', source: 'standard' },
];

/** Web fonts loaded via Bunny Fonts CDN in index.html. Available for in-place edits. */
export const WEB_FONTS = [
  'Inter',
  'Quicksand',
  'Poppins',
  'Roboto',
  'Open Sans',
  'Montserrat',
  'Lato',
  'Source Sans 3',
  'Nunito',
  'Raleway',
  'Playfair Display',
  'Merriweather',
];

// Register web fonts so the picker shows them. They aren't embedded in pdf-lib export
// (they'll fall back to Helvetica on save), but they're correct for the on-screen edit
// preview and AcroForm widget styles.
for (const family of WEB_FONTS) {
  STANDARD_FONTS.push({ id: family, family, weight: 'normal', style: 'normal', source: 'standard' });
}

const customFonts = new Map<string, FontEntry>();

export const FontRegistry = {
  list(): FontEntry[] {
    return [...STANDARD_FONTS, ...customFonts.values()];
  },
  families(): string[] {
    const set = new Set<string>();
    for (const f of this.list()) set.add(f.family);
    return Array.from(set).sort();
  },
  register(entry: FontEntry) {
    customFonts.set(entry.id, entry);
  },
  byFamily(family: string, weight: 'normal' | 'bold' = 'normal', style: 'normal' | 'italic' = 'normal'): FontEntry | undefined {
    return this.list().find((f) => f.family.toLowerCase() === family.toLowerCase() && f.weight === weight && f.style === style)
      ?? this.list().find((f) => f.family.toLowerCase() === family.toLowerCase());
  },
  /** Closest standard match for an unfamiliar font name. */
  closestStandard(name: string): FontEntry {
    const n = name.toLowerCase();
    if (n.includes('mono') || n.includes('courier') || n.includes('code')) return STANDARD_FONTS[8]!;
    if (n.includes('times') || n.includes('serif') || n.includes('roman') || n.includes('garamond')) return STANDARD_FONTS[4]!;
    return STANDARD_FONTS[0]!;
  },
};

const FONT_NAME_TO_PDFLIB: Record<string, StandardFonts> = {
  Helvetica: StandardFonts.Helvetica,
  'Helvetica-Bold': StandardFonts.HelveticaBold,
  'Helvetica-Oblique': StandardFonts.HelveticaOblique,
  'Helvetica-BoldOblique': StandardFonts.HelveticaBoldOblique,
  'Times-Roman': StandardFonts.TimesRoman,
  'Times-Bold': StandardFonts.TimesRomanBold,
  'Times-Italic': StandardFonts.TimesRomanItalic,
  'Times-BoldItalic': StandardFonts.TimesRomanBoldItalic,
  Courier: StandardFonts.Courier,
  'Courier-Bold': StandardFonts.CourierBold,
  'Courier-Oblique': StandardFonts.CourierOblique,
  'Courier-BoldOblique': StandardFonts.CourierBoldOblique,
  Symbol: StandardFonts.Symbol,
  ZapfDingbats: StandardFonts.ZapfDingbats,
};

/** Embed a font into a pdf-lib document by registry id or family heuristic. */
export async function embedFont(doc: PDFDocument, request: string | FontEntry): Promise<PDFFont> {
  const entry = typeof request === 'string'
    ? FontRegistry.byFamily(request) ?? FontRegistry.closestStandard(request)
    : request;
  if (entry.source === 'standard') {
    return doc.embedFont(FONT_NAME_TO_PDFLIB[entry.id] ?? StandardFonts.Helvetica);
  }
  if (entry.data) {
    // pdf-lib needs fontkit registered before embedding TTF/OTF
    doc.registerFontkit(fontkit as any);
    return doc.embedFont(entry.data, { subset: true });
  }
  return doc.embedFont(StandardFonts.Helvetica);
}

/** Try to find a registered face that matches an unknown font name (used when round-tripping). */
export function resolveFontFromName(name: string | undefined): FontEntry {
  if (!name) return FontRegistry.closestStandard('');
  return FontRegistry.byFamily(name) ?? FontRegistry.closestStandard(name);
}

# Pdfy — Production-Grade Web PDF Editor

## 1. Project Identity

**Mission.** Pdfy is a zero-compromise, browser-native PDF editor with feature parity to Adobe Acrobat Pro. Everything runs locally — your file never leaves the browser.

**Non-negotiables**
- Pure client-side SPA. No backend. No paid third-party services.
- All seven (now eight) pillars in scope.
- Open-source dependencies only. AGPL components are explicitly licensed (see ADR-001).
- Accessible UI (WCAG 2.2 AA) **and** produces PDF/UA-compliant output where supported.

**Out of scope (v1)**
- Server-mediated collaboration (Send for Review, shared queues).
- Hardware-token signing (eToken/YubiKey PIV/eID) — needs native bridge, deferred to v2.
- DOCX/PPTX → PDF conversion — lossy or out of scope.
- 3D PRC rendering — preserved on round-trip only.

---

## 2. Architectural Invariants (never violate)

1. **No backend calls** except: PDF spec CDN, TSA (RFC 3161) timestamping, CA OCSP responses. Document the URL on first use.
2. **All heavy work in workers.** No synchronous main-thread WASM (mupdf, tesseract, harfbuzz, quickjs). UI thread renders only.
3. **Undo journal is the single source of truth** for edits in flight. Patches are produced via `produceWithPatches` from immer; `CommandBus` commits/rewinds.
4. **Native PDF annotations** over sidecar formats. Annotations write as `/Annot` dictionaries so they round-trip in Adobe Reader and Preview.
5. **Engine routing rule.** Docs ≤100MB route through pdf-lib; larger docs route through MuPDF WASM. `EngineRouter` is the only place that decides.
6. **COOP/COEP required.** Vite dev/preview server sends `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` so SharedArrayBuffer is available for Tesseract SIMD + threaded WASM.

---

## 3. Stack Map

| Layer | Library | License | Why |
|---|---|---|---|
| Framework | React 18, Vite 5, TypeScript strict | MIT | SPA, fast dev, type safety |
| State | Zustand 4 + immer + subscribeWithSelector | MIT | Slice composition, fine-grained reactivity |
| PDF render | pdfjs-dist v4 (Mozilla) | Apache-2.0 | High-fidelity canvas + text layer |
| PDF mutate | pdf-lib + @pdf-lib/fontkit | MIT | Object-level write |
| PDF deep ops | mupdf.js (MuPDF WASM, Artifex) | **AGPL-3.0** (commercial license available) | Byte-level redaction, large doc memory, glyph-accurate extraction with ToUnicode |
| Canvas overlay | Konva + react-konva | MIT | Annotation overlay substrate |
| Drag/drop | dnd-kit | MIT | Thumbnail reorder |
| UI primitives | Radix UI + Tailwind + lucide-react | MIT | Accessible building blocks |
| Workers | Comlink | Apache-2.0 | Type-safe RPC to workers |
| Storage | idb (IndexedDB) + OPFS + File System Access | — | Persistence, spill |
| OCR | Tesseract.js v5 + SIMD WASM | Apache-2.0 | OCR pipeline |
| Crypto | WebCrypto API + node-forge | BSD | AES, X.509, PKCS#7 |
| Forms calc | QuickJS WASM | MIT | Sandboxed AcroForm JS |
| Fonts | fontkit, opentype.js, harfbuzzjs, hb-subset | MIT | Sniff, parse, shape, subset |
| Testing | Vitest + Playwright + @testing-library | MIT | Unit/component/e2e + visual |

**AGPL note.** MuPDF is AGPL-3.0. For commercial distribution, Artifex sells a commercial license. ADR-001 captures the decision.

---

## 4. Repository Layout

```
/
├── CLAUDE.md                 # this file
├── package.json
├── vite.config.ts            # COOP/COEP headers, WASM, workers
├── tsconfig.json
├── tailwind.config.ts
├── index.html
├── public/
│   ├── wasm/                 # mupdf, tesseract, quickjs, harfbuzz
│   ├── fonts/                # bundled fallback fonts
│   └── lang/                 # Tesseract language packs (downloaded on demand)
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── routes/               # HomeRoute, EditorRoute
│   ├── shell/                # TopBar, ToolRail, LeftPanel, RightPanel, StatusBar
│   ├── pillars/              # ONE DIRECTORY PER PILLAR (1..8)
│   │   ├── 1-viewing/        # render, zoom, scroll, outline, attachments, layers
│   │   ├── 2-editing/        # text reflow, fonts, paths, transforms
│   │   ├── 3-annotation/     # all annot types + overlay + review panel + stamps
│   │   ├── 4-forms/          # AcroForm parser, builder, calc, XFDF/FDF I/O
│   │   ├── 5-pages/          # reorder/delete/rotate/crop/split/merge
│   │   ├── 6-security/       # encrypt, redact, signatures
│   │   ├── 7-ocr-a11y/       # OCR pipeline, tagging, PDF/UA validator
│   │   └── 8-production/     # Bates/H&F/Watermark/PDF-A/Compare/Action/Combine/Measure/XMP
│   ├── core/
│   │   ├── pdf/              # PdfDocument facade, openDocument, exportDocument
│   │   ├── workers/          # worker registry, render/mutate/mupdf/ocr/crypto/quickjs
│   │   ├── storage/          # DocumentStore (IndexedDB), OpfsSpill
│   │   ├── fonts/            # registry, matcher, subsetter, fallback table
│   │   ├── geometry/         # Matrix, Rect, Bezier
│   │   ├── color/            # ICC, color space
│   │   ├── history/          # CommandBus, Transaction, PatchJournal
│   │   ├── plugin/           # PluginRegistry, manifest types
│   │   └── telemetry/        # ErrorReporter, PerformanceMonitor
│   ├── stores/               # Zustand root + selectors + middleware
│   ├── ui/                   # design system primitives (Button, Dialog, Tooltip, Toast…)
│   ├── lib/                  # cn, invariant, result, debounce, lru, id
│   ├── i18n/
│   └── types/
├── tests/                    # unit / integration / e2e / visual / golden
└── docs/                     # architecture, pillars, adr/
```

---

## 5. The Eight Pillars

### Pillar 1 — Core Viewing & Performance
- **Files**: `src/pillars/1-viewing/`
- **Key components**: `ContinuousViewport`, `PageRenderer`, `PageThumbnailList`, `OutlinePanel`, `AttachmentsPanel`, `LayersPanel`, `ZoomControl`, `PageNavigator`, `TextLayerBuilder`.
- **API**: zoom 10–6400% (`useZoom`), fit-to-page/width, modes (single, continuousV, continuousH, two-up, cover), high-DPI canvas, virtualized rendering, page LRU cache.
- **Status**: shipped.

### Pillar 2 — Advanced Edit Text & Objects
- **Files**: `src/pillars/2-editing/`
- **Scope**: text reflow (Knuth-Plass), font sniff/embed/subset, baseline tracking, bezier path edit, image replace, transparency grid, scale/rotate/skew transforms.
- **Status**: scheduled Phase 6 (depends on mupdf glyph extraction + font subsystem).

### Pillar 3 — Comment & Annotation Suite
- **Files**: `src/pillars/3-annotation/`
- **Types**: Text (sticky), FreeText (callout), Line, Square, Circle, Polygon, Polyline, Highlight, Underline, Strikeout, Squiggly, Stamp, Ink, FileAttachment, Sound/Movie/RichMedia/3D (preserve only), redact-mark, measure-*.
- **Review panel**: filter, status (`/State` + `/StateModel`), threaded replies (`/IRT`).
- **Stamps**: standard library (Approved, Confidential, Draft, Final…) + custom stamp builder.
- **I/O**: XFDF export/import.
- **Status**: shipped overlay + native rendering + XFDF.

### Pillar 4 — Forms (AcroForms)
- **Files**: `src/pillars/4-forms/`
- **Detection**: `AcroFormParser` reads `/AcroForm` + `/Annots`; non-AcroForm scan detection via edge-clustering (Phase 4 advanced).
- **Builder**: Text, Checkbox, Radio, Dropdown, Listbox, Button, Signature, Date, Barcode.
- **Calc**: QuickJS sandbox + `AcrobatJsHostShim` for `this.getField`, `AFSimple_Calculate`, `event.value`. Calculation graph with topological sort + cycle detection.
- **Align/distribute**: left/center/right/top/middle/bottom + h-distrib + v-distrib + match width/height.
- **I/O**: XFDF, FDF.
- **Status**: detection + widget overlay + XFDF I/O shipped. QuickJS calc + advanced detection: Phase 4 build.

### Pillar 5 — Document Manipulation & Pages
- **Files**: `src/pillars/5-pages/`, `src/pillars/1-viewing/components/PageThumbnailList.tsx`
- **Operations**: reorder (dnd-kit), insert, delete (lazy), rotate (per-page override), crop (CropBox/TrimBox/BleedBox/ArtBox), split (count/size/bookmark), merge.
- **Status**: reorder/rotate/delete shipped via store + `exportCurrentDocument` (pdf-lib). Split/merge/crop UI: Phase 2.

### Pillar 6 — Security, Signatures & Redaction
- **Files**: `src/pillars/6-security/`
- **Encryption**: AES-256 PDF /R6 /V5 via WebCrypto (Phase 7 build).
- **Redaction**: marker tool ships; opaque overlay on Save now; true byte-wipe with mupdf in Phase 7.
- **Signatures**: signature capture (typed/drawn/image) + soft-cert PAdES-B-T (Phase 7). LTV deferred.
- **Status**: marker + capture UI shipped. Crypto operations Phase 7.

### Pillar 7 — Intelligent Accessibility & OCR
- **Files**: `src/pillars/7-ocr-a11y/`
- **OCR pipeline**: Tesseract worker pool → preprocess (deskew/binarize/denoise) → hOCR → invisible text layer (`Tr 3`).
- **Form field recognition**: edge-cluster on raster → propose fields with confidence.
- **Tagged PDF**: `/StructTreeRoot` builder, heading detector, reading order inference + UI, alt-text editor, table tagger, PDF/UA validator.
- **Layout cleanup**: empty page detector, whitespace normalizer.
- **Status**: panel shipped. Pipeline workers Phase 5 build.

### Pillar 8 — Production, Compliance & Batch
- **Files**: `src/pillars/8-production/`
- **Pagination engine**: `BatesNumbering`, `HeaderFooter`, `Watermark`, `Background` over a shared `TokenExpander` (page#, date, bates#).
- **Compliance**: PDF/A 1b/2b/3b, PDF/X 1a/3/4, Output Preview, Ink Manager, Overprint, Color Convert, Preflight rule engine.
- **Compare Documents**: textual diff (LCS) + visual diff (raster XOR) + side-by-side viewer.
- **Action Wizard**: JSON recipe runner.
- **Combine Files**: image/HTML/Markdown to PDF. DOCX/PPTX deferred.
- **Measure**: distance / perimeter / area with calibration.
- **Metadata**: XMP editor, Document Properties, Page Labels, Article Threads, Named Destinations.
- **Status**: scheduled Phase 8.

---

## 6. Cross-Cutting Systems

- **Undo/Redo**: `CommandBus` is the single entry. `begin(label)` opens a transaction; drag/draw operations coalesce into one commit.
- **Autosave**: debounced 5s; writes versioned blob into IndexedDB `blobs` store keyed by `(docId, version)`.
- **Crash recovery**: `recoverySessions` table; on app boot, surfaces "Resume your edits" for any session with newer history than the latest saved blob.
- **Plugin manifest**: each pillar's `manifest.ts` declares tools, panels, menu items, commands, shortcuts. `PluginRegistry` aggregates.
- **Fonts**: `FontRegistry` loads bundled Noto/Source; `FontMatcher` resolves embedded font → fallback; `Subsetter` strips to used glyphs on save.
- **Color**: ICC profile pipeline gated behind `qcms.wasm` integration (Phase 8).
- **i18n**: Lingui catalog; RTL-aware tool rail.
- **A11y of editor UI**: keyboard nav everywhere, Radix focus traps, ARIA live regions for tool changes and progress.
- **Telemetry**: opt-in, local-only by default; stack + last 50 commands snapshot on crash.
- **Memory pressure**: `workers/registry.ts` evicts non-essential workers (OCR first) when `navigator.connection.saveData` or low-memory signal.

---

## 7. Worker Architecture

| Worker | Library | Owns | Budget |
|---|---|---|---|
| render | pdfjs-dist | Page render → OffscreenCanvas → ImageBitmap | per-page bitmap; LRU evict |
| mutate | pdf-lib | Object-level mutate (small/medium docs) | full doc tree |
| mupdf | mupdf.js | Heavy ops, large docs, byte redaction, glyph extraction | WASM heap; lazy |
| ocr (pool, N=cores-1) | Tesseract.js | OCR per page | per-page raster |
| crypto | WebCrypto + node-forge | Hash, CMS sign, AES | transient |
| quickjs | QuickJS WASM | AcroForm JS sandbox | 16MB cap, 500ms interrupt |

All workers wrapped with Comlink. All messages use transferables (ArrayBuffer, OffscreenCanvas, ImageBitmap).

---

## 8. State Shape (Zustand)

Root store is composed from slice factories. Mutators are surface-level; orchestration belongs to `/core`.

| Slice | Holds |
|---|---|
| `doc` | active document handle, page order, rotation overrides, crops, deleted set, dirty flag |
| `viewport` | zoom, mode, scrollDir, currentPage, visibleRange, fit, highDpi, grid, rulers |
| `selection` | selected page/annotation/field ids, marquee state |
| `tool` | active tool, per-tool options |
| `ui` | panels visible, modal stack, toasts, theme, density |
| `annotations` | byDoc → byPage → byId map of `AnyAnnotation`, draft annotation, filter |
| `comments` | replies (per annotation), statuses |
| `forms` | fields, values, errors, dependency graph |
| `security` | redaction markers, signature requests, hasPassword |
| `ocr` | per-page job state, language, preprocessing |
| `history` | flags mirrored from `CommandBus` |

Persistence: only `ui` prefs persist via `localStorage`. Document data lives in IndexedDB (`DocumentStore`). Large temp buffers spill to OPFS.

---

## 9. Build & Dev

```bash
npm install           # install deps
npm run dev           # vite dev server on :5173 with COOP/COEP
npm run build         # tsc -b && vite build
npm run preview       # preview production build on :5174
npm test              # vitest
npm run e2e           # playwright (after `npm run e2e:install`)
npm run typecheck     # tsc --noEmit
```

**Adding a WASM module**: drop into `public/wasm/`, import via Vite's `?url`, instantiate inside the owning worker. The header policy (COOP/COEP) is already enforced in `vite.config.ts`.

**Adding a Tesseract language**: drop `.traineddata` into `public/lang/`, register the code in `OcrPanel.tsx`'s language list. Tesseract.js will lazily fetch by relative path.

---

## 10. Testing Conventions

- **Unit (Vitest)**: every module in `core/` and each pillar's pure functions (engines, parsers, exporters) has unit tests against fixtures in `tests/fixtures/pdfs/`.
- **Component (Testing Library + jsdom)**: panel and toolbar behavior.
- **Golden round-trip**: load fixture → mutate → save → re-parse → assert structural equivalence (or expected diff). Anything that touches `exportDocument` must add a golden test.
- **Visual snapshot (Playwright)**: PDF fixtures rendered at canonical zoom and compared.
- **e2e (Playwright)**: open → edit → save flows per pillar. CI uses headless Chromium with COOP/COEP.
- **Cross-reader validation (manual)**: every save path is verified in Adobe Reader DC and macOS Preview before pillar's Definition-of-Done.
- **A11y**: axe-core scan of chrome; PDF/UA validator scan of exported tagged PDFs.

---

## 11. Performance Budgets

| Metric | Target |
|---|---|
| Time to first page rendered (100MB doc) | < 2s on M-class laptop |
| Page render frame at 100% | < 50ms |
| Memory ceiling, 100MB doc | < 800MB resident |
| OCR throughput | ~1 page / 4s @ 300 DPI, English |
| Autosave write | < 500ms |
| App boot | < 1.5s |

---

## 12. PDF Specification Cheat Sheet

The implementation cites ISO 32000-2 throughout. Most-referenced sections:
- **§7.5** File structure: xref, trailer, ByteRange.
- **§12.5** Annotations: `/Annot` dict, appearance streams `/AP /N`, `/IRT`, `/State`, `/StateModel`.
- **§12.7** Interactive forms: `/AcroForm`, `/Fields`, `/FT`, field actions `/AA /K /F /V /C`.
- **§8.11** Optional Content Groups (OCGs / Layers): `/OCProperties`, `/OCG`, `/OC` dict on Form XObjects.
- **§14.7** Tagged PDF + accessibility: `/StructTreeRoot`, `/Document`, `/Sect`, `/H1..H6`, `/P`, `/L`, `/Figure`, `/Table`, `/MCID`.
- **§12.8** Encryption + signatures: `/Encrypt /R 6 /V 5`, `/Sig`, `/ByteRange`, `/Contents`, PAdES profile.

ETSI EN 319 142 (PAdES profiles), ISO 19005 (PDF/A), ISO 14289 (PDF/UA), WCAG 2.2, RFC 3161 (Timestamping).

---

## 13. Decision Log (ADRs)

- **ADR-001**: We adopt MuPDF (AGPL) for deep operations. For commercial distribution, the Artifex commercial license is purchased; a "Lite" SKU without MuPDF features can ship under MIT-only deps.
- **ADR-002**: Annotations write as **native PDF /Annot dictionaries** with appearance streams. No sidecar formats — preserves round-trip in any conformant reader.
- **ADR-003**: v1 supports **soft-cert PAdES-B-T** signing only. Hardware tokens and LTV are deferred to v2 (require native bridge / CORS proxy).
- **ADR-004**: **100MB engine routing rule** — docs ≤100MB use pdf-lib; larger docs use MuPDF. Enforced in `EngineRouter`.
- **ADR-005**: **COOP/COEP** is mandatory at the server. Without it, OCR and threaded WASM degrade.

---

## 14. Phase Roadmap

| Phase | Pillar(s) | Status |
|---|---|---|
| 0 | Foundation | ✅ shipped |
| 1 | Viewing & Navigation (1) | ✅ shipped |
| 2 | Pages (5) | ⏳ reorder/rotate/delete shipped; split/merge/crop pending |
| 3 | Annotations (3) | ✅ overlay + types + XFDF shipped |
| 4 | Forms (4) | ⏳ detection + widgets shipped; QuickJS calc + builder pending |
| 5 | OCR & A11y (7) | ⏳ panel shipped; pipeline workers pending |
| 6 | Edit text & objects (2) | ⏳ planned |
| 7 | Security (6) | ⏳ markers + capture UI shipped; crypto ops pending |
| 8 | Production / Compliance / Batch (8) | ⏳ planned |

---

## 15. Glossary

- **PAdES**: PDF Advanced Electronic Signatures (ETSI EN 319 142). Profiles B-B, B-T, B-LT, B-LTA.
- **LTV**: Long-Term Validation. Embeds OCSP+CRL in /DSS so signature stays verifiable after CA cert expires.
- **OCG**: Optional Content Group — a "layer" the user can toggle.
- **XFDF**: XML Forms Data Format (Adobe). Schema for annotations + form data interchange.
- **FDF**: Forms Data Format. Legacy binary form data interchange.
- **ToUnicode CMap**: maps PDF glyph codes back to Unicode codepoints. Essential for accurate text extraction.
- **hOCR**: HTML-based OCR output format. Tesseract emits hOCR; we parse it into glyph rects + text.
- **PDF/UA**: ISO 14289 — Universal Accessibility for PDF.
- **AcroForm**: Adobe's native interactive form format. Contrast XFA (deprecated XML-based).

---

## 16. External Spec Pointers

- ISO 32000-2 (PDF 2.0) — the spec.
- ISO 19005 — PDF/A (archival).
- ISO 14289 — PDF/UA (accessibility).
- ETSI EN 319 142 — PAdES profiles.
- WCAG 2.2 — accessibility guidelines.
- RFC 3161 — TSA timestamping.
- Tesseract API docs (https://github.com/naptha/tesseract.js).

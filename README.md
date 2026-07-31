# Pdfy

Pdfy is a browser-native, local-first PDF editor built as a client-side React SPA. The project goal is feature parity with professional desktop PDF editors while keeping user documents in the browser.

[![CI](https://github.com/Harisyam/Pdfy/actions/workflows/ci.yml/badge.svg)](https://github.com/Harisyam/Pdfy/actions/workflows/ci.yml)

## What Pdfy Does

- View PDFs with zoom, thumbnails, page navigation, text selection, and multiple view modes.
- Add native PDF annotations that round-trip as `/Annot` dictionaries.
- Detect AcroForm widgets and surface form values.
- Reorder, rotate, delete, split, merge, crop, and export documents.
- Prototype redaction, signing, OCR, accessibility, production, and compliance workflows.
- Run all document work locally in the browser, with heavy operations intended for workers.

## Current Contributor Focus

Pdfy is actively looking for real contributors in these areas:

- Accessibility fixes across panels, dialogs, and keyboard navigation.
- Unit tests for pure engines in `src/core` and `src/pillars`.
- E2E coverage for page operations, annotations, forms, and production tools.
- Documentation for local-only PDF processing and generated test fixtures.
- Small UI polish issues that improve scanability and keyboard use.

## Quick Start

```bash
npm install
npm run fixtures
npm run dev
```

Open `http://localhost:5173`.

## Verification

```bash
npm run typecheck
npm test
npm run build
npm run e2e
```

`npm run e2e` runs `npm run fixtures` first. The fixture script generates `tests/fixtures/pdfs/sample.pdf` locally so binary PDFs do not need to be committed.

## Artifact Policy

Generated `.png` screenshots and `.pdf` files are intentionally ignored and should not be committed. If a test needs a PDF, add or update a generator script instead of adding a binary fixture.

Playwright writes e2e artifacts to `test-results/` and `playwright-report/` during local and CI runs. Both directories are ignored and must never be committed.

When a screenshot helps explain a change, attach it directly to the pull request or an issue comment instead of adding the file to the repository. Use `npm run fixtures` whenever a generated PDF is needed.

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md), then look for issues labeled `good first issue` or `help wanted`.

For maintainers, the community growth plan and evidence rules live in [docs/COMMUNITY_GROWTH_PLAN.md](docs/COMMUNITY_GROWTH_PLAN.md).

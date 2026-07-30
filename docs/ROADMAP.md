# Pdfy Roadmap

This roadmap turns the eight pillars into contributor-sized work. It is intentionally practical: each item should be small enough to discuss, implement, review, and test.

## Near Term

- Stabilize generated PDF fixtures for e2e tests.
- Add missing accessibility labels and focus checks across the shell.
- Expand unit coverage for geometry, page operations, forms, annotations, and production helpers.
- Add contributor-friendly docs for local-only processing and artifact policy.
- Split large UI flows into testable pure helpers where useful.

## Pillar Work

### Viewing

- Add tests for fit-to-width and fit-to-page edge cases.
- Improve empty-state coverage for outline, attachments, and layers panels.
- Add keyboard navigation coverage for page movement and zoom.

### Editing

- Add focused tests for text run extraction and replacement.
- Improve toolbar accessibility and disabled states.
- Document image insertion constraints.

### Annotations

- Add tests for annotation selection, locking, and status transitions.
- Add XFDF import/export round-trip coverage.
- Improve review panel filtering and keyboard use.

### Forms

- Expand AcroForm parser fixtures through generated PDFs.
- Add tests for checkbox, radio, dropdown, and text-field edge cases.
- Document QuickJS calculation sandbox expectations.

### Pages

- Add e2e coverage for reorder, rotate, delete, split, merge, and crop.
- Add undo/redo coverage for page operations.
- Document generated fixtures for page-manipulation tests.

### Security

- Add tests around redaction marker behavior and save output.
- Document the difference between visual overlay redaction and byte-wipe redaction.
- Add safe failure states for encrypted or unsupported PDFs.

### OCR and Accessibility

- Add OCR panel state tests without requiring real OCR binaries.
- Improve language selector validation and labels.
- Document PDF/UA tagging goals and current limitations.

### Production

- Expand tests for token expansion, Bates numbering, header/footer, watermark, and compare workflows.
- Add generated fixtures for production recipes.
- Document compliance features that are planned versus implemented.

## Community Goals

- Keep at least 10 issues ready for external contributors.
- Keep starter issues scoped to one file or one small workflow.
- Review first-time contributor PRs quickly and kindly.
- Track real evidence in `docs/EXTERNAL_CONTRIBUTION_TRACKER.md`.

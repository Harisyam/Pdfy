# Contributing to Pdfy

Thanks for helping make Pdfy better. The project is intentionally contributor-friendly: small, focused pull requests are preferred over sweeping rewrites.

## Setup

```bash
npm install
npm run fixtures
npm run dev
```

The generated fixture lives at `tests/fixtures/pdfs/sample.pdf`. It is ignored by git. Do not commit generated PDFs or screenshots.

## Pick Work

Good starter areas:

- Add focused unit tests for pure functions under `src/core` or `src/pillars`.
- Improve labels, accessible names, keyboard focus, and empty states.
- Add docs for workflows that already exist in code.
- Add e2e coverage that uses generated fixtures.

Comment on an issue before starting so another contributor does not duplicate the work.

## Pull Request Expectations

Before opening a PR:

```bash
npm run typecheck
npm test
npm run build
```

Run `npm run e2e` for changes that affect user flows, rendering, file open/save, annotations, forms, page operations, OCR, security, or production tools.

Every PR should include:

- A clear summary of the user-visible change.
- Tests or a short explanation for why tests are not needed.
- Screenshots only as GitHub PR attachments, not committed files.
- No committed `.png` or `.pdf` artifacts.

## Code Style

- Prefer existing patterns in nearby files.
- Keep heavy PDF, OCR, crypto, and WASM work out of the main UI thread.
- Keep edits scoped to the feature or bug.
- Use native PDF concepts where the feature writes document state.
- Keep UI accessible: keyboard navigation, focus states, labels, and readable contrast matter.

## Generated Fixtures

PDF fixtures should be generated from scripts. The default fixture is created with:

```bash
npm run fixtures
```

If you need a new fixture shape, add an option or a new script under `scripts/` and document how to reproduce it.

## Conduct

Be practical, specific, and kind. Reviews should focus on the work and leave the contributor with a clear next step.

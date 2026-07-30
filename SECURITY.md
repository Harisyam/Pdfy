# Security Policy

Pdfy handles user documents locally in the browser, so security reports are taken seriously.

## Supported Versions

Security fixes target the `main` branch until formal releases begin.

## Reporting a Vulnerability

Email `harisyamm@hotmail.com` with:

- A concise description of the issue.
- Reproduction steps or a minimal proof of concept.
- Browser, OS, and commit SHA if relevant.
- Whether sensitive files were involved.

Please do not attach private or confidential PDFs. Use generated synthetic fixtures when possible.

## Scope

High-value areas include:

- PDF parsing and export behavior.
- Redaction and signature workflows.
- Client-side storage, OPFS, and IndexedDB persistence.
- Worker boundaries for OCR, crypto, QuickJS, and PDF engines.
- Unintended network access beyond documented exceptions.

## Disclosure

The maintainer will acknowledge reports as soon as practical and coordinate a fix before public disclosure.

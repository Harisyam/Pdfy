// ESLint 9 flat config.
//
// `npm run lint` has been in package.json since the project started but no
// config file ever existed, so the script failed outright with "ESLint couldn't
// find an eslint.config.js" — and CI never ran lint, so nothing surfaced it.
//
// Rules are deliberately close to the recommended sets. The point of this file
// is to make the existing script work; tightening it further is a separate
// conversation, and a wall of new errors would just get ignored.

import js from '@eslint/js';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', 'coverage/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2022,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.es2021,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,

      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // The codebase already carries `eslint-disable-next-line no-console`
      // comments at its deliberate diagnostic logging sites, so the original
      // intent was clearly for this rule to be on. Enabling it keeps those
      // directives meaningful — without it they read as unused and `--fix`
      // strips them.
      'no-console': 'warn',

      // TypeScript already reports genuine undefined identifiers, and the base
      // rule misfires on type-only names in .ts/.tsx files.
      'no-undef': 'off',
      // Superseded by the TypeScript-aware version below.
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],

      // This codebase leans on `any` at the pdf-lib / pdfjs boundary, where the
      // upstream types are incomplete. Flagging every one of those as an error
      // would bury the findings that matter.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'off',

      // `export interface Rect {}` alongside `export const Rect = {}` is valid
      // TypeScript — the two occupy different declaration spaces (type vs
      // value), which is the standard "companion object" pattern used in
      // core/geometry. Neither the base rule nor the TS one models that split,
      // and TypeScript itself already reports real redeclarations (TS2451).
      'no-redeclare': 'off',
      '@typescript-eslint/no-redeclare': 'off',

      // `cond ? a() : b()` as a statement is used deliberately in
      // exportDocument.ts. The TS-aware rule understands it; the base one
      // doesn't.
      'no-unused-expressions': 'off',
      '@typescript-eslint/no-unused-expressions': ['error', { allowTernary: true, allowShortCircuit: true }],

      // XMP metadata packets must begin with a literal U+FEFF — it's required by
      // the spec and by PDF/A conformance, so it is not stray whitespace. It
      // appears inside template literals in StructTreeBuilder and PdfAConverter.
      'no-irregular-whitespace': ['error', { skipStrings: true, skipTemplates: true }],
    },
  },
  {
    // Node scripts: different globals, and CommonJS-ish patterns are fine.
    files: ['scripts/**/*.{js,mjs}', '*.config.{js,ts}', 'vite.config.ts', 'playwright.config.ts'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
];

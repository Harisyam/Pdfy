import * as pdfjs from 'pdfjs-dist';
// Use Vite's `?url` worker import so the bundler emits the worker chunk.
// pdfjs-dist ships an ES-module worker at dist/build/pdf.worker.min.mjs
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

let configured = false;
export function ensurePdfjsWorker() {
  if (configured) return;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  configured = true;
}

export { pdfjs };

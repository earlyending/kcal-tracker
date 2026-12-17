// Copies the OCR engine (tesseract.js) and Russian language data into public/ocr/,
// so they are served from our own site, never from a CDN. Runs before `dev` and `build`.
// public/ocr/ is not committed (.gitignore): it is rebuilt from node_modules.
import { copyFileSync, mkdirSync } from 'node:fs';

const OUT = 'public/ocr';
const files: [from: string, to: string][] = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  // LSTM-only cores (we use OEM 1); the worker picks one by the browser's SIMD support
  [
    'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
    'core/tesseract-core-lstm.wasm.js',
  ],
  [
    'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
    'core/tesseract-core-simd-lstm.wasm.js',
  ],
  [
    'node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
    'core/tesseract-core-relaxedsimd-lstm.wasm.js',
  ],
  // "best_int": accurate and small (≈2.7 MB)
  [
    'node_modules/@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz',
    'lang/rus.traineddata.gz',
  ],
];

mkdirSync(`${OUT}/core`, { recursive: true });
mkdirSync(`${OUT}/lang`, { recursive: true });
for (const [from, to] of files) copyFileSync(from, `${OUT}/${to}`);
console.log(`OCR files copied to ${OUT}/ (${files.length})`);

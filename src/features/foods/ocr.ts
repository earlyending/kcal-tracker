// Text recognition (OCR) of a screenshot or a label photo, on the phone, with tesseract.js.
// All files come from our site (public/ocr/, copied by scripts/copy-ocr.ts), never from a CDN.
import { imageFileToCanvas } from '../scanner/detector';

const OCR_BASE = `${import.meta.env.BASE_URL}ocr/`;
const abs = (path: string) => new URL(`${OCR_BASE}${path}`, document.baseURI).href;

type Worker = { recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }> };
let workerPromise: Promise<Worker> | undefined;

/** First call downloads ≈7 MB (engine + Russian data); later calls work offline. */
function getWorker(onProgress?: (p: number) => void): Promise<Worker> {
  workerPromise ??= import('tesseract.js')
    .then(({ createWorker, OEM }) =>
      createWorker('rus', OEM.LSTM_ONLY, {
        workerPath: abs('worker.min.js'),
        corePath: abs('core/'),
        langPath: abs('lang/'),
        workerBlobURL: false,
        logger: (m: { status: string; progress: number }) => {
          if (m.status.startsWith('loading') || m.status.startsWith('recogniz'))
            onProgress?.(m.progress);
        },
      }),
    )
    .catch((error: unknown) => {
      workerPromise = undefined; // allow a retry (e.g. offline on first use)
      throw error;
    });
  return workerPromise;
}

/** Dark screenshots (white text on black) read better inverted; tesseract prefers dark on light. */
function invertIfDark(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4)
    sum += 0.299 * (d[i] ?? 0) + 0.587 * (d[i + 1] ?? 0) + 0.114 * (d[i + 2] ?? 0);
  if (sum / (d.length / 4) >= 110) return;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 255 - (d[i] ?? 0);
    d[i + 1] = 255 - (d[i + 1] ?? 0);
    d[i + 2] = 255 - (d[i + 2] ?? 0);
  }
  ctx.putImageData(img, 0, 0);
}

export async function recognizeImage(
  file: File,
  onProgress?: (p: number) => void,
): Promise<string> {
  const [worker, canvas] = await Promise.all([
    getWorker(onProgress),
    imageFileToCanvas(file, 2400),
  ]);
  invertIfDark(canvas);
  const { data } = await worker.recognize(canvas);
  return data.text;
}

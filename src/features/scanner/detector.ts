// Barcode reading via the `barcode-detector` ponyfill (ZXing compiled to WebAssembly).
// Safari on iOS has no native BarcodeDetector. The .wasm file is served from our own site
// (Vite `?url` import → dist/assets), never from a CDN, and is precached for offline use.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { normalizeBarcode } from '../../lib/foods/barcode';

export const PRODUCT_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const;

type Detected = { rawValue: string; format: string };
export type Detector = { detect: (source: CanvasImageSource) => Promise<Detected[]> };

let detectorPromise: Promise<Detector> | undefined;

/** Loads the library and the .wasm once (≈1 MB, cached by the service worker). */
export function getDetector(): Promise<Detector> {
  detectorPromise ??= import('barcode-detector/ponyfill')
    .then(async ({ BarcodeDetector, prepareZXingModule }) => {
      await prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) =>
            path.endsWith('.wasm') ? new URL(wasmUrl, document.baseURI).href : prefix + path,
        },
        fireImmediately: true,
      });
      return new BarcodeDetector({ formats: [...PRODUCT_FORMATS] }) as Detector;
    })
    .catch((error: unknown) => {
      detectorPromise = undefined; // allow a retry
      throw error;
    });
  return detectorPromise;
}

/** First result that is a valid product barcode (check digit OK, UPC-E expanded). */
export function pickBarcode(results: Detected[]): string | undefined {
  for (const r of results) {
    const code = normalizeBarcode(r.rawValue, r.format);
    if (code) return code;
  }
  return undefined;
}

/**
 * Camera frames: accept a code only after it was read twice in a row,
 * so a single misread frame never opens a wrong product.
 */
export class ReadConfirmer {
  private last: string | undefined;

  push(code: string | undefined): string | undefined {
    if (code === undefined) return undefined;
    if (code === this.last) return code;
    this.last = code;
    return undefined;
  }
}

/** Photos from the iPhone are 12+ MP: draw them smaller first, ZXing is faster and just as accurate. */
export async function imageFileToCanvas(file: File, maxSide = 1600): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // Safari decodes HEIC from the camera roll here
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

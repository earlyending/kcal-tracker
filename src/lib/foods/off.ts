// Open Food Facts client. See docs/DATA_SOURCES.md §1 for endpoints, limits and identification rules.
import { z } from 'zod';
import type { Nutrients } from '../db/types';

export const OFF_APP_NAME = 'KcalTrackerPersonal';
export const OFF_PRODUCT_BASE = 'https://world.openfoodfacts.org/api/v3/product/';
export const OFF_SEARCH_BASE = 'https://search.openfoodfacts.org/search';

export const OFF_PRODUCT_FIELDS = [
  'code',
  'product_name',
  'product_name_ru',
  'brands',
  'quantity',
  'serving_size',
  'serving_quantity',
  'nutriments',
  'image_front_small_url',
] as const;

export const OFF_SEARCH_FIELDS = [
  'code',
  'product_name',
  'product_name_ru',
  'brands',
  'serving_size',
  'serving_quantity',
  'nutriments',
] as const;

/** kJ → kcal, NUTRITION_MATH.md §7 */
export const KJ_PER_KCAL = 4.184;

/** Values per 100 g; `undefined` means "no data", never 0. */
export type OffNutrientsPer100g = Nutrients;

export type OffProduct = {
  code: string;
  name?: string;
  brand?: string;
  per100g: OffNutrientsPer100g;
  /** Serving from the package, e.g. { label: '1 батончик (40 g)', grams: 40 } */
  serving?: { label: string; grams: number };
  /** Net quantity as printed, e.g. "500 g" */
  quantity?: string;
};

export type OffProductResult =
  | { kind: 'found'; product: OffProduct }
  | { kind: 'not_found' }
  | { kind: 'invalid_barcode' }
  | { kind: 'rate_limited' }
  | { kind: 'error'; message: string };

export type OffSearchResult =
  | { kind: 'ok'; total: number; products: OffProduct[] }
  | { kind: 'rate_limited' }
  | { kind: 'error'; message: string };

/** EAN-8, UPC-A (12), EAN-13, GTIN-14: digits only. UPC-E is expanded by the scanner later. */
export function isValidBarcode(barcode: string): boolean {
  return /^\d{8,14}$/.test(barcode);
}

function identify(params: URLSearchParams, appVersion: string): URLSearchParams {
  params.set('app_name', OFF_APP_NAME);
  params.set('app_version', appVersion);
  return params;
}

export function offProductUrl(barcode: string, appVersion: string): string {
  const params = identify(
    new URLSearchParams({ fields: OFF_PRODUCT_FIELDS.join(',') }),
    appVersion,
  );
  return `${OFF_PRODUCT_BASE}${encodeURIComponent(barcode)}?${params.toString()}`;
}

/** Allowed Search-a-licious query parameters we use. The service rejects unknown ones with 422. */
export const OFF_SEARCH_PARAMS = ['q', 'langs', 'page_size', 'fields'] as const;

// No app_name/app_version here: Search-a-licious answers 422 "Extra inputs are not permitted".
export function offSearchUrl(query: string, pageSize = 20): string {
  const params = new URLSearchParams({
    q: query.trim(),
    langs: 'ru',
    page_size: String(pageSize),
    fields: OFF_SEARCH_FIELDS.join(','),
  } satisfies Record<(typeof OFF_SEARCH_PARAMS)[number], string>);
  return `${OFF_SEARCH_BASE}?${params.toString()}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Number from OFF (may be number or numeric string). Negative, NaN, empty → undefined. */
export function toNutrientValue(value: unknown): number | undefined {
  let n: number;
  if (typeof value === 'number') n = value;
  else if (typeof value === 'string' && value.trim() !== '') n = Number(value.replace(',', '.'));
  else return undefined;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function text(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const t = value.trim();
  return t === '' ? undefined : t;
}

/** `brands` is "A, B" in the product API and ["xx:A", ...] in Search-a-licious. */
function firstBrand(value: unknown): string | undefined {
  const raw = Array.isArray(value)
    ? value[0]
    : typeof value === 'string'
      ? value.split(',')[0]
      : undefined;
  const brand = text(raw);
  if (!brand) return undefined;
  // Search-a-licious gives tags like "xx:северодвинск-молоко": make them readable
  const tag = /^[a-z]{2}:/.exec(brand);
  if (!tag) return brand;
  const words = brand.slice(tag[0].length).replaceAll('-', ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : undefined;
}

/**
 * Upper limits per 100 g. A value above them is a data-entry error (e.g. per-package value,
 * mg typed as g) and is treated as "no data" rather than shown. Pure fat = 900 kcal.
 */
export const PLAUSIBLE_MAX_PER_100G = {
  kcal: 950,
  protein: 100,
  fat: 100,
  carbs: 100,
  fiber: 100,
  sugar: 100,
  satFat: 100,
  salt: 100,
  alcohol: 100,
} as const;

/** Sodium (g) → salt (g), DATA_SOURCES / NUTRITION_MATH: salt = sodium × 2.5 */
export const SALT_PER_SODIUM = 2.5;

function plausible(key: keyof typeof PLAUSIBLE_MAX_PER_100G, value: number | undefined) {
  return value !== undefined && value <= PLAUSIBLE_MAX_PER_100G[key] ? value : undefined;
}

export function extractNutrients(nutriments: unknown): OffNutrientsPer100g {
  if (!isRecord(nutriments)) return {};
  const get = (key: string) => toNutrientValue(nutriments[key]);
  let kcal = get('energy-kcal_100g');
  if (kcal === undefined) {
    const kj =
      get('energy-kj_100g') ??
      (nutriments['energy_unit'] === 'kJ' ? get('energy_100g') : undefined);
    if (kj !== undefined) kcal = kj / KJ_PER_KCAL;
  }
  let salt = get('salt_100g');
  if (salt === undefined) {
    const sodium = get('sodium_100g');
    if (sodium !== undefined) salt = sodium * SALT_PER_SODIUM;
  }
  const out: Nutrients = {};
  const values = {
    kcal,
    protein: get('proteins_100g'),
    fat: get('fat_100g'),
    carbs: get('carbohydrates_100g'),
    fiber: get('fiber_100g'),
    sugar: get('sugars_100g'),
    satFat: get('saturated-fat_100g'),
    salt,
    alcohol: get('alcohol_100g'),
  };
  for (const [key, value] of Object.entries(values) as [
    keyof typeof values,
    number | undefined,
  ][]) {
    const v = plausible(key, value);
    if (v !== undefined) out[key] = v;
  }
  return out;
}

/** Package serving: OFF gives serving_quantity in g (or ml) and a free-text serving_size. */
export function extractServing(raw: Record<string, unknown>): OffProduct['serving'] {
  const grams = toNutrientValue(raw['serving_quantity']);
  if (grams === undefined || grams <= 0 || grams > 2000) return undefined;
  const size = text(raw['serving_size']);
  return { label: size ? `порция: ${size}` : 'порция с упаковки', grams };
}

// Shape check: anything may be missing or of a wrong type; values are cleaned up afterwards.
const rawProductSchema = z.looseObject({
  code: z.unknown().optional(),
  product_name: z.unknown().optional(),
  product_name_ru: z.unknown().optional(),
  brands: z.unknown().optional(),
  quantity: z.unknown().optional(),
  serving_size: z.unknown().optional(),
  serving_quantity: z.unknown().optional(),
  nutriments: z.record(z.string(), z.unknown()).optional().catch(undefined),
});

export function toOffProduct(raw: unknown, fallbackCode = ''): OffProduct | undefined {
  const parsed = rawProductSchema.safeParse(raw);
  if (!parsed.success || !isRecord(raw)) return undefined;
  const p = parsed.data;
  const product: OffProduct = {
    code: text(p.code) ?? fallbackCode,
    name: text(p.product_name_ru) ?? text(p.product_name),
    brand: firstBrand(p.brands),
    per100g: extractNutrients(p.nutriments),
  };
  const serving = extractServing(raw);
  if (serving) product.serving = serving;
  const quantity = text(p.quantity);
  if (quantity) product.quantity = quantity;
  return product;
}

function isRateLimited(status: number): boolean {
  return status === 429 || status === 503;
}

export function parseOffProductResponse(
  status: number,
  body: unknown,
  barcode: string,
): OffProductResult {
  if (isRateLimited(status)) return { kind: 'rate_limited' };
  if (isRecord(body)) {
    const result = isRecord(body['result']) ? body['result'] : undefined;
    if (result?.['id'] === 'product_not_found') return { kind: 'not_found' };
    if (body['status'] === 'success' || body['status'] === 'success_with_warnings') {
      const product = toOffProduct(body['product'], barcode);
      if (product) return { kind: 'found', product };
    }
  }
  if (status === 404) return { kind: 'not_found' };
  return { kind: 'error', message: `Неожиданный ответ сервера (код ${status})` };
}

export function parseOffSearchResponse(status: number, body: unknown): OffSearchResult {
  if (isRateLimited(status)) return { kind: 'rate_limited' };
  if (status !== 200 || !isRecord(body) || !Array.isArray(body['hits'])) {
    return { kind: 'error', message: `Неожиданный ответ сервера (код ${status})` };
  }
  const products = body['hits']
    .map((hit) => toOffProduct(hit))
    .filter((p): p is OffProduct => p !== undefined);
  const total = typeof body['count'] === 'number' ? body['count'] : products.length;
  return { kind: 'ok', total, products };
}

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

// Wrapped so `fetch` is never called with a foreign `this` (Safari throws "Illegal invocation").
const defaultFetch: FetchFn = (url, init) => fetch(url, init);

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    // A timeout while reading the body must surface as a timeout, not as "bad JSON".
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw error;
    }
    return undefined;
  }
}

/** OFF servers sometimes hang; without a limit the request would spin forever. */
export const OFF_TIMEOUT_MS = 15_000;

export const OFF_TIMEOUT_MESSAGE = 'Сервер Open Food Facts не отвечает, попробуйте позже';

function networkError(error: unknown): { kind: 'error'; message: string } {
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return { kind: 'error', message: OFF_TIMEOUT_MESSAGE };
  }
  const detail = error instanceof Error ? error.message : String(error);
  return { kind: 'error', message: `Нет связи с сервером. Проверьте интернет (${detail})` };
}

export async function fetchOffProduct(
  barcode: string,
  appVersion: string,
  fetchFn: FetchFn = defaultFetch,
  timeoutMs = OFF_TIMEOUT_MS,
): Promise<OffProductResult> {
  const code = barcode.trim();
  if (!isValidBarcode(code)) return { kind: 'invalid_barcode' };
  try {
    const signal = AbortSignal.timeout(timeoutMs);
    const response = await fetchFn(offProductUrl(code, appVersion), { signal });
    return parseOffProductResponse(response.status, await readJson(response), code);
  } catch (error) {
    return networkError(error);
  }
}

export async function searchOff(
  query: string,
  fetchFn: FetchFn = defaultFetch,
  timeoutMs = OFF_TIMEOUT_MS,
): Promise<OffSearchResult> {
  try {
    const signal = AbortSignal.timeout(timeoutMs);
    const response = await fetchFn(offSearchUrl(query), { signal });
    return parseOffSearchResponse(response.status, await readJson(response));
  } catch (error) {
    return networkError(error);
  }
}

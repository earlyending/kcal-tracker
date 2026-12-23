import { describe, expect, it, vi } from 'vitest';
import {
  extractNutrients,
  fetchOffProduct,
  isValidBarcode,
  offProductUrl,
  offSearchUrl,
  OFF_SEARCH_PARAMS,
  OFF_TIMEOUT_MESSAGE,
  parseOffProductResponse,
  parseOffSearchResponse,
  searchOff,
  toNutrientValue,
} from './off';

const VERSION = '0.1.0';

describe('offProductUrl', () => {
  it('uses API v3, requests only needed fields and identifies the app', () => {
    const url = new URL(offProductUrl('3017624010701', VERSION));
    expect(url.origin + url.pathname).toBe(
      'https://world.openfoodfacts.org/api/v3/product/3017624010701',
    );
    expect(url.searchParams.get('app_name')).toBe('KcalTrackerPersonal');
    expect(url.searchParams.get('app_version')).toBe(VERSION);
    expect(url.searchParams.get('fields')?.split(',')).toContain('nutriments');
    expect(url.searchParams.get('fields')?.split(',')).toContain('product_name_ru');
  });
});

describe('offSearchUrl', () => {
  it('uses Search-a-licious with Russian language and trimmed, encoded query', () => {
    const url = new URL(offSearchUrl('  гречка ядрица '));
    expect(url.origin + url.pathname).toBe('https://search.openfoodfacts.org/search');
    expect(url.searchParams.get('q')).toBe('гречка ядрица');
    expect(url.searchParams.get('langs')).toBe('ru');
    expect(url.searchParams.get('page_size')).toBe('20');
  });

  // Regression: Search-a-licious rejects unknown parameters (app_name, app_version) with HTTP 422.
  it('sends only parameters the search service accepts', () => {
    const url = new URL(offSearchUrl('гречка'));
    expect([...url.searchParams.keys()].sort()).toEqual([...OFF_SEARCH_PARAMS].sort());
    expect(url.searchParams.has('app_name')).toBe(false);
    expect(url.searchParams.has('app_version')).toBe(false);
  });
});

describe('isValidBarcode', () => {
  it.each(['12345678', '036000291452', '3017624010701', '12345678901234'])('accepts %s', (c) =>
    expect(isValidBarcode(c)).toBe(true),
  );
  it.each(['', '1234567', '123456789012345', '30176240107O1', '3017 624010701'])(
    'rejects "%s"',
    (c) => expect(isValidBarcode(c)).toBe(false),
  );
});

describe('toNutrientValue', () => {
  it('keeps real zero as 0', () => expect(toNutrientValue(0)).toBe(0));
  it('parses numeric strings, including comma decimals', () => {
    expect(toNutrientValue('12.5')).toBe(12.5);
    expect(toNutrientValue('12,5')).toBe(12.5);
  });
  it.each([undefined, null, '', '  ', 'abc', -1, Number.NaN, Infinity, {}])(
    'treats %s as "no data"',
    (v) => expect(toNutrientValue(v)).toBeUndefined(),
  );
});

describe('extractNutrients', () => {
  it('reads kcal and macros per 100 g', () => {
    expect(
      extractNutrients({
        'energy-kcal_100g': 539,
        proteins_100g: 6.3,
        fat_100g: 30.9,
        carbohydrates_100g: 57.5,
      }),
    ).toEqual({ kcal: 539, protein: 6.3, fat: 30.9, carbs: 57.5 });
  });

  it('converts kJ to kcal when kcal is missing (NUTRITION_MATH §7)', () => {
    expect(extractNutrients({ 'energy-kj_100g': 418.4 }).kcal).toBeCloseTo(100, 10);
  });

  it('prefers kcal over kJ when both are present', () => {
    expect(extractNutrients({ 'energy-kcal_100g': 50, 'energy-kj_100g': 9999 }).kcal).toBe(50);
  });

  it('returns "no data" (undefined), not 0, for missing fields', () => {
    expect(extractNutrients({})).toEqual({
      kcal: undefined,
      protein: undefined,
      fat: undefined,
      carbs: undefined,
    });
    expect(extractNutrients(undefined)).toEqual({});
  });
});

describe('parseOffProductResponse', () => {
  const found = {
    code: '3017624010701',
    status: 'success',
    result: { id: 'product_found' },
    product: {
      code: '3017624010701',
      product_name: 'Nutella',
      product_name_ru: 'Нутелла',
      brands: 'Ferrero, Nutella',
      nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3 },
    },
  };

  it('returns the product with Russian name and first brand', () => {
    const r = parseOffProductResponse(200, found, '3017624010701');
    expect(r).toEqual({
      kind: 'found',
      product: {
        code: '3017624010701',
        name: 'Нутелла',
        brand: 'Ferrero',
        per100g: { kcal: 539, protein: 6.3, fat: undefined, carbs: undefined },
      },
    });
  });

  it('falls back to product_name and to the requested barcode', () => {
    const r = parseOffProductResponse(
      200,
      { status: 'success', product: { product_name: 'Nutella', product_name_ru: ' ' } },
      '3017624010701',
    );
    expect(r.kind === 'found' && r.product).toMatchObject({
      code: '3017624010701',
      name: 'Nutella',
      brand: undefined,
    });
  });

  it('recognises product_not_found (real v3 shape)', () => {
    const body = {
      code: '00000017',
      status: 'failure',
      result: { id: 'product_not_found', name: 'Product not found' },
      errors: [{ message: { id: 'product_not_found' } }],
    };
    expect(parseOffProductResponse(404, body, '00000017')).toEqual({ kind: 'not_found' });
    expect(parseOffProductResponse(200, body, '00000017')).toEqual({ kind: 'not_found' });
  });

  it.each([429, 503])('reports rate limit on HTTP %i', (status) => {
    expect(parseOffProductResponse(status, undefined, '1')).toEqual({ kind: 'rate_limited' });
  });

  it('reports unexpected answers as errors', () => {
    expect(parseOffProductResponse(500, '<html>', '1').kind).toBe('error');
  });
});

describe('parseOffSearchResponse', () => {
  it('maps hits and strips language prefix from brands', () => {
    const r = parseOffSearchResponse(200, {
      count: 56,
      hits: [{ code: '4601916008102', product_name: 'Гречка', brands: ['xx:Мистраль'] }, 'garbage'],
    });
    expect(r).toEqual({
      kind: 'ok',
      total: 56,
      products: [{ code: '4601916008102', name: 'Гречка', brand: 'Мистраль', per100g: {} }],
    });
  });

  it('handles an empty result', () => {
    expect(parseOffSearchResponse(200, { hits: [] })).toEqual({
      kind: 'ok',
      total: 0,
      products: [],
    });
  });

  it('reports rate limit and errors', () => {
    expect(parseOffSearchResponse(429, {})).toEqual({ kind: 'rate_limited' });
    expect(parseOffSearchResponse(200, { nope: true }).kind).toBe('error');
  });
});

describe('fetchOffProduct / searchOff', () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve(new Response(JSON.stringify(body), { status }));

  it('does not call the network for an invalid barcode', async () => {
    const fetchFn = vi.fn();
    expect(await fetchOffProduct('12ab', VERSION, fetchFn)).toEqual({ kind: 'invalid_barcode' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('fetches the product URL and parses the answer', async () => {
    const fetchFn = vi.fn(() =>
      json(200, { status: 'success', product: { code: '12345678', product_name: 'X' } }),
    );
    const r = await fetchOffProduct(' 12345678 ', VERSION, fetchFn);
    expect(fetchFn).toHaveBeenCalledWith(offProductUrl('12345678', VERSION), {
      signal: expect.any(AbortSignal),
    });
    expect(r.kind).toBe('found');
  });

  it('fetches the search URL without app_name and parses the answer', async () => {
    const fetchFn = vi.fn(() =>
      json(200, { count: 1, hits: [{ code: '1', product_name: 'Гречка' }] }),
    );
    const r = await searchOff('гречка', fetchFn);
    expect(fetchFn).toHaveBeenCalledWith(offSearchUrl('гречка'), {
      signal: expect.any(AbortSignal),
    });
    expect(r).toMatchObject({ kind: 'ok', total: 1 });
  });

  // A server that never answers: the request is aborted and the user sees a clear message.
  it('gives up on a hanging server after the timeout', async () => {
    const hang = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      });
    expect(await fetchOffProduct('12345678', VERSION, hang, 20)).toEqual({
      kind: 'error',
      message: OFF_TIMEOUT_MESSAGE,
    });
    expect(await searchOff('гречка', hang, 20)).toEqual({
      kind: 'error',
      message: OFF_TIMEOUT_MESSAGE,
    });
  });

  it('turns network failures into a readable error', async () => {
    const fetchFn = vi.fn(() => Promise.reject(new TypeError('Load failed')));
    expect(await fetchOffProduct('12345678', VERSION, fetchFn)).toEqual({
      kind: 'error',
      message: 'Нет связи с сервером. Проверьте интернет (Load failed)',
    });
    expect(await searchOff('гречка', fetchFn)).toMatchObject({ kind: 'error' });
  });

  it('handles a non-JSON body', async () => {
    const fetchFn = vi.fn(() =>
      Promise.resolve(new Response('<html>busy</html>', { status: 503 })),
    );
    expect(await fetchOffProduct('12345678', VERSION, fetchFn)).toEqual({ kind: 'rate_limited' });
  });
});

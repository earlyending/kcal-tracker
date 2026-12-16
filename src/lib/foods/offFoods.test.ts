import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TrackerDB } from '../db/db';
import {
  customFoodFrom,
  draftFromNutrients,
  emptyCustomDraft,
  validateCustomFood,
  type CustomFoodDraft,
} from './customFood';
import { extractNutrients, toOffProduct } from './off';
import {
  OFFLINE_MESSAGE,
  RATE_LIMIT_MESSAGE,
  lookupBarcode,
  offProductToFood,
  saveOffFood,
  searchOffFoods,
} from './offFoods';
import { RateLimiter } from './rateLimit';

let db: TrackerDB;
let n = 0;
beforeEach(() => {
  db = new TrackerDB(`off-foods-test-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

// Shape of a real OFF v3 answer (fields trimmed)
const nutellaBody = {
  code: '3017624010701',
  status: 'success',
  result: { id: 'product_found' },
  product: {
    code: '3017624010701',
    product_name: 'Nutella',
    brands: 'Ferrero',
    serving_size: '15 g',
    serving_quantity: 15,
    quantity: '400 g',
    nutriments: {
      'energy-kcal_100g': 539,
      proteins_100g: 6.3,
      fat_100g: 30.9,
      carbohydrates_100g: 57.5,
      sugars_100g: 56.3,
      'saturated-fat_100g': 10.6,
      salt_100g: 0.107,
    },
  },
};
const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const unlimited = () => new RateLimiter(1000, 60_000);

describe('OFF parsing additions', () => {
  it('reads all nutrients and the package serving', () => {
    const p = toOffProduct(nutellaBody.product);
    expect(p?.per100g).toEqual({
      kcal: 539,
      protein: 6.3,
      fat: 30.9,
      carbs: 57.5,
      sugar: 56.3,
      satFat: 10.6,
      salt: 0.107,
    });
    expect(p?.serving).toEqual({ label: 'порция: 15 g', grams: 15 });
    expect(p?.quantity).toBe('400 g');
  });

  it('sodium → salt ×2.5 when salt is missing; kJ-only energy', () => {
    const n = extractNutrients({ sodium_100g: 0.4, 'energy-kj_100g': 418.4 });
    expect(n.salt).toBe(1);
    expect(n.kcal).toBeCloseTo(100, 10);
    expect(extractNutrients({ energy_100g: 836.8, energy_unit: 'kJ' }).kcal).toBeCloseTo(200, 10);
  });

  it('drops impossible values as «no data»', () => {
    expect(
      extractNutrients({
        'energy-kcal_100g': 2500,
        proteins_100g: 150,
        fat_100g: 3,
        sugars_100g: -1,
      }),
    ).toEqual({ fat: 3 });
  });

  it('makes brand tags from search readable', () => {
    expect(toOffProduct({ code: '1', brands: ['xx:северодвинск-молоко', 'xx:other'] })?.brand).toBe(
      'Северодвинск молоко',
    );
  });

  it('ignores a wrong serving and wrong field types', () => {
    const p = toOffProduct({ code: '1', serving_quantity: 0, nutriments: 'oops', product_name: 5 });
    expect(p).toEqual({ code: '1', name: undefined, brand: undefined, per100g: {} });
  });
});

describe('offProductToFood', () => {
  it('converts with brand as alias and a quality flag', () => {
    const p = toOffProduct(nutellaBody.product);
    const food = p && offProductToFood(p, 5);
    expect(food).toMatchObject({
      id: 'off-3017624010701',
      source: 'off',
      barcode: '3017624010701',
      brand: 'Ferrero',
      aliases: ['Ferrero'],
      servings: [{ label: 'порция: 15 g', grams: 15 }],
      qualityFlag: 'ok', // 4×6.3 + 9×30.9 + 4×57.5 = 533 vs 539
      updatedAt: 5,
    });
  });
  it('no energy → cannot be added', () => {
    expect(offProductToFood({ code: '1', per100g: { protein: 5 } })).toBeUndefined();
  });
});

describe('lookupBarcode', () => {
  const deps = (fetchFn: ReturnType<typeof vi.fn>, extra = {}) => ({
    appVersion: 't',
    fetchFn: fetchFn as never,
    limiter: unlimited(),
    online: true,
    ...extra,
  });

  it('fetches once, then answers from the phone without network', async () => {
    const fetchFn = vi.fn(() => json(nutellaBody));
    const first = await lookupBarcode(db, '3017624010701', deps(fetchFn));
    expect(first).toMatchObject({ kind: 'found', cached: false, food: { name: 'Nutella' } });
    const second = await lookupBarcode(db, '3017624010701', deps(fetchFn, { online: false }));
    expect(second).toMatchObject({ kind: 'found', cached: true, food: { name: 'Nutella' } });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('finds a cached UPC-A product by its EAN-13 form', async () => {
    await db.foods.put({
      id: 'x',
      source: 'off',
      barcode: '042100005264',
      name: 'Sprite',
      per100g: { kcal: 40 },
      servings: [],
      updatedAt: 0,
    });
    const r = await lookupBarcode(db, '0042100005264', deps(vi.fn(), { online: false }));
    expect(r.kind === 'found' && r.food.name).toBe('Sprite');
  });

  it('own product with the same barcode wins over the OFF copy', async () => {
    await db.foods.bulkPut([
      {
        id: 'off-1',
        source: 'off',
        barcode: '3017624010701',
        name: 'OFF',
        per100g: {},
        servings: [],
        updatedAt: 0,
      },
      {
        id: 'my',
        source: 'custom',
        barcode: '3017624010701',
        name: 'Моё',
        per100g: {},
        servings: [],
        updatedAt: 0,
      },
    ]);
    const r = await lookupBarcode(db, '3017624010701', deps(vi.fn()));
    expect(r.kind === 'found' && r.food.name).toBe('Моё');
  });

  it('not found / no energy / offline / rate limit', async () => {
    const notFound = { status: 'failure', result: { id: 'product_not_found' } };
    expect(
      await lookupBarcode(db, '4601674085292', deps(vi.fn(() => json(notFound, 404)))),
    ).toEqual({
      kind: 'not_found',
    });

    const noEnergy = {
      status: 'success',
      product: { code: '4601674085292', product_name: 'Кетчуп', nutriments: { proteins_100g: 1 } },
    };
    const r = await lookupBarcode(db, '4601674085292', deps(vi.fn(() => json(noEnergy))));
    expect(r).toMatchObject({
      kind: 'no_energy',
      product: { name: 'Кетчуп', per100g: { protein: 1 } },
    });
    expect(await db.foods.count()).toBe(0); // nothing half-baked is saved

    expect(await lookupBarcode(db, '4601674085292', deps(vi.fn(), { online: false }))).toEqual({
      kind: 'error',
      message: OFFLINE_MESSAGE,
    });
    const fetchFn = vi.fn();
    expect(
      await lookupBarcode(
        db,
        '4601674085292',
        deps(fetchFn, { limiter: new RateLimiter(0, 60_000) }),
      ),
    ).toEqual({ kind: 'error', message: RATE_LIMIT_MESSAGE });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(await lookupBarcode(db, '4601674085292', deps(vi.fn(() => json({}, 429))))).toEqual({
      kind: 'error',
      message: RATE_LIMIT_MESSAGE,
    });
  });

  it('refreshing keeps favourite and recently used', async () => {
    const p = toOffProduct(nutellaBody.product);
    const food = p && offProductToFood(p);
    if (!food) throw new Error('no food');
    await db.foods.put({ ...food, favorite: true, lastUsedAt: 7, name: 'old' });
    const saved = await saveOffFood(db, food);
    expect(saved).toMatchObject({ name: 'Nutella', favorite: true, lastUsedAt: 7 });
  });
});

describe('searchOffFoods', () => {
  it('respects offline and the 10/min limit', async () => {
    expect(await searchOffFoods('йогурт', { online: false })).toEqual({
      kind: 'error',
      message: OFFLINE_MESSAGE,
    });
    const limiter = new RateLimiter(1, 60_000);
    const fetchFn = vi.fn(() => json({ hits: [], count: 0 }));
    expect(
      (await searchOffFoods('йогурт', { online: true, limiter, fetchFn: fetchFn as never })).kind,
    ).toBe('ok');
    expect(
      await searchOffFoods('йогурт', { online: true, limiter, fetchFn: fetchFn as never }),
    ).toEqual({
      kind: 'error',
      message: RATE_LIMIT_MESSAGE,
    });
  });
});

describe('RateLimiter', () => {
  it('allows `limit` calls per window, then waits until the oldest expires', () => {
    let t = 0;
    const l = new RateLimiter(2, 60_000, () => t);
    expect(l.tryTake()).toBe(true);
    t = 10_000;
    expect(l.tryTake()).toBe(true);
    expect(l.tryTake()).toBe(false);
    expect(l.waitMs()).toBe(50_000);
    t = 60_000;
    expect(l.tryTake()).toBe(true);
  });
});

describe('custom food form', () => {
  const draft = (
    values: Partial<CustomFoodDraft['values']>,
    extra: Partial<CustomFoodDraft> = {},
  ) => ({
    ...emptyCustomDraft(),
    name: 'Сырок',
    ...extra,
    values: { ...emptyCustomDraft().values, ...values },
  });

  it('valid: comma decimals, empty = no data, real 0 kept', () => {
    const r = validateCustomFood(draft({ kcal: '407', protein: '8,5', fat: '26', carbs: '0' }));
    expect(r).toEqual({
      ok: true,
      name: 'Сырок',
      per100g: { kcal: 407, protein: 8.5, fat: 26, carbs: 0 },
    });
  });

  it('requires name and kcal, rejects junk, negatives and impossible values', () => {
    const r = validateCustomFood(draft({ protein: '-1', fat: 'abc', sugar: '120' }, { name: ' ' }));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual({
      name: 'Укажите название',
      kcal: 'Укажите калории',
      protein: 'Введите число не меньше 0',
      fat: 'Введите число не меньше 0',
      sugar: 'Не больше 100 на 100 г',
    });
  });

  it('P + F + C over 100 g is rejected', () => {
    const r = validateCustomFood(draft({ kcal: '500', protein: '50', fat: '30', carbs: '30' }));
    expect(r.ok === false && r.errors.carbs).toMatch(/больше 100/);
  });

  it('barcode must have a valid check digit', () => {
    expect(validateCustomFood(draft({ kcal: '1' }, { barcode: '3017624010702' })).ok).toBe(false);
    const ok = validateCustomFood(draft({ kcal: '1' }, { barcode: '3017624010701', brand: ' Б ' }));
    expect(ok.ok && customFoodFrom(ok, 'id', 3)).toMatchObject({
      id: 'id',
      source: 'custom',
      barcode: '3017624010701',
      brand: 'Б',
      aliases: ['Б'],
      updatedAt: 3,
    });
  });

  it('prefill uses only known values', () => {
    const d = draftFromNutrients(
      emptyCustomDraft('4601674085292'),
      { protein: 1.234, fat: 0 },
      'Кетчуп',
    );
    expect(d).toMatchObject({ name: 'Кетчуп', barcode: '4601674085292' });
    expect(d.values).toMatchObject({ kcal: '', protein: '1,23', fat: '0' });
  });
});

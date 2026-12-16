// Open Food Facts products ↔ our Food table: conversion, barcode lookup with an offline cache.
import type { TrackerDB } from '../db/db';
import type { Food, Serving } from '../db/types';
import { qualityFlag } from '../nutrition/entries';
import { barcodeVariants } from './barcode';
import { fetchOffProduct, searchOff, type OffProduct, type OffSearchResult } from './off';
import { offProductLimiter, offSearchLimiter, type RateLimiter } from './rateLimit';

export const offFoodId = (code: string) => `off-${code}`;

export const RATE_LIMIT_MESSAGE = 'Слишком много запросов к Open Food Facts. Подождите минуту.';
export const OFFLINE_MESSAGE =
  'Нет интернета. Магазинные товары, которых ещё нет на телефоне, ищутся только онлайн.';

/** A product can be added only if its energy is known (kcal or kJ). */
export function offProductToFood(p: OffProduct, now = Date.now()): Food | undefined {
  if (p.per100g.kcal === undefined || !p.code) return undefined;
  const servings: Serving[] = p.serving ? [p.serving] : [];
  const food: Food = {
    id: offFoodId(p.code),
    source: 'off',
    sourceId: p.code,
    barcode: p.code,
    name: p.name ?? `Товар ${p.code}`,
    aliases: p.brand ? [p.brand] : [],
    per100g: p.per100g,
    servings,
    qualityFlag: qualityFlag(p.per100g),
    updatedAt: now,
  };
  if (p.brand) food.brand = p.brand;
  return food;
}

/** Saves (or refreshes) an OFF product, keeping favourite / recently used marks. */
export async function saveOffFood(db: TrackerDB, food: Food): Promise<Food> {
  return db.transaction('rw', db.foods, async () => {
    const old = await db.foods.get(food.id);
    const next: Food = { ...food };
    if (old?.favorite) next.favorite = true;
    if (old?.lastUsedAt !== undefined) next.lastUsedAt = old.lastUsedAt;
    await db.foods.put(next);
    return next;
  });
}

/** Any food on the phone with this barcode (own products first, then OFF cache). */
export async function findLocalByBarcode(db: TrackerDB, code: string): Promise<Food | undefined> {
  const found = await db.foods.where('barcode').anyOf(barcodeVariants(code)).toArray();
  return found.find((f) => f.source === 'custom') ?? found[0];
}

export type LookupResult =
  | { kind: 'found'; food: Food; cached: boolean }
  | { kind: 'no_energy'; product: OffProduct }
  | { kind: 'not_found' }
  | { kind: 'error'; message: string };

type Deps = {
  appVersion: string;
  fetchFn?: Parameters<typeof fetchOffProduct>[2];
  limiter?: RateLimiter;
  online?: boolean;
};

/** Phone first (works offline), then Open Food Facts. A found product is cached on the phone. */
export async function lookupBarcode(
  db: TrackerDB,
  code: string,
  deps: Deps,
): Promise<LookupResult> {
  const local = await findLocalByBarcode(db, code);
  if (local) return { kind: 'found', food: local, cached: true };
  return fetchAndCache(db, code, deps);
}

/** Asks OFF and saves the product. Also used to refresh a cached product in the background. */
export async function fetchAndCache(
  db: TrackerDB,
  code: string,
  deps: Deps,
): Promise<LookupResult> {
  const online = deps.online ?? navigator.onLine;
  if (!online) return { kind: 'error', message: OFFLINE_MESSAGE };
  const limiter = deps.limiter ?? offProductLimiter;
  if (!limiter.tryTake()) return { kind: 'error', message: RATE_LIMIT_MESSAGE };
  const result = await fetchOffProduct(code, deps.appVersion, deps.fetchFn);
  switch (result.kind) {
    case 'found': {
      const food = offProductToFood(result.product);
      if (!food) return { kind: 'no_energy', product: result.product };
      return { kind: 'found', food: await saveOffFood(db, food), cached: false };
    }
    case 'not_found':
    case 'invalid_barcode':
      return { kind: 'not_found' };
    case 'rate_limited':
      return { kind: 'error', message: RATE_LIMIT_MESSAGE };
    case 'error':
      return { kind: 'error', message: result.message };
  }
}

/** Name search in OFF, only on the user's tap (OFF forbids search-as-you-type). */
export async function searchOffFoods(
  query: string,
  deps: { fetchFn?: Parameters<typeof searchOff>[1]; limiter?: RateLimiter; online?: boolean } = {},
): Promise<OffSearchResult> {
  if (!(deps.online ?? navigator.onLine)) return { kind: 'error', message: OFFLINE_MESSAGE };
  if (!(deps.limiter ?? offSearchLimiter).tryTake())
    return { kind: 'error', message: RATE_LIMIT_MESSAGE };
  return searchOff(query, deps.fetchFn);
}

// Local food search: normalisation + word-prefix matching, no external library.
import type { Food } from '../db/types';

/** Lower case, ё→е, punctuation → spaces, collapsed spaces. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const words = (text: string) => normalize(text).split(' ').filter(Boolean);

/** Every query word must be the start of some word in the text. */
function matchesAll(queryWords: string[], textWords: string[]): boolean {
  return queryWords.every((q) => textWords.some((w) => w.startsWith(q)));
}

/** 0 = no match; higher = better. */
export function matchScore(food: Pick<Food, 'name' | 'aliases'>, query: string): number {
  const q = normalize(query);
  if (!q) return 0;
  const qWords = q.split(' ');
  const name = normalize(food.name);
  if (name === q) return 100;
  const aliases = (food.aliases ?? []).map(normalize);
  if (aliases.includes(q)) return 90;
  if (name.startsWith(q)) return 80;
  if (matchesAll(qWords, name.split(' '))) return 60;
  if (aliases.some((a) => a.startsWith(q))) return 50;
  if (aliases.some((a) => matchesAll(qWords, a.split(' ')))) return 40;
  // words spread across name and aliases
  const all = [...words(food.name), ...aliases.flatMap((a) => a.split(' '))];
  return matchesAll(qWords, all) ? 20 : 0;
}

/**
 * Search order: favourites → recently used → best match → shorter name.
 * Empty query returns nothing (the UI shows favourites and recents instead).
 */
export function searchFoods(foods: Food[], query: string, limit = 50): Food[] {
  const scored = foods
    .map((food) => ({ food, score: matchScore(food, query) }))
    .filter((x) => x.score > 0);
  scored.sort(
    (a, b) =>
      Number(Boolean(b.food.favorite)) - Number(Boolean(a.food.favorite)) ||
      Number(Boolean(b.food.lastUsedAt)) - Number(Boolean(a.food.lastUsedAt)) ||
      b.score - a.score ||
      (b.food.lastUsedAt ?? 0) - (a.food.lastUsedAt ?? 0) ||
      a.food.name.length - b.food.name.length ||
      a.food.name.localeCompare(b.food.name, 'ru'),
  );
  return scored.slice(0, limit).map((x) => x.food);
}

export const RECENT_LIMIT = 30;

export function recentFoods(foods: Food[], limit = RECENT_LIMIT): Food[] {
  return foods
    .filter((f) => f.lastUsedAt !== undefined)
    .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))
    .slice(0, limit);
}

export function favoriteFoods(foods: Food[]): Food[] {
  return foods.filter((f) => f.favorite).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

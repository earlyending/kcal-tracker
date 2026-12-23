import { describe, expect, it } from 'vitest';
import type { Food } from '../db/types';
import {
  favoriteFoods,
  matchScore,
  nameFromQuery,
  normalize,
  recentFoods,
  searchFoods,
  shorterQuery,
} from './search';

const food = (name: string, extra: Partial<Food> = {}): Food => ({
  id: name,
  source: 'local',
  name,
  aliases: [],
  per100g: {},
  servings: [],
  updatedAt: 0,
  ...extra,
});

const base = [
  food('Гречка (крупа, сухая)', { aliases: ['гречневая крупа', 'ядрица'] }),
  food('Гречка варёная', { aliases: ['гречневая каша'] }),
  food('Свёкла варёная', { aliases: ['свекла'] }),
  food('Куриная грудка сырая (филе)', { aliases: ['курица', 'филе курицы'] }),
  food('Курица целая запечённая', { aliases: ['курица гриль'] }),
  food('Молоко 3,2%', { aliases: ['молоко'] }),
  food('Молоко 1%', { aliases: ['молоко'] }),
];

describe('normalize', () => {
  it('lower case, ё → е, punctuation removed', () => {
    expect(normalize('  Свёкла, ВАРЁНАЯ! ')).toBe('свекла вареная');
    expect(normalize('Молоко 3,2%')).toBe('молоко 3 2');
  });
});

describe('matchScore', () => {
  it('ranks exact > alias > prefix > words', () => {
    expect(matchScore(base[1] as Food, 'гречка варёная')).toBe(100);
    expect(matchScore(base[0] as Food, 'ядрица')).toBe(90);
    expect(matchScore(base[0] as Food, 'греч')).toBe(80);
    expect(matchScore(base[0] as Food, 'крупа греч')).toBe(60);
    expect(matchScore(base[0] as Food, 'макароны')).toBe(0);
  });
  it('mixes name and alias words', () => {
    expect(matchScore(base[3] as Food, 'курица сырая')).toBe(20);
  });
});

describe('searchFoods', () => {
  it('finds both dry and cooked buckwheat, ё and е are the same', () => {
    expect(searchFoods(base, 'гречка').map((f) => f.name)).toEqual([
      'Гречка варёная',
      'Гречка (крупа, сухая)',
    ]);
    expect(searchFoods(base, 'свекла')).toHaveLength(1);
    expect(searchFoods(base, 'СВЁКЛА')).toHaveLength(1);
  });

  it('puts favourites first, then recently used', () => {
    const foods = [
      food('Молоко 3,2%', { aliases: ['молоко'] }),
      food('Молоко 1%', { aliases: ['молоко'], lastUsedAt: 10 }),
      food('Молоко обезжиренное', { aliases: ['молоко'], favorite: true }),
    ];
    expect(searchFoods(foods, 'молоко').map((f) => f.name)).toEqual([
      'Молоко обезжиренное',
      'Молоко 1%',
      'Молоко 3,2%',
    ]);
  });

  it('empty or junk query returns nothing', () => {
    expect(searchFoods(base, '')).toEqual([]);
    expect(searchFoods(base, ' ,. ')).toEqual([]);
  });

  it('respects the limit', () => {
    expect(searchFoods(base, 'молоко', 1)).toHaveLength(1);
  });
});

describe('recent and favourites', () => {
  it('recent: newest first, max 30', () => {
    const many = Array.from({ length: 40 }, (_, i) => food(`f${i}`, { lastUsedAt: i }));
    const r = recentFoods([...many, food('never')]);
    expect(r).toHaveLength(30);
    expect(r[0]?.name).toBe('f39');
  });
  it('favourites sorted by name', () => {
    const f = favoriteFoods([
      food('Б', { favorite: true }),
      food('А', { favorite: true }),
      food('В'),
    ]);
    expect(f.map((x) => x.name)).toEqual(['А', 'Б']);
  });
});

describe('nothing found', () => {
  it('a shorter word is offered only if it finds something', () => {
    expect(searchFoods(base, 'гречка с грибами')).toEqual([]);
    expect(shorterQuery(base, 'Гречка с грибами')).toBe('гречка');
    expect(shorterQuery(base, 'гречишная')).toBe('греч');
    expect(shorterQuery(base, 'хачапури')).toBeUndefined();
    expect(shorterQuery(base, '4600000')).toBeUndefined();
    expect(shorterQuery(base, ' ')).toBeUndefined();
  });

  it('the typed word becomes a name', () => {
    expect(nameFromQuery('  сырники  с изюмом ')).toBe('Сырники с изюмом');
    expect(nameFromQuery('')).toBe('');
  });
});

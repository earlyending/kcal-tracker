import { describe, expect, it } from 'vitest';
import { normalizeLabelText, parseLabelText } from './labelParse';

describe('normalizeLabelText', () => {
  it('fixes OCR slips inside numbers only', () => {
    expect(normalizeLabelText('Белки 1О,5 г\nЖиры 2,О')).toBe('белки 10,5 г\nжиры 2,0');
    expect(normalizeLabelText('Обед')).toBe('обед'); // letters stay letters
  });
});

describe('parseLabelText', () => {
  it('shop app columns: numbers above labels', () => {
    const text = `Пищевая ценность на 100 г
6,8      4,5      12,3      120
белки, г   жиры, г   углеводы, г   ккал`;
    expect(parseLabelText(text)).toEqual({
      values: { protein: 6.8, fat: 4.5, carbs: 12.3, kcal: 120 },
      basis: '100g',
    });
  });

  it('real tesseract.js 7 output of a rendered shop-app screenshot (2026-12-17)', () => {
    const ocr =
      'Пищевая ценность на 100 г\n\n6,8 4,5 12,3 120\nбелки, г жиры, г углеводы, г ккал\nСрок годности 5 суток\n';
    expect(parseLabelText(ocr)).toEqual({
      values: { protein: 6.8, fat: 4.5, carbs: 12.3, kcal: 120 },
      basis: '100g',
    });
  });

  it('columns: labels above numbers', () => {
    const text = `ккал белки жиры углеводы\n250 15 10 25`;
    expect(parseLabelText(text).values).toEqual({ kcal: 250, protein: 15, fat: 10, carbs: 25 });
  });

  it('classic label, one value per line, kJ and kcal', () => {
    const text = `Пищевая ценность в 100 г продукта:
Белки — 3,2 г
Жиры — 2,5 г, в т.ч. насыщенные жиры 1,6 г
Углеводы — 4,7 г, в т.ч. сахара 4,7 г
Пищевые волокна 0,5 г
Соль 0,1 г
Энергетическая ценность 230 кДж / 55 ккал`;
    expect(parseLabelText(text)).toEqual({
      values: { protein: 3.2, fat: 2.5, carbs: 4.7, sugar: 4.7, fiber: 0.5, salt: 0.1, kcal: 55 },
      basis: '100g',
    });
  });

  it('one-line description pasted from a website', () => {
    const text =
      'Пищевая ценность на 100 г: белки 9 г, жиры 7,1 г, углеводы 18,4 г. Энергетическая ценность (калорийность) 175 ккал';
    expect(parseLabelText(text).values).toEqual({ protein: 9, fat: 7.1, carbs: 18.4, kcal: 175 });
  });

  it('per portion with weight', () => {
    const r = parseLabelText('На порцию (250 г): 310 ккал, белки 18 г, жиры 12 г, углеводы 30 г');
    expect(r).toEqual({
      values: { kcal: 310, protein: 18, fat: 12, carbs: 30 },
      basis: 'portion',
      portionGrams: 250,
    });
  });

  it('Б/Ж/У shorthand', () => {
    expect(parseLabelText('Б/Ж/У: 12/5,5/40 · 260 ккал').values).toEqual({
      protein: 12,
      fat: 5.5,
      carbs: 40,
      kcal: 260,
    });
  });

  it('kJ only → kcal (÷ 4,184)', () => {
    const r = parseLabelText('Энергия 836,8 кДж\nБелки 5 г');
    expect(r.values).toEqual({ kcal: 200, protein: 5 });
    expect(r.kcalFromKj).toBe(true);
  });

  it('label at line end, number on the next line', () => {
    expect(parseLabelText('Белки\n7,2\nЖиры\n3').values).toEqual({ protein: 7.2, fat: 3 });
  });

  it('English label', () => {
    expect(
      parseLabelText(
        'Nutrition per 100 g\nEnergy 1046 kJ / 250 kcal\nFat 9 g\nof which saturates 2 g\nCarbohydrate 30 g\nProtein 11 g',
      ).values,
    ).toEqual({ kcal: 250, fat: 9, carbs: 30, protein: 11 });
  });

  it('nothing useful → empty, never zeros', () => {
    expect(parseLabelText('Состав: творог, сахар, ваниль. Хранить при +2…+6 °C')).toEqual({
      values: {},
    });
    expect(parseLabelText('')).toEqual({ values: {} });
  });
});

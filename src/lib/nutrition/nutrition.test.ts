import { describe, expect, it } from 'vitest';
import { ageInYears } from './age';
import {
  bmr,
  dailyDelta,
  effectiveRate,
  kcalWarnings,
  maxLossRate,
  rawTargetKcal,
  roundTargetKcal,
  tdee,
} from './energy';
import { defaultProteinGPerKg, fiberTarget, macros } from './macros';
import { computeNorms, validateProfileInput } from './norms';
import type { Profile } from './types';

// Examples are taken verbatim from docs/NUTRITION_MATH.md.

describe('§1 BMR (Mifflin — St Jeor)', () => {
  it('man, 30 y, 180 cm, 80 kg → 1780 kcal', () => {
    expect(bmr('male', 80, 180, 30)).toBe(1780);
  });
  it('woman, 25 y, 165 cm, 60 kg → 1345.25 kcal', () => {
    expect(bmr('female', 60, 165, 25)).toBe(1345.25);
  });
});

describe('§2 TDEE', () => {
  it('1780 × 1.55 = 2759', () => {
    expect(tdee(1780, 'moderate')).toBeCloseTo(2759, 10);
  });
  it.each([
    ['sedentary', 1.2],
    ['light', 1.375],
    ['moderate', 1.55],
    ['active', 1.725],
    ['very_active', 1.9],
  ] as const)('%s uses factor %f', (activity, factor) => {
    expect(tdee(1000, activity)).toBeCloseTo(1000 * factor, 10);
  });
});

describe('§3 target calories', () => {
  it('0.5 kg/week → 550 kcal/day', () => {
    expect(dailyDelta(0.5)).toBe(550);
  });
  it('TDEE 2759, lose 0.5 → 2209 → rounded to 2210', () => {
    const raw = rawTargetKcal(2759, 'lose', 0.5);
    expect(raw).toBe(2209);
    expect(roundTargetKcal(raw)).toBe(2210);
  });
  it('gain adds the delta, maintain keeps TDEE', () => {
    expect(rawTargetKcal(2759, 'gain', 0.25)).toBe(3034);
    expect(rawTargetKcal(2759, 'maintain', 0.5)).toBe(2759);
  });
  it('rounds to 10 kcal', () => {
    expect(roundTargetKcal(2204.9)).toBe(2200);
    expect(roundTargetKcal(2205)).toBe(2210);
    expect(roundTargetKcal(0)).toBe(0);
  });

  describe('safe rate', () => {
    it('keeps a normal loss rate', () => expect(effectiveRate('lose', 0.5, 80)).toBe(0.5));
    it('caps loss at 1.0 kg/week', () => expect(effectiveRate('lose', 2, 150)).toBe(1));
    it('raises loss below 0.25 to 0.25', () => expect(effectiveRate('lose', 0.1, 80)).toBe(0.25));
    it('caps loss at 1% of body weight (60 kg → 0.6)', () => {
      expect(maxLossRate(60)).toBeCloseTo(0.6, 10);
      expect(effectiveRate('lose', 1, 60)).toBeCloseTo(0.6, 10);
    });
    it('1% cap wins over the 0.25 minimum for very light weight', () => {
      expect(effectiveRate('lose', 0.5, 20)).toBeCloseTo(0.2, 10);
    });
    it('clamps gain to 0.1–0.5', () => {
      expect(effectiveRate('gain', 1, 80)).toBe(0.5);
      expect(effectiveRate('gain', 0, 80)).toBe(0.1);
    });
    it('maintain → 0', () => expect(effectiveRate('maintain', 0.5, 80)).toBe(0));
    it('NaN rate → default', () => expect(effectiveRate('lose', Number.NaN, 80)).toBe(0.5));
  });

  describe('warnings', () => {
    it('none for a normal target', () => expect(kcalWarnings(2210, 1780, 'male')).toEqual([]));
    it('below BMR', () => expect(kcalWarnings(1700, 1780, 'male')).toEqual(['below_bmr']));
    it('below 1500 for men and 1200 for women', () => {
      expect(kcalWarnings(1490, 1400, 'male')).toEqual(['below_safe_minimum']);
      expect(kcalWarnings(1490, 1300, 'female')).toEqual([]);
      expect(kcalWarnings(1190, 1100, 'female')).toEqual(['below_safe_minimum']);
    });
    it('both at once', () => {
      expect(kcalWarnings(1100, 1345, 'female')).toEqual(['below_bmr', 'below_safe_minimum']);
    });
  });
});

describe('§4 macros', () => {
  it('example: 2210 kcal, 80 kg, lose → P 144, F 64, C 265', () => {
    const m = macros({ kcal: 2210, weightKg: 80, proteinGPerKg: 1.8, fatPercent: 25 });
    expect(m.protein).toBe(144);
    expect(m.fatFromPercent).toBeCloseTo(61.39, 2);
    expect(m.fat).toBe(64);
    expect(m.carbsRaw).toBe(264.5);
    expect(m.carbs).toBe(265);
    expect(m.adjustments).toEqual([]);
  });

  it('default protein: 1.8 g/kg when losing, 1.6 otherwise', () => {
    expect(defaultProteinGPerKg('lose')).toBe(1.8);
    expect(defaultProteinGPerKg('maintain')).toBe(1.6);
    expect(defaultProteinGPerKg('gain')).toBe(1.6);
  });

  it('fat uses the percentage when it is above 0.8 g/kg', () => {
    const m = macros({ kcal: 3000, weightKg: 70, proteinGPerKg: 1.6, fatPercent: 30 });
    expect(m.fat).toBe(100); // 30% × 3000 / 9 = 100 > 56
  });

  it('negative carbs: fat drops to 0.6 g/kg first', () => {
    // P = 2.2×100 = 220 (880 kcal), F = 80 (720 kcal) → 1500 − 1600 < 0
    // F → 60 (540 kcal) → C = (1500 − 880 − 540) / 4 = 20
    const m = macros({ kcal: 1500, weightKg: 100, proteinGPerKg: 2.2, fatPercent: 20 });
    expect(m.fat).toBe(60);
    expect(m.carbs).toBe(20);
    expect(m.adjustments).toEqual(['fat_lowered']);
  });

  it('still negative after lowering fat: carbs = 0, never below', () => {
    const m = macros({ kcal: 1000, weightKg: 100, proteinGPerKg: 2.2, fatPercent: 20 });
    expect(m.fat).toBe(60);
    expect(m.carbsRaw).toBeLessThan(0);
    expect(m.carbs).toBe(0);
    expect(m.adjustments).toEqual(['fat_lowered', 'carbs_zero']);
  });

  it('manual protein and fat are used as-is, carbs are the remainder', () => {
    const m = macros({
      kcal: 2000,
      weightKg: 80,
      proteinGPerKg: 1.8,
      fatPercent: 25,
      fixedProtein: 150,
      fixedFat: 50,
    });
    expect(m).toMatchObject({ protein: 150, fat: 50, carbs: 238 }); // (2000−600−450)/4 = 237.5
  });

  it('manual fat is never lowered automatically', () => {
    const m = macros({
      kcal: 1000,
      weightKg: 80,
      proteinGPerKg: 1.8,
      fatPercent: 25,
      fixedFat: 80,
    });
    expect(m.fat).toBe(80);
    expect(m.carbs).toBe(0);
    expect(m.adjustments).toEqual(['carbs_zero']);
  });

  it('0 kcal → 0 carbs, not negative', () => {
    expect(macros({ kcal: 0, weightKg: 80, proteinGPerKg: 1.6, fatPercent: 25 }).carbs).toBe(0);
  });

  it('fiber: 14 g per 1000 kcal', () => {
    expect(fiberTarget(2210)).toBe(31); // 30.94
    expect(fiberTarget(2000)).toBe(28);
    expect(fiberTarget(0)).toBe(0);
  });
});

describe('ageInYears (local dates)', () => {
  it('counts full years', () => expect(ageInYears('1996-06-15', '2026-12-16')).toBe(30));
  it('birthday today counts', () => expect(ageInYears('1996-12-16', '2026-12-16')).toBe(30));
  it('birthday tomorrow does not count yet', () =>
    expect(ageInYears('1996-12-17', '2026-12-16')).toBe(29));
  it('29 February birthday in a non-leap year', () => {
    expect(ageInYears('2000-02-29', '2026-02-28')).toBe(25);
    expect(ageInYears('2000-02-29', '2026-03-01')).toBe(26);
  });
  it('invalid or future dates → undefined', () => {
    expect(ageInYears('', '2026-12-16')).toBeUndefined();
    expect(ageInYears('2026-02-30', '2026-12-16')).toBeUndefined();
    expect(ageInYears('2027-01-01', '2026-12-16')).toBeUndefined();
  });
});

describe('computeNorms', () => {
  const TODAY = '2026-12-16';
  const example: Profile = {
    sex: 'male',
    birthDate: '1996-01-10', // 30 years on TODAY
    heightCm: 180,
    activity: 'moderate',
    goal: 'lose',
    rateKgPerWeek: 0.5,
  };

  const ok = (p: Profile, w: number | undefined = 80) => {
    const r = computeNorms(p, w, TODAY);
    if (!r.ok) throw new Error('expected ok');
    return r.norms;
  };

  it('full NUTRITION_MATH example: 2210 kcal, P 144, F 64, C 265, fiber 31', () => {
    const n = ok(example);
    expect(n.ageYears).toBe(30);
    expect(n.bmr).toBe(1780);
    expect(n.tdee).toBeCloseTo(2759, 10);
    expect(n.values).toEqual({ kcal: 2210, protein: 144, fat: 64, carbs: 265, fiber: 31 });
    expect(n.warnings).toEqual([]);
    expect(Object.values(n.overridden).some(Boolean)).toBe(false);
  });

  describe('§13 Apple Watch activity', () => {
    const withActivity = (activeKcal: number, trustPercent = 100, p: Profile = example) => {
      const r = computeNorms(p, 80, TODAY, { activeKcal, trustPercent });
      if (!r.ok) throw new Error('expected ok');
      return r.norms;
    };
    it('BMR 1780 + 640 = 2420 − 550 → 1870 kcal (activity factor not used)', () => {
      const n = withActivity(640);
      expect(n.tdee).toBe(2420);
      expect(n.values.kcal).toBe(1870);
      expect(n.activitySource).toBe('watch');
      expect(n.activeKcalCounted).toBe(640);
      expect(n.explanations.tdee).toBe('1780 + 640 (активность с Apple Watch) = 2420 ккал');
    });
    it('trust 80 %: 1780 + 512 = 2292 − 550 → 1740 kcal', () => {
      const n = withActivity(640, 80);
      expect(n.values.kcal).toBe(1740);
      expect(n.explanations.tdee).toBe('1780 + 640 × 80% (активность с Apple Watch) = 2292 ккал');
    });
    it('0 kcal (rest day): 1230 kcal with both soft warnings', () => {
      const n = withActivity(0);
      expect(n.values.kcal).toBe(1230);
      expect(n.warnings).toEqual(['below_bmr', 'below_safe_minimum']);
    });
    it('macros follow the activity-based target', () => {
      const n = withActivity(640);
      expect(n.values.protein).toBe(144);
      expect(n.values.carbs).toBe(Math.round((1870 - 144 * 4 - n.values.fat * 9) / 4));
    });
    it('maintain: target = BMR + activity', () => {
      expect(withActivity(640, 100, { ...example, goal: 'maintain' }).values.kcal).toBe(2420);
    });
    it('manual kcal wins over activity', () => {
      const n = withActivity(640, 100, { ...example, overrides: { kcal: 2000 } });
      expect(n.values.kcal).toBe(2000);
      expect(n.calculatedKcal).toBe(1870);
    });
    it('without activity: unchanged profile formula', () => {
      expect(ok(example).activitySource).toBe('profile');
      expect(ok(example).activeKcalCounted).toBeUndefined();
    });
  });

  it('explains every number with the substituted values', () => {
    const e = ok(example).explanations;
    expect(e.bmr).toBe('10×80 + 6,25×180 − 5×30 + 5 = 1780 ккал');
    expect(e.tdee).toBe('1780 × 1,55 (умеренная активность) = 2759 ккал');
    expect(e.kcal).toBe('2759 − 550 (0,5 кг/нед × 7700 / 7) = 2209 → округлено до 2210 ккал');
    expect(e.protein).toBe('1,8 г × 80 кг = 144 г');
    expect(e.fat).toBe('max(25% × 2210 / 9 = 61,4; 0,8 г × 80 кг = 64) → 64 г');
    expect(e.carbs).toBe('(2210 − 144×4 − 64×9) / 4 = 264,5 → 265 г');
    expect(e.fiber).toBe('ориентир: 14 г × 2210 / 1000 = 30,9 → 31 г');
  });

  it('female example from §1', () => {
    const n = ok({ ...example, sex: 'female', birthDate: '2001-01-01', heightCm: 165 }, 60);
    expect(n.bmr).toBe(1345.25);
    expect(n.explanations.bmr).toBe('10×60 + 6,25×165 − 5×25 − 161 = 1345,25 ккал');
  });

  it('maintain: target = TDEE rounded', () => {
    const n = ok({ ...example, goal: 'maintain' });
    expect(n.values.kcal).toBe(2760);
    expect(n.values.protein).toBe(128); // 1.6 × 80
  });

  it('manual kcal drives the macros; the calculated value is kept for reference', () => {
    const n = ok({ ...example, overrides: { kcal: 2000 } });
    expect(n.calculatedKcal).toBe(2210);
    expect(n.values.kcal).toBe(2000);
    expect(n.overridden.kcal).toBe(true);
    expect(n.values.carbs).toBe(212); // (2000 − 576 − 576) / 4
    expect(n.values.fiber).toBe(28);
    expect(n.explanations.kcal).toBe('задано вручную (по расчёту было бы 2210 ккал)');
  });

  it('manual carbs and fiber replace calculated values', () => {
    const n = ok({ ...example, overrides: { carbs: 200, fiber: 35 } });
    expect(n.values.carbs).toBe(200);
    expect(n.values.fiber).toBe(35);
    expect(n.overridden).toMatchObject({ carbs: true, fiber: true, kcal: false });
  });

  it('manual 0 is a real value; invalid overrides are ignored', () => {
    expect(ok({ ...example, overrides: { fiber: 0 } }).values.fiber).toBe(0);
    const n = ok({ ...example, overrides: { kcal: -5, protein: Number.NaN } });
    expect(n.values.kcal).toBe(2210);
    expect(n.values.protein).toBe(144);
  });

  it('custom protein g/kg and fat %', () => {
    const n = ok({ ...example, proteinGPerKg: 2, fatPercent: 30 });
    expect(n.values.protein).toBe(160);
    expect(n.values.fat).toBe(74); // 30% × 2210 / 9 = 73.7
  });

  it('warns when a manual target is too low', () => {
    expect(ok({ ...example, overrides: { kcal: 1400 } }).warnings).toEqual([
      'below_bmr',
      'below_safe_minimum',
    ]);
  });

  it('reports a capped rate', () => {
    const n = ok({ ...example, rateKgPerWeek: 1 }, 60);
    expect(n.rateKgPerWeek).toBeCloseTo(0.6, 10);
    expect(n.rateCapped).toBe(true);
    expect(ok(example).rateCapped).toBe(false);
  });

  it('refuses to calculate with missing data instead of returning zeros', () => {
    expect(computeNorms(example, undefined, TODAY)).toEqual({ ok: false, missing: ['weightKg'] });
    expect(computeNorms(example, 0, TODAY)).toEqual({ ok: false, missing: ['weightKg'] });
    expect(computeNorms({ ...example, heightCm: 0, birthDate: '' }, 80, TODAY)).toEqual({
      ok: false,
      missing: ['birthDate', 'heightCm'],
    });
  });
});

describe('validateProfileInput', () => {
  const TODAY = '2026-12-16';
  it('accepts normal input', () => {
    expect(
      validateProfileInput({ birthDate: '1996-01-10', heightCm: 180, weightKg: 80 }, TODAY),
    ).toEqual({});
  });
  it('reports empty and out-of-range fields', () => {
    const e = validateProfileInput({ birthDate: '', heightCm: undefined, weightKg: 500 }, TODAY);
    expect(Object.keys(e).sort()).toEqual(['birthDate', 'heightCm', 'weightKg']);
    expect(
      validateProfileInput({ birthDate: '2020-01-01', heightCm: 180, weightKg: 80 }, TODAY)
        .birthDate,
    ).toMatch(/14–100/);
  });
});

// NUTRITION_MATH.md §9 — vitamins, minerals and «limits» of a day against reference values.
import type { Nutrients } from '../db/types';
import { LIMIT_RI, MICRO_NRV } from './constants';
import { scaleNutrients } from './entries';

export type MicroRow = {
  key: string;
  title: string;
  unit: string;
  /** Sum of the KNOWN values (entries without data add nothing) */
  amount: number;
  target: number;
  /** amount / target; undefined when no entry has data for it («нет данных», never 0 %) */
  share: number | undefined;
  /** Some entries have no data for it: the real amount is «not less than» `amount` */
  partial: boolean;
};

export type MicroReport = {
  /** Share of the day's calories that come from entries with any vitamin/mineral data */
  kcalCoverage: number | undefined;
  count: number;
  /** Fiber (target = the profile norm) and the vitamins/minerals (target = EU NRV) */
  goals: MicroRow[];
  /** Sugar, saturated fat, salt (target = EU daily maximum) */
  limits: MicroRow[];
};

type Item = { per100g: Nutrients; grams: number };

const valid = (n: number | undefined): n is number =>
  n !== undefined && Number.isFinite(n) && n >= 0;

function row(
  scaled: Nutrients[],
  pick: (n: Nutrients) => number | undefined,
  meta: { key: string; title: string; unit: string; target: number },
): MicroRow {
  let amount = 0;
  let known = 0;
  for (const n of scaled) {
    const v = pick(n);
    if (valid(v)) {
      amount += v;
      known += 1;
    }
  }
  return {
    ...meta,
    amount,
    share: known > 0 && meta.target > 0 ? amount / meta.target : undefined,
    partial: known > 0 && known < scaled.length,
  };
}

/** Day report; `fiberTarget` is the fiber norm from the profile (§4.4). */
export function microReport(items: Item[], fiberTarget?: number): MicroReport {
  const scaled = items.map((i) => scaleNutrients(i.per100g, i.grams));

  let kcal = 0;
  let kcalWithData = 0;
  for (const n of scaled) {
    const k = valid(n.kcal) ? n.kcal : 0;
    kcal += k;
    if (n.micro && MICRO_NRV.some((m) => valid(n.micro?.[m.key]))) kcalWithData += k;
  }

  const goals: MicroRow[] = [];
  if (fiberTarget !== undefined && fiberTarget > 0) {
    goals.push(
      row(scaled, (n) => n.fiber, {
        key: 'fiber',
        title: 'Клетчатка',
        unit: 'г',
        target: fiberTarget,
      }),
    );
  }
  for (const m of MICRO_NRV) {
    goals.push(
      row(scaled, (n) => n.micro?.[m.key], {
        key: m.key,
        title: m.title,
        unit: m.unit,
        target: m.nrv,
      }),
    );
  }

  const limits: MicroRow[] = [
    row(scaled, (n) => n.sugar, {
      key: 'sugar',
      title: 'Сахар',
      unit: 'г',
      target: LIMIT_RI.sugar,
    }),
    row(scaled, (n) => n.satFat, {
      key: 'satFat',
      title: 'Насыщенные жиры',
      unit: 'г',
      target: LIMIT_RI.satFat,
    }),
    row(scaled, (n) => n.salt, { key: 'salt', title: 'Соль', unit: 'г', target: LIMIT_RI.salt }),
  ];

  return {
    kcalCoverage: kcal > 0 ? kcalWithData / kcal : undefined,
    count: items.length,
    goals,
    limits,
  };
}

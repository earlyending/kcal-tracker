import { formatNum } from '../../lib/format';

/** SPEC §9: kcal — integers, macros — one decimal, grams — integers. */
export const fmtKcal = (v: number | undefined) => (v === undefined ? '—' : formatNum(v, 0));
export const fmtMacro = (v: number | undefined) => (v === undefined ? '—' : formatNum(v, 1));
export const fmtGrams = (v: number) => formatNum(v, 0);

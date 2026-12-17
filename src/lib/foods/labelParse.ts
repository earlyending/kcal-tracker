// Text of a label / screenshot / pasted description → nutrition values.
// Only numbers that are really in the text are returned; nothing is guessed.
import { KJ_PER_KCAL, PLAUSIBLE_MAX_PER_100G } from './off';

export const LABEL_FIELDS = ['kcal', 'protein', 'fat', 'carbs', 'fiber', 'sugar', 'salt'] as const;
export type LabelField = (typeof LABEL_FIELDS)[number];

export type LabelParse = {
  values: Partial<Record<LabelField, number>>;
  /** What the numbers are for, if the text says it */
  basis?: '100g' | 'portion';
  /** «на порцию (250 г)», «в 1 упаковке 300 г» */
  portionGrams?: number;
  /** kcal were calculated from kJ */
  kcalFromKj?: boolean;
};

const NUM = String.raw`\d+(?:[.,]\d+)?`;

const KEYWORDS: Record<Exclude<LabelField, 'kcal'>, RegExp> = {
  protein: /бел(?:ки|ок|ков|ка)?|protein/,
  fat: /(?<!насыщенные\s)(?<!насыщ\.\s)жир(?:ы|ов|а)?|(?<!saturated\s)fat/,
  carbs: /углевод(?:ы|ов|а)?|carbohydrates?|carbs/,
  fiber: /пищевые\s+волокна|волокна|клетчатк[аи]|fib(?:er|re)/,
  sugar: /сахар(?:а|ов|ы)?|sugars?/,
  salt: /соль|соли|salt/,
};

/** Lower case, ё→е, OCR slips inside numbers (О→0, l→1), unified spaces. */
export function normalizeLabelText(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[\u00a0\t]+/g, ' ')
    .replace(/(?<=\d)[оo](?=[\d.,\s]|$)/gm, '0')
    .replace(/(?<=\d[.,])[оo]/g, '0')
    .replace(/(?<=\d)[lі|](?=\d)/g, '1')
    .replace(/[ ]+/g, ' ');
}

const toNum = (s: string) => Number(s.replace(',', '.'));
const numbersIn = (line: string) =>
  [...line.matchAll(new RegExp(NUM, 'g'))].map((m) => toNum(m[0]));

function keyIn(
  line: string,
): { key: Exclude<LabelField, 'kcal'> | 'kcal' | 'kj'; index: number }[] {
  const found: { key: Exclude<LabelField, 'kcal'> | 'kcal' | 'kj'; index: number }[] = [];
  for (const [key, re] of Object.entries(KEYWORDS) as [Exclude<LabelField, 'kcal'>, RegExp][]) {
    const m = new RegExp(re.source, 'g').exec(line);
    if (m) found.push({ key, index: m.index });
  }
  const kcal = /ккал|kcal|калорийн/.exec(line);
  if (kcal) found.push({ key: 'kcal', index: kcal.index });
  const kj = /кдж|kj/.exec(line);
  if (kj) found.push({ key: 'kj', index: kj.index });
  return found.sort((a, b) => a.index - b.index);
}

export function parseLabelText(raw: string): LabelParse {
  const text = normalizeLabelText(raw);
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const values: Partial<Record<LabelField, number>> = {};
  let kj: number | undefined;
  const set = (key: LabelField | 'kj', v: number | undefined) => {
    if (v === undefined || !Number.isFinite(v)) return;
    if (key === 'kj') kj ??= v;
    else values[key] ??= v;
  };

  // 1) «Б/Ж/У 6,8/4,5/12,3»
  const bju = new RegExp(
    String.raw`б\s*[/|]\s*ж\s*[/|]\s*у[^\d]{0,6}(${NUM})\s*[/|]\s*(${NUM})\s*[/|]\s*(${NUM})`,
  ).exec(text);
  if (bju) {
    set('protein', toNum(bju[1] as string));
    set('fat', toNum(bju[2] as string));
    set('carbs', toNum(bju[3] as string));
  }

  // 2) Columns (as in shop apps): a line of labels and a neighbouring line with as many numbers
  lines.forEach((line, i) => {
    const keys = keyIn(line);
    if (keys.length < 2 || numbersIn(line.replace(/100\s*(г|мл)/g, '')).length > 0) return;
    for (const j of [i - 1, i + 1]) {
      const other = lines[j];
      if (!other || keyIn(other).length > 1) continue;
      const nums = numbersIn(other);
      if (nums.length === keys.length) {
        keys.forEach((k, n) => set(k.key, nums[n]));
        return;
      }
    }
  });

  // 3) Inline (ingredient lists «Состав: …» are skipped): «Белки 6,8 г», «Энергетическая ценность 502 кДж / 120 ккал», «Жиры, г — 4,5»
  lines.forEach((line, i) => {
    if (/^состав|ingredients/.test(line)) return;
    const kcalBefore = new RegExp(String.raw`(${NUM})\s*(?:ккал|kcal)`).exec(line);
    if (kcalBefore) set('kcal', toNum(kcalBefore[1] as string));
    const kjBefore = new RegExp(String.raw`(${NUM})\s*(?:кдж|kj)`).exec(line);
    if (kjBefore) set('kj', toNum(kjBefore[1] as string));

    const keys = keyIn(line);
    keys.forEach((k, n) => {
      if (k.key === 'kj' || (k.key === 'kcal' && values.kcal !== undefined)) return;
      const end = keys[n + 1]?.index ?? line.length;
      const segment = line.slice(k.index, end).replace(/100\s*(г|мл)/g, '');
      // the value must follow the word closely: «Белки — 6,8 г», «Жиры, г: 4,5» (not «+2 °C» far away)
      const m = new RegExp(String.raw`^[^\d+\-−]{0,16}?(${NUM})`).exec(segment.slice(1));
      if (m) set(k.key, toNum(m[1] as string));
      else if (n === keys.length - 1 && keys.length === 1) {
        // «Белки» at the end of the line, number on the next line
        const next = lines[i + 1];
        const nm = next && keyIn(next).length === 0 ? new RegExp(`^(${NUM})`).exec(next) : null;
        if (nm) set(k.key, toNum(nm[1] as string));
      }
    });
  });

  const result: LabelParse = { values: {} };
  if (values.kcal === undefined && kj !== undefined) {
    values.kcal = Math.round((kj / KJ_PER_KCAL) * 10) / 10;
    result.kcalFromKj = true;
  }
  for (const f of LABEL_FIELDS) {
    const v = values[f];
    if (v !== undefined && v >= 0 && v <= PLAUSIBLE_MAX_PER_100G[f] * 10) result.values[f] = v;
  }

  // What the numbers refer to
  const per100 = /(?:на|в)\s*100\s*(?:г|гр|мл)|100\s*г\s*продукт/.exec(text);
  const portion = new RegExp(
    String.raw`(?:на|в)\s*(?:1\s*)?(?:порци[юи]|упаковк[уе]|штук[уе]|шт\.?)(?:[^\d\n]{0,12}(${NUM})\s*(?:г|гр|мл))?`,
  ).exec(text);
  if (per100 && (!portion || per100.index <= portion.index)) result.basis = '100g';
  else if (portion) result.basis = 'portion';
  const grams = portion?.[1] ? toNum(portion[1]) : undefined;
  if (grams !== undefined && grams > 0 && grams !== 100) result.portionGrams = grams;
  return result;
}

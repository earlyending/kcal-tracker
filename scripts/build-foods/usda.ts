// Reading USDA FoodData Central CSV files (SR Legacy). Node-only, used by build.ts and tests.
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';

export const SR_DIR = 'scripts/build-foods/raw/sr/FoodData_Central_sr_legacy_food_csv_2018-04';
export const SR_URL =
  'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip';

/** Parses one CSV line with "quoted" fields and "" escapes (USDA format). */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      out.push(field);
      field = '';
    } else field += ch;
  }
  out.push(field);
  return out;
}

function rowsSync(file: string): Record<string, string>[] {
  const lines = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.length > 0);
  const header = parseCsvLine(lines[0] ?? '');
  return lines.slice(1).map((l) => {
    const cells = parseCsvLine(l);
    return Object.fromEntries(header.map((h, i) => [h, cells[i] ?? '']));
  });
}

async function forEachRow(file: string, fn: (row: Record<string, string>) => void) {
  const rl = createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity });
  let header: string[] | undefined;
  for await (const line of rl) {
    if (!line) continue;
    const cells = parseCsvLine(line);
    if (!header) {
      header = cells;
      continue;
    }
    const h = header;
    fn(Object.fromEntries(h.map((k, i) => [k, cells[i] ?? ''])));
  }
}

export type UsdaPortion = { amount: number; modifier: string; unit: string; gramWeight: number };

export type UsdaFood = {
  fdcId: number;
  description: string;
  /** nutrient_id → amount per 100 g */
  nutrients: Map<number, number>;
  portions: UsdaPortion[];
};

export function assertRawData(dir = SR_DIR) {
  if (!existsSync(join(dir, 'food.csv'))) {
    throw new Error(
      `USDA SR Legacy CSV not found in ${dir}.\n` +
        `Download ${SR_URL} and unzip it into scripts/build-foods/raw/sr/ (see scripts/build-foods/README.md).`,
    );
  }
}

/** description → fdcId for all SR Legacy foods */
export function loadDescriptions(dir = SR_DIR): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rowsSync(join(dir, 'food.csv'))) {
    map.set(row['description'] ?? '', Number(row['fdc_id']));
  }
  return map;
}

/** Loads nutrients and portions for the given foods only (food_nutrient.csv is ~36 MB, streamed). */
export async function loadFoods(ids: Set<number>, dir = SR_DIR): Promise<Map<number, UsdaFood>> {
  const foods = new Map<number, UsdaFood>();
  for (const row of rowsSync(join(dir, 'food.csv'))) {
    const id = Number(row['fdc_id']);
    if (ids.has(id)) {
      foods.set(id, {
        fdcId: id,
        description: row['description'] ?? '',
        nutrients: new Map(),
        portions: [],
      });
    }
  }
  await forEachRow(join(dir, 'food_nutrient.csv'), (row) => {
    const food = foods.get(Number(row['fdc_id']));
    const amount = Number(row['amount']);
    if (food && row['amount'] !== '' && Number.isFinite(amount)) {
      food.nutrients.set(Number(row['nutrient_id']), amount);
    }
  });
  const units = new Map(
    rowsSync(join(dir, 'measure_unit.csv')).map((r) => [r['id'] ?? '', r['name'] ?? '']),
  );
  for (const row of rowsSync(join(dir, 'food_portion.csv'))) {
    const food = foods.get(Number(row['fdc_id']));
    const gramWeight = Number(row['gram_weight']);
    if (!food || !Number.isFinite(gramWeight) || gramWeight <= 0) continue;
    food.portions.push({
      amount: Number(row['amount']) || 1,
      modifier: row['modifier'] ?? '',
      unit: units.get(row['measure_unit_id'] ?? '') ?? '',
      gramWeight,
    });
  }
  return foods;
}

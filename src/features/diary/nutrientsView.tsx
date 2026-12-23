import { formatNum } from '../../lib/format';
import type { Nutrients } from '../../lib/db/types';
import { fmtMacro } from './fmt';

export function MacroLine({ n, className = '' }: { n: Nutrients; className?: string }) {
  return (
    <span className={`text-muted text-xs tabular-nums ${className}`}>
      Б {fmtMacro(n.protein)} · Ж {fmtMacro(n.fat)} · У {fmtMacro(n.carbs)}
    </span>
  );
}

const NO_DATA = 'нет данных';

/** One nutrient row for the product card: «нет данных» instead of 0 when unknown. */
export function NutrientRow({
  label,
  per100,
  portion,
  unit,
  digits = 1,
}: {
  label: string;
  per100: number | undefined;
  portion: number | undefined;
  unit: string;
  digits?: number;
}) {
  const f = (v: number | undefined) =>
    v === undefined ? NO_DATA : `${formatNum(v, digits)} ${unit}`;
  return (
    <tr className="border-border border-t">
      <td className="py-2">{label}</td>
      <td
        className={`py-2 pl-2 text-right whitespace-nowrap ${per100 === undefined ? 'text-muted' : ''}`}
      >
        {f(per100)}
      </td>
      <td
        className={`py-2 pl-2 text-right whitespace-nowrap ${portion === undefined ? 'text-muted' : 'font-semibold'}`}
      >
        {/* «нет данных» is said once in a row */}
        {per100 === undefined && portion === undefined ? '—' : f(portion)}
      </td>
    </tr>
  );
}

import type { LogEntry } from '../../lib/db/types';
import { topFoods } from '../../lib/foods/usual';
import { formatNum } from '../../lib/format';
import { Card } from '../../ui/controls';

/** Foods that gave the most calories in the shown period. */
export function TopFoodsCard({ entries }: { entries: LogEntry[] }) {
  const rows = topFoods(entries);
  // one or two foods say nothing about habits
  if (rows.length < 3) return null;
  return (
    <Card>
      <h3 className="mb-1 font-semibold">Откуда калории</h3>
      <ul data-testid="top-foods">
        {rows.map((r) => (
          <li key={r.key} className="border-border border-t py-2.5 first:border-t-0">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="min-w-0 flex-1 break-words">
                {r.name}
                {r.times > 1 && <span className="text-muted"> × {r.times}</span>}
              </span>
              <span className="tabular-nums">{formatNum(r.kcal, 0)} ккал</span>
              <span className="text-muted w-10 text-right tabular-nums">
                {Math.round(r.share * 100)} %
              </span>
            </div>
            <div className="bg-surface-2 mt-1.5 h-1.5 overflow-hidden rounded-full">
              <div
                className="bg-chart h-full rounded-full"
                style={{ width: `${Math.round(r.share * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

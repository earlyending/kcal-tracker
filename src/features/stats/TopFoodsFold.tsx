import { Soup } from 'lucide-react';
import type { LogEntry } from '../../lib/db/types';
import { topFoods } from '../../lib/foods/usual';
import { formatGrouped } from '../../lib/format';
import { Fold, TrayText } from '../../ui/Fold';
import { Panel } from '../../ui/Panel';
import { Bar } from '../../ui/Bar';

/** «Откуда калории»: foods that gave the most calories in the shown period. The first one fills its row. */
export function TopFoodsFold({
  entries,
  period,
}: {
  entries: LogEntry[];
  period: 'week' | 'month';
}) {
  const rows = topFoods(entries);
  // one or two foods say nothing about habits
  if (rows.length < 3) return null;
  return (
    <Panel lines>
      <Fold icon={Soup} title="Откуда калории">
        <TrayText>Доля в калориях {period === 'week' ? 'недели' : 'месяца'}</TrayText>
        <ul data-testid="top-foods" className="divide-border divide-y">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="text-body block break-words">
                  {r.name}
                  {r.times > 1 && <span className="text-muted text-note"> × {r.times}</span>}
                </span>
                <Bar
                  tint="spent"
                  percent={(r.share / (rows[0]?.share ?? 1)) * 100}
                  className="mt-2 mb-1"
                />
              </span>
              <span className="min-w-[4.75rem] shrink-0 text-right leading-tight">
                <b className="block text-base font-semibold">{Math.round(r.share * 100)} %</b>
                <span className="text-note text-muted">{formatGrouped(r.kcal)} ккал</span>
              </span>
            </li>
          ))}
        </ul>
      </Fold>
    </Panel>
  );
}

import { ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { topSpending } from '../../lib/finance/months';
import { inPeriod, periodParam, periodRange, type Period } from '../../lib/finance/period';
import type { FinTx } from '../../lib/finance/types';
import { cn } from '../../ui/cn';
import { Panel, PanelStrip } from '../../ui/Panel';
import { PanelFoot, TextLink } from './parts';
import { TxList, type TxContext } from './TxList';
import { byNewest } from './txUtils';
import { operations } from './words';

const SHOWN = 5;
type View = 'recent' | 'top';
const VIEWS: { value: View; title: string }[] = [
  { value: 'recent', title: 'Последние' },
  { value: 'top', title: 'Крупные' },
];

/** The last or the biggest five, then all of the period. */
export function OperationsPanel({
  txs,
  period,
  ctx,
}: {
  txs: FinTx[];
  period: Period;
  ctx: TxContext;
}) {
  const [view, setView] = useState<View>('recent');
  const inside = txs.filter((t) => inPeriod(period, t.date)).sort(byNewest);
  if (inside.length === 0) return null;
  const { from, to } = periodRange(period);
  const shown = view === 'top' ? topSpending(txs, ctx.currency, ctx.book, from, to) : inside;
  return (
    <Panel tight>
      <PanelStrip
        icon={ReceiptText}
        title="Операции"
        aside={
          <div role="radiogroup" aria-label="Какие операции" className="-mr-2 flex">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                role="radio"
                aria-checked={v.value === view}
                onClick={() => setView(v.value)}
                className={cn(
                  'narrow:px-2 relative isolate h-11 min-w-11 px-[11px] text-sm font-medium transition-colors duration-150',
                  'before:absolute before:inset-x-0.5 before:inset-y-1.5 before:-z-10 before:rounded-full before:border before:transition-colors before:duration-150',
                  v.value === view
                    ? 'text-text before:border-edge before:bg-raised'
                    : 'text-muted active:text-text before:border-transparent',
                )}
              >
                {v.title}
              </button>
            ))}
          </div>
        }
      />
      {shown.length > 0 ? (
        <TxList txs={shown.slice(0, SHOWN)} ctx={ctx} showDate />
      ) : (
        <p className="text-muted px-3.5 py-3 text-sm">Покупок за этот период нет.</p>
      )}
      <PanelFoot>
        <TextLink to={`/money/ops?p=${periodParam(period)}`}>
          Все {inside.length > SHOWN ? operations(inside.length) : 'операции'}
        </TextLink>
      </PanelFoot>
    </Panel>
  );
}

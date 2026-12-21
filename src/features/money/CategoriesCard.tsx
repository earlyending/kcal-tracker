import { ChevronDown, ChevronRight, Tags, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatMoney } from '../../lib/finance/money';
import { periodParam, periodRange, type Period } from '../../lib/finance/period';
import { SPENDING_KINDS, categoryBreakdown, categoryOf } from '../../lib/finance/summary';
import type { FinTx } from '../../lib/finance/types';
import { cn } from '../../ui/cn';
import { Card } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { TxList, type TxContext } from './TxList';
import { byNewest } from './txUtils';

const SHOWN = 6;
const OPS_INLINE = 8;

/**
 * Spending (or earnings) by category for the period. A tap on a category opens its operations
 * right here; a tap on an operation opens its details.
 */
export function CategoriesCard({
  side,
  txs,
  period,
  ctx,
}: {
  side: 'spending' | 'income';
  txs: FinTx[];
  period: Period;
  ctx: TxContext;
}) {
  const [open, setOpen] = useState<string>();
  const [all, setAll] = useState(false);
  const { from, to } = periodRange(period);
  const { rows } = categoryBreakdown(txs, side, ctx.currency, ctx.book, from, to);
  if (rows.length === 0) return null;
  const visible = all ? rows : rows.slice(0, SHOWN);
  const title = side === 'spending' ? 'Траты по категориям' : 'Доходы по категориям';

  function opsOf(category: string): FinTx[] {
    return txs
      .filter(
        (t) =>
          (!from || t.date >= from) &&
          (!to || t.date <= to) &&
          (side === 'spending' ? SPENDING_KINDS.has(t.kind) : t.kind === 'income') &&
          categoryOf(t) === category,
      )
      .sort(byNewest);
  }

  return (
    <Card className="px-0 pb-1">
      <div className="mb-2 flex items-center gap-3 px-4">
        <IconTile icon={side === 'spending' ? Tags : TrendingUp} tone="emerald" size="sm" />
        <h2 className="font-semibold">{title}</h2>
      </div>
      <ul>
        {visible.map((r) => {
          const expanded = open === r.category;
          const ops = expanded ? opsOf(r.category) : [];
          return (
            <li key={r.category} className="border-border border-t">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? undefined : r.category)}
                className="active:bg-surface-2 w-full px-4 py-3 text-left transition-colors"
              >
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 break-words">{r.category}</span>
                  <span className="font-medium tabular-nums">
                    {formatMoney(r.total, ctx.currency)}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      'text-muted size-4 shrink-0 self-center transition-transform duration-150',
                      expanded && 'rotate-180',
                    )}
                  />
                </span>
                <span className="mt-1.5 flex items-center gap-2">
                  <span className="bg-surface-2 h-1.5 flex-1 overflow-hidden rounded-full">
                    <span
                      className="bg-chart block h-full rounded-full"
                      style={{ width: `${Math.round(r.share * 100)}%` }}
                    />
                  </span>
                  <span className="text-muted w-20 text-right text-xs tabular-nums">
                    {Math.round(r.share * 100)} % · {r.count}
                  </span>
                </span>
              </button>
              {expanded && (
                <div className="bg-bg/40 border-border border-t">
                  <TxList txs={ops.slice(0, OPS_INLINE)} ctx={ctx} showDate />
                  {ops.length > OPS_INLINE && (
                    <Link
                      to={`/money/ops?cat=${encodeURIComponent(r.category)}&p=${periodParam(period)}&kind=${side}`}
                      className="text-accent border-border flex min-h-11 items-center gap-1 border-t px-4 text-sm font-medium"
                    >
                      Все {ops.length} операций
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="text-accent border-border flex min-h-11 w-full items-center border-t px-4 text-sm font-medium"
        >
          {all ? 'Свернуть' : `Ещё ${rows.length - SHOWN} категорий`}
        </button>
      )}
    </Card>
  );
}

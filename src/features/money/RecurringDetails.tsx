import { formatShortDate } from '../../lib/date';
import type { Recurring } from '../../lib/finance/recurring';
import { Button } from '../../ui/button';
import { useCalendarToday } from '../../ui/useToday';
import { TxList, type TxContext } from './TxList';
import { amountText } from './words';

const PAYMENTS_SHOWN = 6;
const EVERY = { 1: 'раз в месяц', 3: 'раз в 3 месяца', 12: 'раз в год' } as const;

/** The sheet of a regular payment: its rhythm, its last payments, «это не регулярный платёж». */
export function RecurringDetails({
  r,
  ctx,
  onHide,
}: {
  r: Recurring;
  ctx: TxContext;
  onHide: () => void;
}) {
  const today = useCalendarToday();
  const { currency } = r.last;
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-[32px] leading-tight font-medium tracking-[-0.02em]">
          {amountText(-r.last.amount, currency)}
        </p>
        <p className="text-muted text-sm">
          {EVERY[r.months]}
          {r.active
            ? `, следующий около ${formatShortDate(r.next, r.months === 12 ? today : undefined)}`
            : `, последний ${formatShortDate(r.last.date, today)}`}
        </p>
        {r.previousAmount !== undefined && (
          <p className="text-sm">
            {r.last.amount < r.previousAmount ? 'Стало больше' : 'Стало меньше'}: было{' '}
            {amountText(-r.previousAmount, currency)}
          </p>
        )}
      </div>
      <TxList
        txs={r.payments.slice(-PAYMENTS_SHOWN).reverse()}
        ctx={ctx}
        showDate
        inTray
        className="panel border-border overflow-clip rounded-xl border"
      />
      <Button variant="outline" block onClick={onHide}>
        Это не регулярный платёж
      </Button>
    </div>
  );
}

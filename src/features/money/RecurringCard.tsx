import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, EyeOff, Repeat } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatShortDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { valueIn } from '../../lib/finance/convert';
import { formatAmount, formatMoney } from '../../lib/finance/money';
import { findRecurring, type Recurring } from '../../lib/finance/recurring';
import type { FinTx } from '../../lib/finance/types';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { Card } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { useToast } from '../../ui/Toast';
import { useToday } from '../../ui/useToday';
import { TxList, type TxContext } from './TxList';

const SHOWN = 6;
const PAYMENTS_SHOWN = 6;
const HIDDEN_KEY = 'moneyHiddenRecurring';
const EVERY = { 1: 'раз в месяц', 3: 'раз в 3 месяца', 12: 'раз в год' } as const;

async function changeHidden(change: (keys: string[]) => string[]) {
  await db.transaction('rw', db.settings, async () => {
    const value = (await db.settings.get(HIDDEN_KEY))?.value;
    await db.settings.put({
      key: HIDDEN_KEY,
      value: change(Array.isArray(value) ? (value as string[]) : []),
    });
  });
}

/** Subscriptions and regular bills over all operations: they do not depend on the chosen period. */
export function RecurringCard({ txs, ctx }: { txs: FinTx[]; ctx: TxContext }) {
  const today = useToday();
  const toast = useToast();
  const found = useMemo(() => findRecurring(txs, today), [txs, today]);
  const saved = useLiveQuery(async () => (await db.settings.get(HIDDEN_KEY))?.value ?? [], []);
  const [open, setOpen] = useState<string>();
  const [all, setAll] = useState(false);
  if (saved === undefined || found.length === 0) return null;
  const hidden = new Set(Array.isArray(saved) ? (saved as string[]) : []);

  const perMonth = (r: Recurring) => {
    const value = valueIn(r.last, ctx.currency, ctx.book);
    return value === undefined ? undefined : -value / r.months;
  };
  const visible = found.filter((r) => !hidden.has(r.key));
  const hiddenCount = found.length - visible.length;
  const active = visible
    .filter((r) => r.active)
    .sort((a, b) => (perMonth(b) ?? 0) - (perMonth(a) ?? 0));
  const stopped = visible.filter((r) => !r.active);
  const total = active.reduce((sum, r) => sum + (perMonth(r) ?? 0), 0);
  const unknown = active.filter((r) => perMonth(r) === undefined).length;

  function hide(r: Recurring) {
    setOpen(undefined);
    void changeHidden((keys) => [...keys, r.key]);
    toast({
      text: `Убрано из регулярных: ${r.name}`,
      actionLabel: 'Отменить',
      onAction: () => void changeHidden((keys) => keys.filter((k) => k !== r.key)),
    });
  }

  return (
    <Card className="px-0 pb-1">
      <div className="mb-2 flex items-center gap-3 px-4">
        <IconTile icon={Repeat} tone="emerald" size="sm" />
        <h2 className="font-semibold">Подписки и регулярные</h2>
      </div>
      {active.length > 0 && (
        <p className="mb-3 px-4 text-sm" data-testid="recurring-total">
          <b className="tabular-nums">≈ {formatMoney(total, ctx.currency)}</b> в месяц
          <span className="text-muted tabular-nums">
            {' '}
            · {formatMoney(total * 12, ctx.currency)} в год
            {unknown > 0 && ` · без курса: ${unknown}`}
          </span>
        </p>
      )}
      <ul>
        {(all ? active : active.slice(0, SHOWN)).map((r) => {
          const expanded = open === r.key;
          return (
            <li key={r.key} className="border-border border-t">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? undefined : r.key)}
                className="active:bg-surface-2 flex min-h-14 w-full items-center gap-2 px-4 py-2.5 text-left transition-colors"
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{r.name}</span>
                  <span className="text-muted block text-xs">
                    {EVERY[r.months]} · следующий ~
                    {formatShortDate(r.next, r.months === 12 ? today : undefined)}
                  </span>
                  {r.previousAmount !== undefined && (
                    <span className="block text-xs">
                      {r.last.amount < r.previousAmount ? 'Стало больше' : 'Стало меньше'}: было{' '}
                      {formatAmount(-r.previousAmount, r.last.currency)}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-medium tabular-nums">
                  {formatAmount(-r.last.amount, r.last.currency)}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'text-muted size-4 shrink-0 transition-transform duration-150',
                    expanded && 'rotate-180',
                  )}
                />
              </button>
              {expanded && (
                <div className="bg-bg/40 border-border border-t pb-1">
                  <TxList txs={r.payments.slice(-PAYMENTS_SHOWN).reverse()} ctx={ctx} showDate />
                  <Button variant="ghost" className="text-accent ml-0.5" onClick={() => hide(r)}>
                    <EyeOff aria-hidden="true" />
                    Это не регулярный платёж
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {active.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="text-accent border-border flex min-h-11 w-full items-center border-t px-4 text-sm font-medium"
        >
          {all ? 'Свернуть' : `Показать ещё ${active.length - SHOWN}`}
        </button>
      )}
      {stopped.length > 0 && (
        <p className="text-muted border-border border-t px-4 py-3 text-sm">
          Больше не списываются:{' '}
          {stopped
            .map((r) => `${r.name} (последний ${formatShortDate(r.last.date, today)})`)
            .join(', ')}
        </p>
      )}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => void changeHidden(() => [])}
          className="text-accent border-border flex min-h-11 w-full items-center border-t px-4 text-sm font-medium"
        >
          Вернуть убранные: {hiddenCount}
        </button>
      )}
    </Card>
  );
}

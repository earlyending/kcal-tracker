import { ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { formatLongDate, localDateString } from '../../lib/date';
import { USD_STABLE, valueIn, type RateBook, type ViewCurrency } from '../../lib/finance/convert';
import { KIND_LABEL, formatAmount, formatMoney, formatSignedAmount } from '../../lib/finance/money';
import type { FinTx } from '../../lib/finance/types';
import { cn } from '../../ui/cn';
import { Sheet } from '../../ui/sheet';
import { txTitle } from './txUtils';

export type TxContext = {
  book: RateBook;
  currency: ViewCurrency;
  /** account id → its name */
  names: Map<string, string>;
};

const NEUTRAL = new Set(['transfer', 'exchange', 'ignore']);

/** Value in the view currency, unless the amount is already in it. */
function converted(t: FinTx, ctx: TxContext): number | undefined {
  if (t.currency === ctx.currency) return undefined;
  if (ctx.currency === 'USD' && USD_STABLE.has(t.currency)) return undefined;
  return valueIn(t, ctx.currency, ctx.book);
}

function TxRow({
  t,
  ctx,
  showDate,
  onOpen,
}: {
  t: FinTx;
  ctx: TxContext;
  showDate?: boolean;
  onOpen: () => void;
}) {
  const title = txTitle(t);
  const other = converted(t, ctx);
  const sub = [
    showDate ? formatLongDate(t.date, localDateString()) : undefined,
    t.counterparty ? t.category : undefined,
    ctx.names.get(t.account) ?? t.account,
    t.kind === 'expense' || t.kind === 'income' || title === KIND_LABEL[t.kind]
      ? undefined
      : KIND_LABEL[t.kind],
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <li className="border-border border-t first:border-t-0">
      <button
        type="button"
        onClick={onOpen}
        className="active:bg-surface-2 flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors"
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words">{title}</span>
          <span className="text-muted block text-xs">{sub}</span>
        </span>
        <span className="shrink-0 text-right">
          <span
            className={cn(
              'block font-medium tabular-nums',
              t.amount > 0 && !NEUTRAL.has(t.kind) && 'text-ok',
              NEUTRAL.has(t.kind) && 'text-muted',
            )}
          >
            {formatSignedAmount(t.amount, t.currency)}
          </span>
          {other !== undefined && (
            <span className="text-muted block text-xs tabular-nums">
              ≈ {formatMoney(other, ctx.currency)}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border flex gap-3 border-t py-2.5 first:border-t-0">
      <dt className="text-muted w-28 shrink-0 text-sm">{label}</dt>
      <dd className="min-w-0 flex-1 text-sm break-words">{children}</dd>
    </div>
  );
}

function TxDetails({ t, ctx, onNavigate }: { t: FinTx; ctx: TxContext; onNavigate: () => void }) {
  const rub = t.currency === 'RUB' ? undefined : valueIn(t, 'RUB', ctx.book);
  const usd = USD_STABLE.has(t.currency) ? undefined : valueIn(t, 'USD', ctx.book);
  const linkClass =
    'text-accent active:bg-surface-2 -mx-2 flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-medium';
  return (
    <>
      <p
        className={cn(
          'text-[32px] leading-tight font-bold tracking-tight tabular-nums',
          t.amount > 0 && !NEUTRAL.has(t.kind) && 'text-ok',
        )}
      >
        {formatSignedAmount(t.amount, t.currency)}
      </p>
      {(rub !== undefined || usd !== undefined) && (
        <p className="text-muted mb-3 text-sm tabular-nums">
          ≈{' '}
          {[
            rub === undefined ? undefined : formatMoney(rub, 'RUB'),
            usd === undefined ? undefined : formatMoney(usd, 'USD'),
          ]
            .filter(Boolean)
            .join(' · ')}{' '}
          на дату операции
        </p>
      )}
      <dl className="mt-2">
        <Detail label="Дата">
          {formatLongDate(t.date, localDateString())}
          {t.time ? `, ${t.time}` : ''}
        </Detail>
        <Detail label="Счёт">{ctx.names.get(t.account) ?? t.account}</Detail>
        <Detail label="Тип">{KIND_LABEL[t.kind]}</Detail>
        {t.category && <Detail label="Категория">{t.category}</Detail>}
        {t.counterparty && <Detail label="Получатель">{t.counterparty}</Detail>}
        {t.note && <Detail label="Заметка">{t.note}</Detail>}
        {t.currency !== 'RUB' && t.currency !== 'USD' && (
          <Detail label="Валюта">{formatAmount(Math.abs(t.amount), t.currency)}</Detail>
        )}
      </dl>
      <div className="border-border mt-2 border-t pt-2">
        {t.counterparty && (
          <Link
            to={`/money/ops?q=${encodeURIComponent(t.counterparty)}&p=all`}
            onClick={onNavigate}
            className={linkClass}
          >
            Все операции «{t.counterparty}»
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        )}
        {t.category && (
          <Link
            to={`/money/ops?cat=${encodeURIComponent(t.category)}&p=${t.date.slice(0, 7)}`}
            onClick={onNavigate}
            className={linkClass}
          >
            «{t.category}» за этот месяц
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </>
  );
}

/** Operations as tappable rows; a tap opens the details sheet. */
export function TxList({
  txs,
  ctx,
  showDate,
  className,
}: {
  txs: FinTx[];
  ctx: TxContext;
  showDate?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState<FinTx>();
  return (
    <>
      <ul className={className}>
        {txs.map((t) => (
          <TxRow key={t.id} t={t} ctx={ctx} showDate={showDate} onOpen={() => setOpen(t)} />
        ))}
      </ul>
      <Sheet
        open={open !== undefined}
        onOpenChange={(o) => !o && setOpen(undefined)}
        title={open ? txTitle(open) : ''}
      >
        {open && <TxDetails t={open} ctx={ctx} onNavigate={() => setOpen(undefined)} />}
      </Sheet>
    </>
  );
}

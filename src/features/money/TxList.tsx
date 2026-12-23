import { useState } from 'react';
import { Link } from 'react-router';
import { formatLongDate, localDateString } from '../../lib/date';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { USD_STABLE, valueIn, type RateBook, type ViewCurrency } from '../../lib/finance/convert';
import { KIND_LABEL, formatSignedAmount } from '../../lib/finance/money';
import { categoryOf } from '../../lib/finance/summary';
import type { FinTx } from '../../lib/finance/types';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../ui/cn';
import { Sheet } from '../../ui/sheet';
import { FixForm } from './FixForm';
import { txLook } from './look';
import { Facts, RecordRow } from './parts';
import { txTitle } from './txUtils';
import { amountText, glue, moneyText, shortDate } from './words';

export type TxContext = {
  book: RateBook;
  currency: ViewCurrency;
  /** account id → its name */
  names: Map<string, string>;
  /** For the correction form */
  categories: { spending: string[]; income: string[] };
};

const NEUTRAL = new Set(['transfer', 'exchange', 'ignore']);

/** The sum of a record in the view currency; spending has no minus, what came in has a plus. */
function sumText(t: FinTx, ctx: TxContext): string {
  const value = valueIn(t, ctx.currency, ctx.book);
  const size =
    value === undefined
      ? amountText(Math.abs(t.amount), t.currency)
      : moneyText(Math.abs(value), ctx.currency);
  if (t.amount > 0) return `+${size}`;
  return NEUTRAL.has(t.kind) ? `−${size}` : size;
}

/** The amount in its own currency, when the sum at the right is converted. */
function ownAmount(t: FinTx, ctx: TxContext): string | undefined {
  if (t.currency === ctx.currency) return undefined;
  if (ctx.currency === 'USD' && USD_STABLE.has(t.currency)) return undefined;
  if (valueIn(t, ctx.currency, ctx.book) === undefined) return 'нет курса';
  return amountText(Math.abs(t.amount), t.currency);
}

function TxDetails({ t, ctx, onNavigate }: { t: FinTx; ctx: TxContext; onNavigate: () => void }) {
  const [fixing, setFixing] = useState(false);
  const rub = t.currency === 'RUB' ? undefined : valueIn(t, 'RUB', ctx.book);
  const usd = USD_STABLE.has(t.currency) ? undefined : valueIn(t, 'USD', ctx.book);
  const linkClass =
    'text-body active:bg-pressed flex min-h-[46px] w-full items-center gap-2 px-3.5 text-left font-medium transition-colors duration-150';
  const arrow = <ChevronRight className="text-axis size-[18px] shrink-0" aria-hidden="true" />;
  return (
    <div className="grid gap-3">
      <div>
        <p
          className={cn(
            'text-[32px] leading-tight font-medium tracking-[-0.02em] wrap-anywhere',
            t.amount > 0 && !NEUTRAL.has(t.kind) && 'text-ok',
          )}
        >
          {glue(formatSignedAmount(t.amount, t.currency)).replace('-', '−')}
        </p>
        {(rub !== undefined || usd !== undefined) && (
          <p className="text-muted text-sm">
            ≈{' '}
            {[
              rub === undefined ? undefined : moneyText(rub, 'RUB'),
              usd === undefined ? undefined : moneyText(usd, 'USD'),
            ]
              .filter(Boolean)
              .join(' или ')}{' '}
            на дату операции
          </p>
        )}
      </div>
      <Facts
        rows={[
          [
            'Дата',
            `${formatLongDate(t.date, localDateString())}${t.time ? `, ${t.time}` : ''}`,
          ] as const,
          ['Счёт', ctx.names.get(t.account) ?? t.account] as const,
          ['Тип', KIND_LABEL[t.kind]] as const,
          t.category !== undefined && (['Категория', t.category] as const),
          t.original !== undefined &&
            ([
              'В пакете',
              [KIND_LABEL[t.original.kind], t.original.category].filter(Boolean).join(', '),
            ] as const),
          t.counterparty !== undefined && (['Получатель', t.counterparty] as const),
          t.note !== undefined && (['Заметка', t.note] as const),
        ]}
      />
      {fixing ? (
        <FixForm t={t} categories={ctx.categories} onDone={onNavigate} />
      ) : (
        <div className="panel border-border divide-border divide-y overflow-clip rounded-xl border">
          {t.account === MANUAL_ACCOUNT ? (
            <Link to={`/money/edit/${t.id}`} onClick={onNavigate} className={linkClass}>
              <span className="flex-1">Изменить или удалить запись</span>
              {arrow}
            </Link>
          ) : (
            <button type="button" onClick={() => setFixing(true)} className={linkClass}>
              <span className="flex-1">Исправить категорию или тип</span>
              {arrow}
            </button>
          )}
          {t.counterparty && (
            <Link
              to={`/money/ops?q=${encodeURIComponent(t.counterparty)}&p=all`}
              onClick={onNavigate}
              className={linkClass}
            >
              <span className="min-w-0 flex-1 wrap-anywhere">Все операции «{t.counterparty}»</span>
              {arrow}
            </Link>
          )}
          {t.category && (
            <Link
              to={`/money/ops?cat=${encodeURIComponent(t.category)}&p=${t.date.slice(0, 7)}`}
              onClick={onNavigate}
              className={linkClass}
            >
              <span className="min-w-0 flex-1 wrap-anywhere">«{t.category}» за этот месяц</span>
              {arrow}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** Operations as calm rows: icon of the category, name, date, sum. A press opens the details. */
export function TxList({
  txs,
  ctx,
  showDate,
  showAccount,
  bare,
  inTray,
  className,
}: {
  txs: FinTx[];
  ctx: TxContext;
  showDate?: boolean;
  showAccount?: boolean;
  /** Inside an open category: no icons, no lines */
  bare?: boolean;
  inTray?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState<FinTx>();
  return (
    <>
      <ul className={cn(!bare && 'divide-border divide-y', className)}>
        {txs.map((t) => {
          const look = txLook(t);
          const title = txTitle(t);
          const kind =
            t.kind === 'expense' || t.kind === 'income' || title === KIND_LABEL[t.kind]
              ? undefined
              : KIND_LABEL[t.kind].toLowerCase();
          const note = [
            showDate ? shortDate(t.date, localDateString()) : undefined,
            showAccount ? (ctx.names.get(t.account) ?? t.account) : undefined,
            kind,
            ownAmount(t, ctx),
          ].filter(Boolean);
          return (
            <li key={t.id}>
              <RecordRow
                {...(bare ? {} : look)}
                hidden={
                  bare || title === categoryOf(t) || NEUTRAL.has(t.kind) ? undefined : categoryOf(t)
                }
                title={title}
                note={note.join(', ')}
                sum={sumText(t, ctx)}
                tone={NEUTRAL.has(t.kind) ? 'quiet' : t.amount > 0 ? 'in' : undefined}
                onClick={() => setOpen(t)}
                bare={bare}
                inTray={inTray}
              />
            </li>
          );
        })}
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

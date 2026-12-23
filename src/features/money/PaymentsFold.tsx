import { Repeat } from 'lucide-react';
import { formatShortDate } from '../../lib/date';
import { daysInMonth } from '../../lib/finance/review';
import type { Recurring } from '../../lib/finance/recurring';
import { Fold, TrayText } from '../../ui/Fold';
import { useCalendarToday } from '../../ui/useToday';
import { TextLink, TrayList } from './parts';
import { changeHidden, paymentText, paymentValue, useRecurringSheet } from './recurringParts';
import type { TxContext } from './TxList';
import { moneyText, monthOf, shortDate } from './words';

/** «Платежи ⌄ следующий 1 янв 32 000 ₽»: subscriptions and regular bills, whatever period is open. */
export function PaymentsFold({
  found,
  hiddenKeys,
  ctx,
}: {
  found: Recurring[];
  hiddenKeys: string[];
  ctx: TxContext;
}) {
  const today = useCalendarToday();
  const { show, sheet } = useRecurringSheet(ctx);
  if (found.length === 0) return null;
  const visible = found.filter((r) => !hiddenKeys.includes(r.key));
  const hidden = found.length - visible.length;
  const active = visible
    .filter((r) => r.active)
    .sort(
      (a, b) =>
        a.next.localeCompare(b.next) || (paymentValue(b, ctx) ?? 0) - (paymentValue(a, ctx) ?? 0),
    );
  const stopped = visible.filter((r) => !r.active);
  const next = active[0];

  const money = (v: number) => moneyText(v, ctx.currency);
  const perMonth = active.reduce((s, r) => s + (paymentValue(r, ctx) ?? 0) / r.months, 0);
  const unknown = active.filter((r) => paymentValue(r, ctx) === undefined).length;
  const end = `${today.slice(0, 7)}-${daysInMonth(today.slice(0, 7))}`;
  const ahead = active
    .filter((r) => r.next <= end)
    .reduce((s, r) => s + (paymentValue(r, ctx) ?? 0), 0);

  return (
    <Fold
      icon={Repeat}
      tint="cat-subs"
      title="Платежи"
      {...(next
        ? {
            hint: (
              <>
                <span className="narrow:hidden">следующий </span>
                {shortDate(next.next, next.months === 12 ? today : undefined)}
              </>
            ),
            answer: paymentText(next, ctx),
          }
        : { hint: 'сейчас нет' })}
    >
      {active.length > 0 && (
        <TrayText>
          <span data-testid="recurring-total">
            До конца {monthOf(today)}{' '}
            {ahead > 0 ? `ещё ${money(ahead)}` : 'регулярных платежей больше нет'}. В месяц{' '}
            {money(perMonth)}, за год {money(perMonth * 12)}
            {unknown > 0 && `, без курса: ${unknown}`}
          </span>
        </TrayText>
      )}
      {active.length > 0 && (
        <TrayList>
          {active.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => show(r)}
                className="narrow:grid-cols-[46px_minmax(0,1fr)_auto] narrow:gap-1.5 narrow:text-sm active:bg-raised text-body grid min-h-11 w-full grid-cols-[54px_minmax(0,1fr)_auto] items-center gap-2 px-3.5 py-1.5 text-left transition-colors duration-150"
              >
                <span className="text-muted text-sm whitespace-nowrap">{shortDate(r.next)}</span>
                <span className="wrap-anywhere">
                  {r.name}
                  {r.months === 12 && r.next.slice(0, 4) !== today.slice(0, 4) && (
                    <span className="text-note text-muted block">
                      раз в год, {r.next.slice(0, 4)}
                    </span>
                  )}
                  {r.previousAmount !== undefined && (
                    <span className="text-note text-muted block">
                      {r.last.amount < r.previousAmount ? 'стало больше' : 'стало меньше'}
                    </span>
                  )}
                </span>
                <b className="narrow:text-body text-base font-semibold whitespace-nowrap">
                  {paymentText(r, ctx)}
                </b>
              </button>
            </li>
          ))}
        </TrayList>
      )}
      {stopped.length > 0 && (
        <p className="text-muted border-border -mx-3.5 border-t px-3.5 pt-2.5 text-sm text-pretty first:-mt-2.5 first:border-t-0 last:-mb-0.5">
          Больше не списываются:{' '}
          {stopped
            .map((r) => `${r.name} (последний ${formatShortDate(r.last.date, today)})`)
            .join(', ')}
        </p>
      )}
      {hidden > 0 && (
        <TextLink className="-mb-2" onClick={() => void changeHidden(() => [])}>
          Вернуть убранные: {hidden}
        </TextLink>
      )}
      {sheet}
    </Fold>
  );
}

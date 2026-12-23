import { useState } from 'react';
import { db } from '../../lib/db/db';
import { valueIn } from '../../lib/finance/convert';
import type { Recurring } from '../../lib/finance/recurring';
import { Sheet } from '../../ui/sheet';
import { useToast } from '../../ui/Toast';
import { RecurringDetails } from './RecurringDetails';
import type { TxContext } from './TxList';
import { HIDDEN_RECURRING_KEY } from './useMoney';
import { amountText, moneyText } from './words';

/** What one payment takes, in the view currency; undefined: no rate. */
export const paymentValue = (r: Recurring, ctx: TxContext) => {
  const value = valueIn(r.last, ctx.currency, ctx.book);
  return value === undefined ? undefined : -value;
};
export const paymentText = (r: Recurring, ctx: TxContext) => {
  const value = paymentValue(r, ctx);
  return value === undefined
    ? amountText(-r.last.amount, r.last.currency)
    : moneyText(value, ctx.currency);
};

export async function changeHidden(change: (keys: string[]) => string[]) {
  await db.transaction('rw', db.settings, async () => {
    const value = (await db.settings.get(HIDDEN_RECURRING_KEY))?.value;
    await db.settings.put({
      key: HIDDEN_RECURRING_KEY,
      value: change(Array.isArray(value) ? (value as string[]) : []),
    });
  });
}

/** One regular payment: its rhythm, the last payments, «это не регулярный платёж». */
export function useRecurringSheet(ctx: TxContext) {
  const toast = useToast();
  const [shown, setShown] = useState<Recurring>();
  function hide(r: Recurring) {
    setShown(undefined);
    void changeHidden((keys) => [...keys, r.key]);
    toast({
      text: `Убрано из регулярных: ${r.name}`,
      done: true,
      actionLabel: 'Отменить',
      onAction: () => void changeHidden((keys) => keys.filter((k) => k !== r.key)),
    });
  }
  return {
    show: setShown,
    sheet: (
      <Sheet
        open={shown !== undefined}
        onOpenChange={(o) => !o && setShown(undefined)}
        title={shown?.name ?? ''}
      >
        {shown && <RecurringDetails r={shown} ctx={ctx} onHide={() => hide(shown)} />}
      </Sheet>
    ),
  };
}

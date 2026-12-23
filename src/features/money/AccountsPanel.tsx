import { Wallet } from 'lucide-react';
import type { Holding } from '../../lib/finance/capital';
import type { ViewCurrency } from '../../lib/finance/convert';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import type { FinAccount, FinBalance } from '../../lib/finance/types';
import { Panel, PanelStrip } from '../../ui/Panel';
import { useCalendarToday } from '../../ui/useToday';
import { accountLook, assetLook } from './look';
import { RecordRow } from './parts';
import { holdsText, moneyText, shortDate } from './words';

/** Accounts with what they hold; a press opens the account with its operations. */
export function AccountsPanel({
  accounts,
  balances,
  holdings,
  currency,
  newestBalance,
  countDebts,
}: {
  accounts: FinAccount[];
  balances: Map<string, FinBalance[]>;
  holdings: Holding[];
  currency: ViewCurrency;
  /** The day of the freshest balance: an older one is named */
  newestBalance?: string;
  countDebts: boolean;
}) {
  const today = useCalendarToday();
  const rows = accounts
    .map((a) => {
      const own = holdings.filter((h) => h.account.id === a.id);
      const values = own.map((h) => h.value);
      const held = [...(balances.get(a.id) ?? [])].sort((x, y) => {
        const of = (b: FinBalance) => own.find((h) => h.asset === b.asset)?.value ?? 0;
        return of(y) - of(x);
      });
      const known = values.every((v) => v !== undefined);
      return {
        a,
        held,
        value: known ? values.reduce((s: number, v) => s + (v ?? 0), 0) : undefined,
        date: held.reduce((max, b) => (b.date > max ? b.date : max), ''),
      };
    })
    .sort(
      (x, y) =>
        Number(y.held.length > 0) - Number(x.held.length > 0) || (y.value ?? 0) - (x.value ?? 0),
    );
  return (
    <Panel>
      <PanelStrip icon={Wallet} title="Счета и кошельки" />
      <ul className="divide-border divide-y">
        {rows.map(({ a, held, value, date }) => {
          const look = accountLook(a);
          const plain = held.length === 1 && held[0]?.asset === currency;
          const note = [
            a.kind === 'debt' && !countDebts ? 'не входит в капитал' : '',
            held.length > 0 && !plain ? holdsText(held) : '',
            held.length > 0 && newestBalance && date < newestBalance
              ? `на ${shortDate(date, today)}`
              : '',
            held.length > 0
              ? ''
              : a.id === MANUAL_ACCOUNT
                ? 'без остатка'
                : 'остатка нет, в сумму не вошло',
          ].filter(Boolean);
          return (
            <li key={a.id}>
              <RecordRow
                icon={look.icon}
                tint={held.length === 1 ? assetLook((held[0] as FinBalance).asset).tint : look.tint}
                title={a.name}
                note={note.join(', ')}
                sum={
                  held.length === 0
                    ? undefined
                    : value === undefined
                      ? 'нет цены'
                      : moneyText(value, currency)
                }
                to={`/money/ops?acc=${encodeURIComponent(a.id)}&p=all`}
              />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

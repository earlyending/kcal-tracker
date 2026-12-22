import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { formatShortDate } from '../../lib/date';
import type { Holding } from '../../lib/finance/capital';
import type { ViewCurrency } from '../../lib/finance/convert';
import { ACCOUNT_KIND_LABEL, formatAmount, formatMoney } from '../../lib/finance/money';
import type { FinAccount, FinBalance, FinTx } from '../../lib/finance/types';
import { Card } from '../../ui/controls';
import { useToday } from '../../ui/useToday';

const BALANCES_SHOWN = 4;

/** «15 300 ₽ на 12 дек»: several coins of a wallet in one line */
function balanceText(list: FinBalance[], today: string): string {
  const last = list.reduce((max, b) => (b.date > max ? b.date : max), '');
  const amounts = list.slice(0, BALANCES_SHOWN).map((b) => formatAmount(b.amount, b.asset));
  const rest = list.length - amounts.length;
  return `${amounts.join(' · ')}${rest > 0 ? ` и ещё ${rest}` : ''} на ${formatShortDate(last, today)}`;
}

/** Accounts with what they hold; a tap opens their operations. */
export function AccountsCard({
  accounts,
  txs,
  balances,
  holdings,
  currency,
}: {
  accounts: FinAccount[];
  txs: FinTx[];
  balances: Map<string, FinBalance[]>;
  holdings: Holding[];
  currency: ViewCurrency;
}) {
  const today = useToday();
  const stats = new Map<string, { count: number; last?: string }>();
  for (const t of txs) {
    const s = stats.get(t.account) ?? { count: 0 };
    s.count++;
    if (!s.last || t.date > s.last) s.last = t.date;
    stats.set(t.account, s);
  }
  return (
    <Card>
      <h2 className="mb-2 font-semibold">Счета и кошельки</h2>
      <ul>
        {accounts.map((a) => {
          const s = stats.get(a.id);
          const held = balances.get(a.id) ?? [];
          const values = holdings.filter((h) => h.account.id === a.id).map((h) => h.value);
          const value = values.every((v) => v !== undefined)
            ? values.reduce((sum, v) => sum + v, 0)
            : undefined;
          return (
            <li key={a.id} className="border-border border-t first:border-t-0">
              <Link
                to={`/money/ops?acc=${encodeURIComponent(a.id)}&p=all`}
                className="active:bg-surface-2 -mx-2 flex min-h-12 items-center gap-2 rounded-xl px-2 py-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block">{a.name}</span>
                  <span className="text-muted block text-xs">
                    {ACCOUNT_KIND_LABEL[a.kind]} · {a.currency}
                    {s
                      ? ` · операций ${s.count}${s.last ? `, последняя ${formatShortDate(s.last, today)}` : ''}`
                      : ' · без операций'}
                  </span>
                  {held.length > 0 && (
                    <span className="block text-xs tabular-nums">{balanceText(held, today)}</span>
                  )}
                </span>
                {held.length > 0 && value !== undefined && (
                  <span className="shrink-0 font-medium tabular-nums">
                    {formatMoney(value, currency)}
                  </span>
                )}
                <ChevronRight aria-hidden="true" className="text-muted/70 size-4 shrink-0" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

import { ChevronRight, ListOrdered, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { formatShortDate } from '../../lib/date';
import { ACCOUNT_KIND_LABEL, formatMoney } from '../../lib/finance/money';
import { monthRange, periodTotals } from '../../lib/finance/summary';
import type { FinAccount, FinTx } from '../../lib/finance/types';
import { Card, Segmented } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { PageTitle } from '../../ui/Placeholder';
import { ImportCard } from './ImportCard';
import { CURRENCY_OPTIONS, useMoneyData, useViewCurrency } from './useMoney';

const MONTHS = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

function monthTitle(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  return `${MONTHS[m - 1] ?? ''} ${y}`;
}

function EmptyState() {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <IconTile icon={Wallet} tone="emerald" />
        <h2 className="font-semibold">Здесь будут ваши деньги</h2>
      </div>
      <ol className="text-muted list-decimal space-y-1.5 pl-5 text-sm">
        <li>Откройте «Инструкция для Claude» ниже и скопируйте текст в чат со сводкой.</li>
        <li>Попросите Claude: «файл для трекера».</li>
        <li>Сохраните файл в «Файлы» или скопируйте текст ответа.</li>
        <li>Нажмите «Файл…» или «Вставить» и проверьте, что изменится.</li>
      </ol>
      <p className="text-muted mt-3 text-sm">
        Всё хранится только на этом телефоне. Посчитать траты можно и без интернета.
      </p>
    </Card>
  );
}

function AccountsCard({ accounts, txs }: { accounts: FinAccount[]; txs: FinTx[] }) {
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
          return (
            <li key={a.id} className="border-border border-t py-2.5 first:border-t-0">
              <div className="flex items-baseline justify-between gap-2">
                <span>{a.name}</span>
                <span className="text-muted shrink-0 text-sm">{a.currency}</span>
              </div>
              <p className="text-muted text-xs">
                {ACCOUNT_KIND_LABEL[a.kind]}
                {s
                  ? ` · операций ${s.count}${s.last ? `, последняя ${formatShortDate(s.last)}` : ''}`
                  : ' · без операций'}
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function MoneyPage() {
  const data = useMoneyData();
  const [currency, setCurrency] = useViewCurrency();
  if (!data) return null;
  const hasData = data.txs.length > 0 || data.accounts.length > 0;

  // the month of the newest operation: packages come every few weeks, «this month» may be empty
  const newest = data.txs.reduce<string | undefined>(
    (max, t) => (!max || t.date > max ? t.date : max),
    undefined,
  );
  const month = newest ? monthRange(newest) : undefined;
  const totals = month
    ? periodTotals(data.txs, currency, data.book, month.from, month.to)
    : undefined;

  return (
    <section>
      <PageTitle>Деньги</PageTitle>
      {!hasData && <EmptyState />}
      {hasData && (
        <>
          <div className="mb-3">
            <Segmented
              label="Валюта"
              size="sm"
              value={currency}
              options={CURRENCY_OPTIONS}
              onChange={setCurrency}
            />
          </div>
          {month && totals && newest && (
            <Card>
              <h2 className="font-semibold">{monthTitle(month.from)}</h2>
              <p className="text-muted mb-3 text-xs">по {formatShortDate(newest)}</p>
              <p className="text-muted text-sm">Потрачено</p>
              <p
                data-testid="money-spent"
                className="text-[40px] leading-none font-bold tracking-tight tabular-nums"
              >
                {formatMoney(totals.spent, currency)}
              </p>
              <div className="border-border mt-4 grid grid-cols-2 gap-3 border-t pt-3">
                <div>
                  <p className="text-muted text-sm">Заработано</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {formatMoney(totals.earned, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-muted text-sm">Разница</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {totals.net > 0 ? '+' : ''}
                    {formatMoney(totals.net, currency)}
                  </p>
                </div>
              </div>
              {totals.unconverted > 0 && (
                <p className="text-warning mt-3 text-xs">
                  Без курса и не вошли в сумму: {totals.unconverted} операций. Попросите Claude
                  добавить курсы (rates) в пакет.
                </p>
              )}
              <p className="text-muted mt-3 text-xs">
                Переводы между своими счетами и обмены не считаются ни тратой, ни доходом.
              </p>
            </Card>
          )}
          <Link
            to="/money/ops"
            className="surface-card active:bg-surface-2 mb-3 flex min-h-[52px] items-center gap-3 rounded-xl px-4"
          >
            <IconTile icon={ListOrdered} tone="emerald" size="sm" />
            <span className="flex-1">Все операции</span>
            <span className="text-muted text-sm tabular-nums">{data.txs.length}</span>
            <ChevronRight aria-hidden="true" className="text-muted/70 size-4" />
          </Link>
          {data.accounts.length > 0 && <AccountsCard accounts={data.accounts} txs={data.txs} />}
        </>
      )}
      <ImportCard {...(data.lastImport ? { lastImport: data.lastImport } : {})} />
    </section>
  );
}

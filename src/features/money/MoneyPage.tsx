import { ChevronRight, History, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { formatShortDate } from '../../lib/date';
import { ACCOUNT_KIND_LABEL, formatAmount, formatMoney } from '../../lib/finance/money';
import {
  inPeriod,
  periodInWords,
  periodParam,
  periodRange,
  shiftPeriod,
  type Period,
} from '../../lib/finance/period';
import { changePercent, periodTotals } from '../../lib/finance/summary';
import type { FinAccount, FinBalance, FinTx } from '../../lib/finance/types';
import { Card, Segmented } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { PageTitle } from '../../ui/Placeholder';
import { useToday } from '../../ui/useToday';
import { CategoriesCard } from './CategoriesCard';
import { ImportCard } from './ImportCard';
import { PeriodBar } from './PeriodBar';
import { TxList, type TxContext } from './TxList';
import { byNewest } from './txUtils';
import {
  CURRENCY_OPTIONS,
  newestDate,
  useMoneyData,
  usePeriod,
  useViewCurrency,
  type MoneyData,
} from './useMoney';

const RECENT = 5;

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

function SummaryCard({
  data,
  period,
  ctx,
  newest,
}: {
  data: MoneyData;
  period: Period;
  ctx: TxContext;
  newest?: string;
}) {
  const { from, to } = periodRange(period);
  const totals = periodTotals(data.txs, ctx.currency, data.book, from, to);
  const prevPeriod = shiftPeriod(period, -1);
  const prev =
    period.kind === 'all'
      ? undefined
      : periodTotals(
          data.txs,
          ctx.currency,
          data.book,
          periodRange(prevPeriod).from,
          periodRange(prevPeriod).to,
        );
  const change = prev ? changePercent(totals.spent, prev.spent) : undefined;
  const partial = newest && to && newest < to && inPeriod(period, newest);
  return (
    <Card>
      <p className="text-muted text-sm">
        Потрачено{partial ? ` · данные по ${formatShortDate(newest)}` : ''}
      </p>
      <p
        data-testid="money-spent"
        className="text-[40px] leading-none font-bold tracking-tight tabular-nums"
      >
        {formatMoney(totals.spent, ctx.currency)}
      </p>
      {change !== undefined && Math.abs(change) >= 1 && (
        <p className="text-muted mt-1.5 text-sm" data-testid="money-change">
          {change > 0 ? '▲' : '▼'} на {Math.round(Math.abs(change))} %{' '}
          {change > 0 ? 'больше' : 'меньше'}, чем {periodInWords(prevPeriod, period)}
        </p>
      )}
      <div className="border-border mt-4 grid grid-cols-2 gap-3 border-t pt-3">
        <div>
          <p className="text-muted text-sm">Заработано</p>
          <p className="text-lg font-semibold tabular-nums">
            {formatMoney(totals.earned, ctx.currency)}
          </p>
        </div>
        <div>
          <p className="text-muted text-sm">Разница</p>
          <p className="text-lg font-semibold tabular-nums">
            {totals.net > 0 ? '+' : ''}
            {formatMoney(totals.net, ctx.currency)}
          </p>
        </div>
      </div>
      {totals.unconverted > 0 && (
        <p className="text-warning mt-3 text-xs">
          Без курса и не вошли в сумму: {totals.unconverted} операций. Попросите Claude добавить
          курсы (rates) в пакет.
        </p>
      )}
      {totals.counted === 0 && (
        <p className="text-muted mt-3 text-sm">За этот период трат и доходов нет.</p>
      )}
    </Card>
  );
}

function RecentCard({ txs, period, ctx }: { txs: FinTx[]; period: Period; ctx: TxContext }) {
  const inside = txs.filter((t) => inPeriod(period, t.date)).sort(byNewest);
  if (inside.length === 0) return null;
  return (
    <Card className="px-0 pb-0">
      <div className="mb-2 flex items-center gap-3 px-4">
        <IconTile icon={History} tone="emerald" size="sm" />
        <h2 className="font-semibold">Последние операции</h2>
      </div>
      <TxList txs={inside.slice(0, RECENT)} ctx={ctx} showDate className="border-border border-t" />
      <Link
        to={`/money/ops?p=${periodParam(period)}`}
        className="text-accent border-border flex min-h-12 items-center gap-1 border-t px-4 text-sm font-medium"
      >
        Все операции за период ({inside.length})
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </Card>
  );
}

const BALANCES_SHOWN = 4;

/** «15 300 ₽ на 12 дек»: several coins of a wallet in one line */
function balanceText(list: FinBalance[], today: string): string {
  const last = list.reduce((max, b) => (b.date > max ? b.date : max), '');
  const amounts = list.slice(0, BALANCES_SHOWN).map((b) => formatAmount(b.amount, b.asset));
  const rest = list.length - amounts.length;
  return `${amounts.join(' · ')}${rest > 0 ? ` и ещё ${rest}` : ''} на ${formatShortDate(last, today)}`;
}

function AccountsCard({
  accounts,
  txs,
  balances,
}: {
  accounts: FinAccount[];
  txs: FinTx[];
  balances: Map<string, FinBalance[]>;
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
                      ? ` · операций ${s.count}${s.last ? `, последняя ${formatShortDate(s.last)}` : ''}`
                      : ' · без операций'}
                  </span>
                  {held.length > 0 && (
                    <span className="block text-xs tabular-nums">{balanceText(held, today)}</span>
                  )}
                </span>
                <ChevronRight aria-hidden="true" className="text-muted/70 size-4" />
              </Link>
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
  const newest = data ? newestDate(data.txs) : undefined;
  const [period, setPeriod] = usePeriod(newest);
  if (!data) return null;
  const hasData = data.txs.length > 0 || data.accounts.length > 0;
  const ctx: TxContext = {
    book: data.book,
    currency,
    names: new Map(data.accounts.map((a) => [a.id, a.name])),
  };

  return (
    <section>
      <PageTitle>Деньги</PageTitle>
      {!hasData && <EmptyState />}
      {hasData && (
        <>
          <div className="mb-2">
            <Segmented
              label="Валюта"
              size="sm"
              value={currency}
              options={CURRENCY_OPTIONS}
              onChange={setCurrency}
            />
          </div>
          <PeriodBar period={period} onChange={setPeriod} newest={newest} />
          <SummaryCard data={data} period={period} ctx={ctx} newest={newest} />
          <CategoriesCard side="spending" txs={data.txs} period={period} ctx={ctx} />
          <RecentCard txs={data.txs} period={period} ctx={ctx} />
          <CategoriesCard side="income" txs={data.txs} period={period} ctx={ctx} />
          {data.accounts.length > 0 && (
            <AccountsCard accounts={data.accounts} txs={data.txs} balances={data.balances} />
          )}
        </>
      )}
      <ImportCard
        accounts={data.accounts}
        lastImport={data.lastImport}
        lastBackupAt={data.lastBackupAt}
      />
    </section>
  );
}

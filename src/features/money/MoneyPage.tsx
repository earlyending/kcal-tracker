import { ChevronRight, History, Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formatShortDate } from '../../lib/date';
import { formatMoney } from '../../lib/finance/money';
import { savingsRate, topSpending } from '../../lib/finance/months';
import {
  coversStart,
  inPeriod,
  periodInWords,
  periodParam,
  periodRange,
  previousRange,
  shiftPeriod,
  type Period,
} from '../../lib/finance/period';
import { changePercent, periodTotals } from '../../lib/finance/summary';
import type { FinTx } from '../../lib/finance/types';
import { ButtonLink } from '../../ui/button';
import { Card, Segmented } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { PageTitle } from '../../ui/Placeholder';
import { BudgetSection } from './BudgetSection';
import { CapitalSection } from './CapitalSection';
import { CategoriesCard } from './CategoriesCard';
import { ImportCard } from './ImportCard';
import { MonthsCard } from './MonthsCard';
import { PeriodBar } from './PeriodBar';
import { RecurringCard } from './RecurringCard';
import { StartCard } from './StartCard';
import { TxList, type TxContext } from './TxList';
import { byNewest, usedCategories } from './txUtils';
import {
  CURRENCY_OPTIONS,
  coverage,
  newestDate,
  useMoneyData,
  usePeriod,
  useViewCurrency,
  type MoneyData,
} from './useMoney';

const OPS_SHOWN = 5;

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
      <p className="mt-3 text-sm">
        <Link to="/money/add" className="text-accent font-medium">
          Записать трату вручную
        </Link>
      </p>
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
  oldest,
  newest,
}: {
  data: MoneyData;
  period: Period;
  ctx: TxContext;
  oldest?: string;
  newest?: string;
}) {
  const { from, to } = periodRange(period);
  const totals = periodTotals(data.txs, ctx.currency, data.book, from, to);
  const prevRange = previousRange(period, newest);
  const prev =
    prevRange &&
    coversStart(prevRange.from, oldest) &&
    // the statements have not reached this period yet: nothing to compare
    newest !== undefined &&
    newest >= (from ?? '') &&
    periodTotals(data.txs, ctx.currency, data.book, prevRange.from, prevRange.to);
  const change = prev ? changePercent(totals.spent, prev.spent) : undefined;
  const rate = savingsRate(totals.spent, totals.earned);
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
          {change > 0 ? 'больше' : 'меньше'}, чем {prevRange?.sameDays ? 'за те же дни ' : ''}
          {periodInWords(shiftPeriod(period, -1), period)}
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
      {rate !== undefined && (
        <p className="text-muted mt-2 text-sm" data-testid="money-savings">
          {rate >= 0
            ? `Сбережения: ${Math.round(rate)} % дохода`
            : `Потрачено больше, чем заработано: ${Math.round(100 - rate)} % дохода`}
        </p>
      )}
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

type OpsView = 'top' | 'recent';
const OPS_VIEWS: { value: OpsView; title: string }[] = [
  { value: 'top', title: 'Крупные траты' },
  { value: 'recent', title: 'Последние' },
];

function OperationsCard({ txs, period, ctx }: { txs: FinTx[]; period: Period; ctx: TxContext }) {
  const [view, setView] = useState<OpsView>('top');
  const inside = txs.filter((t) => inPeriod(period, t.date)).sort(byNewest);
  if (inside.length === 0) return null;
  const { from, to } = periodRange(period);
  const top = topSpending(txs, ctx.currency, ctx.book, from, to);
  const shown = view === 'top' ? top : inside;
  return (
    <Card className="px-0 pb-0">
      <div className="mb-2 flex items-center gap-3 px-4">
        <IconTile icon={History} tone="emerald" size="sm" />
        <h2 className="font-semibold">Операции</h2>
      </div>
      <div className="mb-3 px-4">
        <Segmented
          label="Какие операции"
          size="sm"
          value={view}
          options={OPS_VIEWS}
          onChange={setView}
        />
      </div>
      {shown.length > 0 ? (
        <TxList
          txs={shown.slice(0, OPS_SHOWN)}
          ctx={ctx}
          showDate
          className="border-border border-t"
        />
      ) : (
        <p className="text-muted border-border border-t px-4 py-3 text-sm">
          Покупок за этот период нет.
        </p>
      )}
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

type Tab = 'spending' | 'budget' | 'capital';
const TABS: { value: Tab; title: string }[] = [
  { value: 'spending', title: 'Траты' },
  { value: 'budget', title: 'Бюджет' },
  { value: 'capital', title: 'Капитал' },
];

export function MoneyPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'spending';
  const data = useMoneyData();
  const [currency, setCurrency] = useViewCurrency();
  const newest = data ? newestDate(data.txs) : undefined;
  const { oldest, newest: covered } = data ? coverage(data.txs) : {};
  const [period, setPeriod] = usePeriod(newest);
  if (!data) return null;
  const hasData = data.txs.length > 0 || data.accounts.length > 0;
  const ctx: TxContext = {
    book: data.book,
    currency,
    names: new Map(data.accounts.map((a) => [a.id, a.name])),
    categories: usedCategories(data.txs),
  };

  return (
    <section>
      <PageTitle>Деньги</PageTitle>
      {!hasData && data.hiddenTxs === 0 && <EmptyState />}
      {!hasData && data.hiddenTxs > 0 && (
        <Card>
          <p className="text-sm">
            Все операции раньше начала учёта, поэтому они скрыты. Дату можно изменить внизу.
          </p>
        </Card>
      )}
      {hasData && (
        <>
          <div className="mb-2">
            <Segmented
              label="Раздел"
              value={tab}
              options={TABS}
              onChange={(t) =>
                setParams(
                  (prev) => {
                    const next = new URLSearchParams(prev);
                    if (t === 'spending') next.delete('tab');
                    else next.set('tab', t);
                    return next;
                  },
                  { replace: true },
                )
              }
            />
          </div>
          <div className="mb-2">
            <Segmented
              label="Валюта"
              size="sm"
              value={currency}
              options={CURRENCY_OPTIONS}
              onChange={setCurrency}
            />
          </div>
          {tab === 'budget' && (
            <BudgetSection
              data={data}
              ctx={ctx}
              period={period}
              onPeriod={setPeriod}
              newest={newest}
            />
          )}
          {tab === 'capital' && (
            <CapitalSection data={data} ctx={ctx} oldest={oldest} newest={covered} />
          )}
        </>
      )}
      {hasData && tab === 'spending' && (
        <>
          <ButtonLink to="/money/add" variant="secondary" size="lg" block className="mb-3">
            <Plus aria-hidden="true" />
            Записать трату или доход
          </ButtonLink>
          <PeriodBar period={period} onChange={setPeriod} newest={newest} />
          <SummaryCard data={data} period={period} ctx={ctx} oldest={oldest} newest={covered} />
          {oldest && newest && (
            <MonthsCard
              txs={data.txs}
              period={period}
              onChange={setPeriod}
              ctx={ctx}
              oldest={oldest}
              newest={newest}
              covered={covered}
            />
          )}
          <CategoriesCard side="spending" txs={data.txs} period={period} ctx={ctx} />
          <RecurringCard txs={data.txs} ctx={ctx} />
          <OperationsCard txs={data.txs} period={period} ctx={ctx} />
          <CategoriesCard side="income" txs={data.txs} period={period} ctx={ctx} />
        </>
      )}
      {(tab === 'spending' || !hasData) && (
        <ImportCard
          accounts={data.allAccounts}
          start={data.start.from}
          lastImport={data.lastImport}
          lastBackupAt={data.lastBackupAt}
        />
      )}
      {(tab === 'spending' || !hasData) && data.allAccounts.length > 0 && <StartCard data={data} />}
    </section>
  );
}

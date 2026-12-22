import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { formatDayTitle } from '../../lib/date';
import { valueIn } from '../../lib/finance/convert';
import { formatMoney } from '../../lib/finance/money';
import { inPeriod, periodParam } from '../../lib/finance/period';
import { SPENDING_KINDS, categoryOf } from '../../lib/finance/summary';
import type { FinTx } from '../../lib/finance/types';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { Segmented } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useToday } from '../../ui/useToday';
import { PeriodBar } from './PeriodBar';
import { TxList, type TxContext } from './TxList';
import { byNewest, usedCategories } from './txUtils';
import { newestDate, useMoneyData, usePeriod, useViewCurrency } from './useMoney';

const PAGE = 150;
/** The address is written when typing pauses: Safari limits how often it may change */
const URL_DELAY_MS = 300;

type KindFilter = 'all' | 'spending' | 'income' | 'other';
const KIND_OPTIONS: { value: KindFilter; title: string }[] = [
  { value: 'all', title: 'Все' },
  { value: 'spending', title: 'Траты' },
  { value: 'income', title: 'Доходы' },
  { value: 'other', title: 'Переводы' },
];

function matchesKind(t: FinTx, k: KindFilter): boolean {
  if (k === 'all') return true;
  if (k === 'spending') return SPENDING_KINDS.has(t.kind);
  if (k === 'income') return t.kind === 'income';
  return !SPENDING_KINDS.has(t.kind) && t.kind !== 'income';
}

const selectClass =
  'bg-bg border-input min-h-10 w-full min-w-0 appearance-none truncate rounded-full border px-3.5 text-sm outline-none focus:border-ring';

export function OpsPage() {
  const data = useMoneyData();
  const [currency] = useViewCurrency();
  const newest = data ? newestDate(data.txs) : undefined;
  const [period] = usePeriod(newest);
  const [params, setParams] = useSearchParams();
  const [shown, setShown] = useState(PAGE);
  const today = useToday();

  const q = params.get('q') ?? '';
  // The field has its own text: a value that goes through the address comes back late and moves
  // the cursor to the end. Links and «Сбросить» change the address, then the field follows it.
  const [text, setText] = useState(q);
  const [typing, setTyping] = useState(false);
  const [seenQ, setSeenQ] = useState(q);
  if (q !== seenQ) {
    setSeenQ(q);
    if (!typing) setText(q);
  }
  const account = params.get('acc') ?? '';
  const category = params.get('cat') ?? '';
  const kindParam = params.get('kind');
  const kind: KindFilter = KIND_OPTIONS.some((o) => o.value === kindParam)
    ? (kindParam as KindFilter)
    : 'all';

  function setParam(key: string, value: string) {
    if (key !== 'q') setShown(PAGE);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        // the typed text goes along: `prev` may not have it yet
        for (const [k, v] of [['q', text] as const, [key, value] as const]) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        return next;
      },
      { replace: true },
    );
  }

  function writeSearch() {
    if (text !== q) setParam('q', text);
  }
  useEffect(() => {
    if (!typing) return;
    const timer = window.setTimeout(writeSearch, URL_DELAY_MS);
    return () => window.clearTimeout(timer);
  });

  const inPeriodTxs = useMemo(
    () => (data?.txs ?? []).filter((t) => inPeriod(period, t.date)),
    [data, period],
  );

  const categories = useMemo(
    () => [...new Set(inPeriodTxs.map(categoryOf))].sort((a, b) => a.localeCompare(b, 'ru')),
    [inPeriodTxs],
  );

  const filtered = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return inPeriodTxs
      .filter(
        (t) =>
          (!account || t.account === account) &&
          matchesKind(t, kind) &&
          (!category || categoryOf(t) === category) &&
          (!needle ||
            [t.counterparty, t.category, t.note].some((s) => s?.toLowerCase().includes(needle))),
      )
      .sort(byNewest);
  }, [inPeriodTxs, account, kind, category, text]);

  if (!data) return null;
  const ctx: TxContext = {
    book: data.book,
    currency,
    names: new Map(data.accounts.map((a) => [a.id, a.name])),
    categories: usedCategories(data.txs),
  };
  const visible = filtered.slice(0, shown);

  // groups by day with the day's spending
  const groups: { date: string; items: FinTx[]; spent: number }[] = [];
  for (const t of visible) {
    let g = groups[groups.length - 1];
    if (g?.date !== t.date) {
      g = { date: t.date, items: [], spent: 0 };
      groups.push(g);
    }
    g.items.push(t);
    if (SPENDING_KINDS.has(t.kind)) g.spent -= valueIn(t, currency, data.book) ?? 0;
  }
  const spentTotal = filtered
    .filter((t) => SPENDING_KINDS.has(t.kind))
    .reduce((s, t) => s - (valueIn(t, currency, data.book) ?? 0), 0);
  // a category from a link may not exist in another period: keep it selectable
  const categoryOptions =
    category && !categories.includes(category) ? [category, ...categories] : categories;
  const filtersOn = Boolean(text || account || category || kind !== 'all');

  return (
    <section>
      <BackButton to={`/money?p=${periodParam(period)}`} label="Деньги" />
      <PageTitle>Операции</PageTitle>

      <div className="relative mb-3">
        <Search
          className="text-muted pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Поиск"
          autoComplete="off"
          placeholder="Поиск: получатель, категория"
          value={text}
          onFocus={() => setTyping(true)}
          onBlur={() => {
            setTyping(false);
            writeSearch();
          }}
          onChange={(e) => {
            setShown(PAGE);
            setText(e.target.value);
          }}
          className="bg-bg border-input focus:border-ring min-h-11 w-full appearance-none rounded-full border pr-4 pl-10 outline-none"
        />
      </div>

      <PeriodBar period={period} onChange={(p) => setParam('p', periodParam(p))} newest={newest} />

      <div className="mb-2">
        <Segmented
          label="Тип"
          size="sm"
          value={kind}
          options={KIND_OPTIONS}
          onChange={(k) => setParam('kind', k === 'all' ? '' : k)}
        />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <select
          aria-label="Счёт"
          value={account}
          onChange={(e) => setParam('acc', e.target.value)}
          className={cn(selectClass, account && 'border-accent text-accent')}
        >
          <option value="">Все счета</option>
          {data.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Категория"
          value={category}
          onChange={(e) => setParam('cat', e.target.value)}
          className={cn(selectClass, category && 'border-accent text-accent')}
        >
          <option value="">Все категории</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-3 flex min-h-9 items-center gap-2 px-1 text-sm">
        <p className="text-muted flex-1" data-testid="ops-found">
          Найдено: {filtered.length}
          {spentTotal > 0 && <> · траты {formatMoney(spentTotal, currency)}</>}
        </p>
        {filtersOn && (
          <button
            type="button"
            onClick={() => {
              setShown(PAGE);
              setText('');
              setParams({ p: periodParam(period) }, { replace: true });
            }}
            className="text-accent inline-flex min-h-9 items-center gap-1 font-medium"
          >
            <X className="size-4" aria-hidden="true" />
            Сбросить
          </button>
        )}
      </div>

      {groups.map((g) => (
        <div key={g.date} className="mb-3">
          <div className="mb-1.5 flex items-baseline px-1 text-sm">
            <h2 className="text-muted flex-1 font-medium first-letter:uppercase">
              {formatDayTitle(g.date, today)}
            </h2>
            {g.spent > 0 && (
              <span className="text-muted tabular-nums">−{formatMoney(g.spent, currency)}</span>
            )}
          </div>
          <TxList txs={g.items} ctx={ctx} className="surface-card overflow-hidden rounded-xl" />
        </div>
      ))}

      {filtered.length > shown && (
        <Button variant="outline" size="lg" block onClick={() => setShown((s) => s + PAGE)}>
          Показать ещё ({filtered.length - shown})
        </Button>
      )}
      {filtered.length === 0 && (
        <p className="text-muted mt-4 text-center text-sm">Операций не найдено.</p>
      )}
    </section>
  );
}

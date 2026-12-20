import { useMemo, useState } from 'react';
import { formatDayTitle, localDateString } from '../../lib/date';
import { USD_STABLE, valueIn } from '../../lib/finance/convert';
import { KIND_LABEL, formatMoney, formatSignedAmount } from '../../lib/finance/money';
import { FIN_KINDS, type FinKind, type FinTx } from '../../lib/finance/types';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { Card, FieldLabel } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useMoneyData, useViewCurrency } from './useMoney';

const PAGE = 150;
const ALL = '';

function byNewest(a: FinTx, b: FinTx): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return (b.time ?? '').localeCompare(a.time ?? '');
}

export function OpsPage() {
  const data = useMoneyData();
  const [currency] = useViewCurrency();
  const [account, setAccount] = useState(ALL);
  const [kind, setKind] = useState<FinKind | typeof ALL>(ALL);
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const today = localDateString();

  const categories = useMemo(
    () =>
      [...new Set((data?.txs ?? []).map((t) => t.category).filter(Boolean) as string[])].sort(
        (a, b) => a.localeCompare(b, 'ru'),
      ),
    [data],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.txs ?? [])
      .filter(
        (t) =>
          (account === ALL || t.account === account) &&
          (kind === ALL || t.kind === kind) &&
          (category === ALL || t.category === category) &&
          (!q || [t.counterparty, t.category, t.note].some((s) => s?.toLowerCase().includes(q))),
      )
      .sort(byNewest);
  }, [data, account, kind, category, query]);

  if (!data) return null;
  const names = new Map(data.accounts.map((a) => [a.id, a.name]));
  const visible = filtered.slice(0, shown);

  // group by day, newest first
  const groups: { date: string; items: FinTx[] }[] = [];
  for (const t of visible) {
    const last = groups[groups.length - 1];
    if (last?.date === t.date) last.items.push(t);
    else groups.push({ date: t.date, items: [t] });
  }

  const resetPage = () => setShown(PAGE);

  return (
    <section>
      <BackButton to="/money" label="Деньги" />
      <PageTitle>Операции</PageTitle>

      <Card>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="f-account">Счёт</FieldLabel>
            <select
              id="f-account"
              value={account}
              onChange={(e) => {
                setAccount(e.target.value);
                resetPage();
              }}
              className={inputClass()}
            >
              <option value={ALL}>Все</option>
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="f-kind">Тип</FieldLabel>
            <select
              id="f-kind"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as FinKind | typeof ALL);
                resetPage();
              }}
              className={inputClass()}
            >
              <option value={ALL}>Все</option>
              {FIN_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3">
          <FieldLabel htmlFor="f-category">Категория</FieldLabel>
          <select
            id="f-category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              resetPage();
            }}
            className={inputClass()}
          >
            <option value={ALL}>Все</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3">
          <FieldLabel htmlFor="f-query">Поиск</FieldLabel>
          <input
            id="f-query"
            type="search"
            autoComplete="off"
            placeholder="Получатель, категория, заметка"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              resetPage();
            }}
            className={inputClass()}
          />
        </div>
        <p className="text-muted mt-3 text-sm">Найдено: {filtered.length}</p>
      </Card>

      {groups.map((g) => (
        <div key={g.date} className="mb-3">
          <h2 className="text-muted mb-1.5 px-1 text-sm font-medium first-letter:uppercase">
            {formatDayTitle(g.date, today)}
          </h2>
          <ul className="surface-card overflow-hidden rounded-xl">
            {g.items.map((t) => {
              const converted =
                t.currency === currency || (currency === 'USD' && USD_STABLE.has(t.currency))
                  ? undefined
                  : valueIn(t, currency, data.book);
              const counts = t.kind !== 'transfer' && t.kind !== 'exchange' && t.kind !== 'ignore';
              const title = t.counterparty ?? t.category ?? KIND_LABEL[t.kind];
              return (
                <li
                  key={t.id}
                  className="border-border flex gap-3 border-t px-4 py-3 first:border-t-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words">{title}</p>
                    <p className="text-muted text-xs">
                      {[
                        t.counterparty ? t.category : undefined,
                        names.get(t.account) ?? t.account,
                        t.kind === 'expense' || t.kind === 'income' || title === KIND_LABEL[t.kind]
                          ? undefined
                          : KIND_LABEL[t.kind],
                        t.time,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {t.note && <p className="text-muted mt-0.5 text-xs break-words">{t.note}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={cn(
                        'font-medium tabular-nums',
                        t.amount > 0 && counts ? 'text-ok' : '',
                        !counts && 'text-muted',
                      )}
                    >
                      {formatSignedAmount(t.amount, t.currency)}
                    </p>
                    {converted !== undefined && (
                      <p className="text-muted text-xs tabular-nums">
                        ≈ {formatMoney(converted, currency)}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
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

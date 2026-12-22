import { ChartLine, Hourglass, Landmark, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatShortDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import {
  byAsset,
  capitalHistory,
  capitalOf,
  holdingsOn,
  monthChange,
  monthsOfLife,
  type Capital,
} from '../../lib/finance/capital';
import { formatAmount, formatLifetime, formatMoney } from '../../lib/finance/money';
import { recentAverage } from '../../lib/finance/months';
import { updatePrices, type PricesState } from '../../lib/finance/prices';
import { addMonths } from '../../lib/finance/recurring';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { Card, Segmented, Switch } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { useToday } from '../../ui/useToday';
import { AccountsCard } from './AccountsCard';
import { CapitalChart } from './CapitalChart';
import type { TxContext } from './TxList';
import { useMoneySetting, type MoneyData } from './useMoney';

/** Prices younger than this are not asked for again by themselves */
const FRESH_MS = 15 * 60_000;
const ASSETS_SHOWN = 6;

type Basis = '3' | '6' | '12';
const BASIS: { value: Basis; title: string }[] = [
  { value: '3', title: '3 месяца' },
  { value: '6', title: '6 месяцев' },
  { value: '12', title: '12 месяцев' },
];

function PricesLine({
  state,
  busy,
  onRefresh,
}: {
  state: PricesState | undefined;
  busy: boolean;
  onRefresh: () => void;
}) {
  const at = state?.at;
  const time =
    at === undefined
      ? undefined
      : new Date(at).toLocaleString('ru-RU', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
  return (
    <div className="mt-3 flex items-center gap-2">
      <p className="text-muted flex-1 text-xs" role="status">
        {busy ? 'Обновляю цены…' : time ? `Цены на ${time}` : 'Цены из последнего пакета'}
        {!busy && state && state.failed.length > 0 && (
          <span className="text-warning block">
            Не ответили: {state.failed.join(', ')}. Показаны последние известные цены.
          </span>
        )}
        {!busy && state && state.suspicious.length > 0 && (
          <span className="text-warning block">
            Цена из интернета слишком отличается от пакета, оставлена старая:{' '}
            {state.suspicious.join(', ')}.
          </span>
        )}
      </p>
      <Button variant="ghost" size="sm" className="text-accent" disabled={busy} onClick={onRefresh}>
        <RefreshCw aria-hidden="true" className={cn(busy && 'animate-spin')} />
        Обновить
      </Button>
    </div>
  );
}

const MONTHS_OF =
  'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
const monthUntil = (date: string) =>
  `${MONTHS_OF[Number(date.slice(5, 7)) - 1] ?? ''} ${date.slice(0, 4)}`;

function RunwayRow({ title, months, today }: { title: string; months: number; today: string }) {
  return (
    <li className="border-border flex items-baseline gap-3 border-t py-2.5">
      <span className="min-w-0 flex-1 text-sm">{title}</span>
      <span className="shrink-0 text-right">
        <span className="block font-semibold tabular-nums">{formatLifetime(months)}</span>
        {months >= 1 && months < 600 && (
          <span className="text-muted block text-xs">
            до {monthUntil(addMonths(today, Math.floor(months)))}
          </span>
        )}
      </span>
    </li>
  );
}

function RunwayCard({
  capital,
  data,
  ctx,
  oldest,
  newest,
  cryptoPrices,
}: {
  capital: Capital;
  data: MoneyData;
  ctx: TxContext;
  oldest: string;
  newest: string;
  /** Biggest coin first, price in the view currency */
  cryptoPrices: { asset: string; price: number }[];
}) {
  const today = useToday();
  const [basis, setBasis] = useMoneySetting<Basis>('moneyRunwayMonths', (v) =>
    v === '6' || v === '12' ? v : '3',
  );
  const average = recentAverage(data.txs, oldest, newest, Number(basis), ctx.currency, data.book);
  const spent = average?.spent ?? 0;
  const life = (sum: number) => monthsOfLife(sum, spent) ?? 0;
  const net = average ? average.earned - average.spent : 0;
  const coin = cryptoPrices[0];
  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <IconTile icon={Hourglass} tone="emerald" size="sm" />
        <h2 className="font-semibold">На сколько хватит</h2>
      </div>
      {!average || !(spent > 0) ? (
        <p className="text-muted text-sm">
          Нужен хотя бы один полный месяц операций, чтобы знать обычные траты.
        </p>
      ) : (
        <>
          <Segmented
            label="Считать по тратам за"
            size="sm"
            value={basis}
            options={BASIS}
            onChange={setBasis}
          />
          <p className="mt-3 mb-3 text-sm" data-testid="runway-basis">
            Если не зарабатывать и тратить как обычно:{' '}
            <b className="tabular-nums">{formatMoney(spent, ctx.currency)}</b> в месяц
            {average.months < Number(basis) && (
              <span className="text-muted"> (полных месяцев пока {average.months})</span>
            )}
          </p>
          <ul data-testid="runway">
            <RunwayRow title="Всего капитала" months={life(capital.total)} today={today} />
            {capital.crypto > 0 && (
              <>
                <RunwayRow
                  title="Без крипты: деньги и стейблкоины"
                  months={life(capital.calm)}
                  today={today}
                />
                <RunwayRow
                  title="Если крипта упадёт на 30 %"
                  months={life(capital.total - capital.crypto * 0.3)}
                  today={today}
                />
                <RunwayRow
                  title="Если крипта упадёт на 50 %"
                  months={life(capital.total - capital.crypto * 0.5)}
                  today={today}
                />
              </>
            )}
          </ul>
          <p className="text-muted border-border border-t pt-3 text-sm">
            {net >= 0
              ? `С обычными доходами капитал растёт примерно на ${formatMoney(net, ctx.currency)} в месяц.`
              : `С обычными доходами не хватает ${formatMoney(-net, ctx.currency)} в месяц: капитала хватит на ${formatLifetime(Math.max(0, capital.total) / -net)}.`}
            {coin &&
              ` Обычный месяц стоит примерно ${formatAmount(Number((spent / coin.price).toPrecision(3)), coin.asset)}.`}
          </p>
        </>
      )}
    </Card>
  );
}

/** «Капитал»: what everything is worth today, how long it lasts, history, accounts. */
export function CapitalSection({
  data,
  ctx,
  oldest,
  newest,
}: {
  data: MoneyData;
  ctx: TxContext;
  oldest?: string;
  newest?: string;
}) {
  const today = useToday();
  const [countDebts, setCountDebts] = useMoneySetting('moneyCountDebts', (v) => v === true);
  const [busy, setBusy] = useState(false);
  const [allAssets, setAllAssets] = useState(false);
  const hasBalances = data.allBalances.length > 0;
  const triedAt = data.prices?.triedAt ?? 0;

  async function refresh() {
    setBusy(true);
    try {
      await updatePrices(db, today);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!hasBalances || !navigator.onLine || Date.now() - triedAt < FRESH_MS) return;
    void updatePrices(db, today);
    // once per visit: later updates are the owner's button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasBalances]);

  const { holdings, history } = useMemo(() => {
    const args = [data.accounts, data.allBalances, data.importedAt, data.nowBook] as const;
    return {
      holdings: holdingsOn(today, ...args, ctx.currency),
      history: capitalHistory(today, ...args, data.onlineDates, ctx.currency, countDebts),
    };
  }, [data, today, ctx.currency, countDebts]);

  if (!hasBalances) {
    return (
      <Card>
        <h2 className="mb-2 font-semibold">Остатков пока нет</h2>
        <p className="text-muted text-sm">
          Капитал считается по остаткам счетов и кошельков. Попросите Claude добавить их в пакет
          (раздел balances) и загрузите его на вкладке «Траты».
        </p>
      </Card>
    );
  }

  const capital = capitalOf(holdings, countDebts);
  // leftovers worth less than one unit on the screen only make the list longer
  const assets = byAsset(holdings, countDebts).filter(
    (a) => a.value === undefined || Math.abs(a.value) >= (ctx.currency === 'USD' ? 0.01 : 1),
  );
  const change = monthChange(history);
  const share =
    change && change.from.value > 0
      ? Math.round((change.delta / change.from.value) * 100)
      : undefined;
  const balanceDates = holdings
    .filter((h) => !h.debt)
    .map((h) => h.date)
    .sort();
  const [oldestBalance, newestBalance] = [balanceDates[0], balanceDates.at(-1)];
  const withBalance = new Set(data.allBalances.map((b) => b.account));
  const missing = data.accounts.filter((a) => !withBalance.has(a.id) && a.id !== MANUAL_ACCOUNT);
  const cryptoPrices = assets
    .filter(
      (a) =>
        a.value &&
        a.amount > 0 &&
        holdings.some((h) => h.asset === a.asset && h.group === 'crypto'),
    )
    .map((a) => ({ asset: a.asset, price: (a.value as number) / a.amount }));

  return (
    <>
      <Card>
        <p className="text-muted text-sm">
          Капитал сейчас
          {newestBalance ? ` · остатки на ${formatShortDate(newestBalance, today)}` : ''}
          {oldestBalance && oldestBalance !== newestBalance
            ? `, самый старый — на ${formatShortDate(oldestBalance, today)}`
            : ''}
        </p>
        <p
          data-testid="capital-total"
          className="text-[40px] leading-none font-bold tracking-tight tabular-nums"
        >
          {formatMoney(capital.total, ctx.currency)}
        </p>
        {change && Math.abs(change.delta) >= 1 && (
          <p className="text-muted mt-1.5 text-sm" data-testid="capital-change">
            {change.delta > 0 ? '▲' : '▼'} на {formatMoney(Math.abs(change.delta), ctx.currency)}
            {share !== undefined && share !== 0 ? ` (${Math.abs(share)} %)` : ''} с{' '}
            {formatShortDate(change.from.date, today)}
          </p>
        )}
        {capital.unknown.length > 0 && (
          <p className="text-warning mt-2 text-sm">
            Цена неизвестна, в сумму не вошли: {capital.unknown.join(', ')}.
          </p>
        )}
        {missing.length > 0 && (
          <p className="text-warning mt-2 text-sm">
            Нет остатка: {missing.map((a) => a.name).join(', ')}.
          </p>
        )}
        <PricesLine state={data.prices} busy={busy} onRefresh={() => void refresh()} />
        {capital.debts !== 0 && (
          <div className="border-border mt-3 flex min-h-11 items-center gap-3 border-t pt-3">
            <label htmlFor="count-debts" className="flex-1 text-sm">
              Считать долг вам
              <span className="text-muted block text-xs tabular-nums">
                {formatMoney(capital.debts, ctx.currency)}
              </span>
            </label>
            <Switch id="count-debts" checked={countDebts} onChange={setCountDebts} />
          </div>
        )}
      </Card>

      {assets.length > 0 && (
        <Card className="px-0 pb-1">
          <div className="mb-2 flex items-center gap-3 px-4">
            <IconTile icon={Landmark} tone="emerald" size="sm" />
            <h2 className="font-semibold">Из чего состоит</h2>
          </div>
          <ul>
            {(allAssets ? assets : assets.slice(0, ASSETS_SHOWN)).map((a) => (
              <li key={a.asset} className="border-border border-t px-4 py-3">
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 break-words tabular-nums">
                    {formatAmount(a.amount, a.asset)}
                  </span>
                  <span className="font-medium tabular-nums">
                    {a.value === undefined ? 'нет цены' : formatMoney(a.value, ctx.currency)}
                  </span>
                </span>
                <span className="mt-1.5 flex items-center gap-2">
                  <span className="bg-surface-2 h-1.5 flex-1 overflow-hidden rounded-full">
                    <span
                      className="bg-chart block h-full rounded-full"
                      style={{ width: `${Math.round(a.share * 100)}%` }}
                    />
                  </span>
                  <span className="text-muted w-12 text-right text-xs tabular-nums">
                    {Math.round(a.share * 100)} %
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {assets.length > ASSETS_SHOWN && (
            <button
              type="button"
              onClick={() => setAllAssets(!allAssets)}
              className="text-accent border-border flex min-h-11 w-full items-center border-t px-4 text-sm font-medium"
            >
              {allAssets ? 'Свернуть' : `Показать ещё ${assets.length - ASSETS_SHOWN}`}
            </button>
          )}
        </Card>
      )}

      {oldest && newest && (
        <RunwayCard
          capital={capital}
          data={data}
          ctx={ctx}
          oldest={oldest}
          newest={newest}
          cryptoPrices={cryptoPrices}
        />
      )}

      {history.length > 1 && (
        <Card>
          <div className="mb-3 flex items-center gap-3">
            <IconTile icon={ChartLine} tone="emerald" size="sm" />
            <h2 className="font-semibold">История капитала</h2>
          </div>
          <CapitalChart points={history} currency={ctx.currency} today={today} />
        </Card>
      )}

      <AccountsCard
        accounts={data.accounts}
        txs={data.txs}
        balances={data.balances}
        holdings={holdings}
        currency={ctx.currency}
      />
    </>
  );
}

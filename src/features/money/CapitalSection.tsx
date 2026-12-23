import { useLiveQuery } from 'dexie-react-hooks';
import { HandCoins, Layers, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { addDays, localDateString } from '../../lib/date';
import { db } from '../../lib/db/db';
import {
  byAsset,
  capitalHistory,
  capitalOf,
  holdingsOn,
  monthChange,
  type AssetGroup,
} from '../../lib/finance/capital';
import { updatePrices, type PricesState } from '../../lib/finance/prices';
import { FULL_ROW, wholeShares } from '../../lib/segments';
import { Answer, Change } from '../../ui/Answer';
import { Button } from '../../ui/button';
import { Cell, Cells } from '../../ui/Cells';
import { cn } from '../../ui/cn';
import { Switch } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { Segments, SegmentsShort } from '../../ui/Segments';
import { tintColor } from '../../ui/tint';
import { useToast } from '../../ui/Toast';
import { useToday } from '../../ui/useToday';
import { AccountsPanel } from './AccountsPanel';
import { HistoryPanel } from './HistoryPanel';
import { GROUPS, GROUP_ORDER, assetLook } from './look';
import { Notice, Stack, TextLink } from './parts';
import { RunwayPanel } from './RunwayPanel';
import type { TxContext } from './TxList';
import { RUNWAY_KEYS, type MoneyData } from './useMoney';
import { amountText, glue, moneyText, shortDate } from './words';

/** A short row must fit beside the sum on a 320 px screen. */
const LONGEST_SHORT = 24;

/** Prices younger than this are not asked for again by themselves */
const FRESH_MS = 15 * 60_000;
const ASSETS_SHOWN = 8;
const DEBTS_KEY = 'moneyCountDebts';

const timeText = (at: number) =>
  glue(
    new Date(at).toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }),
  ).replace('.', '');

const failedText = (state: PricesState) =>
  `Не ответили: ${state.failed.join(', ')}. Показаны последние известные цены.`;

/** «Капитал»: what everything is worth today, where it lies and how long it lasts. */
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
  const toast = useToast();
  const saved = useLiveQuery(async () => {
    const [debts, months, plan] = await db.settings.bulkGet([
      DEBTS_KEY,
      RUNWAY_KEYS.months,
      RUNWAY_KEYS.plan,
    ]);
    return { debts: debts?.value === true, months: months?.value, plan: plan?.value };
  }, []);
  const countDebts = saved?.debts === true;
  const [busy, setBusy] = useState(false);
  const [allAssets, setAllAssets] = useState(false);
  const hasBalances = data.allBalances.length > 0;
  const triedAt = data.prices?.triedAt ?? 0;

  async function refresh() {
    setBusy(true);
    try {
      const state = await updatePrices(db, today);
      toast({ text: state.failed.length > 0 ? failedText(state) : 'Цены обновлены' });
    } catch {
      toast({ text: 'Не удалось обновить цены. Попробуйте ещё раз.' });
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
    const { from } = data.start;
    return {
      holdings: holdingsOn(today, ...args, ctx.currency),
      history: capitalHistory(today, ...args, data.onlineDates, ctx.currency, countDebts).filter(
        (p) => from === null || p.date >= from,
      ),
    };
  }, [data, today, ctx.currency, countDebts]);

  if (!hasBalances) {
    return (
      <Stack>
        <h1 className="sr-only">Капитал</h1>
        <EmptyPanel>
          <h2 className="text-text mb-1.5 text-base font-semibold">Остатков пока нет</h2>
          Капитал считается по остаткам счетов и кошельков. Попросите Claude добавить их в пакет
          (раздел balances) и загрузите его кнопкой с файлом вверху.
        </EmptyPanel>
      </Stack>
    );
  }
  if (!saved) return null;

  const money = (v: number) => moneyText(v, ctx.currency);
  const capital = capitalOf(holdings, countDebts);
  const counted = holdings.filter((h) => countDebts || !h.debt);
  const groupSum = (g: AssetGroup) =>
    counted.filter((h) => h.group === g).reduce((s, h) => s + (h.value ?? 0), 0);
  const groups = { fiat: groupSum('fiat'), stable: groupSum('stable'), crypto: groupSum('crypto') };
  const present = GROUP_ORDER.filter((g) => groups[g] > 0);
  const groupShares = wholeShares(present.map((g) => groups[g]));

  // leftovers worth less than one unit on the screen only make the list longer
  const assets = byAsset(holdings, countDebts).filter(
    (a) => a.value === undefined || Math.abs(a.value) >= (ctx.currency === 'USD' ? 0.01 : 1),
  );
  const assetShares = wholeShares(assets.map((a) => a.value ?? 0));
  // one segment is the same sum as in the large row, unless the longest one needs more place than there is
  const inRow = assets.map(
    (a, i) => (((a.value ?? 0) > 0 ? (assetShares[i] ?? 0) : 0) / 100) * FULL_ROW,
  );
  const squeeze = Math.min(1, LONGEST_SHORT / Math.max(1, ...inRow));

  const change = monthChange(history);
  const percent =
    change && change.from.value > 0
      ? Math.round((change.delta / change.from.value) * 100)
      : undefined;
  const newestBalance = holdings
    .filter((h) => !h.debt)
    .map((h) => h.date)
    .sort()
    .at(-1);
  const biggestCoin = assets.find(
    (a) =>
      a.value && a.amount > 0 && holdings.some((h) => h.asset === a.asset && h.group === 'crypto'),
  );

  // prices older than a day are said at the top; with nothing that needs a price there is nothing to say
  const { prices } = data;
  const oldestPrice = counted
    .flatMap((h) => (h.value && h.priceDate ? [h.priceDate] : []))
    .sort()
    .at(0);
  const pricesAt = prices?.at;
  const pricesDay =
    oldestPrice && (pricesAt === undefined ? oldestPrice : localDateString(new Date(pricesAt)));
  const stale = pricesDay !== undefined && pricesDay < addDays(today, -1);
  const pricesText = pricesAt !== undefined ? timeText(pricesAt) : 'из последнего пакета';

  return (
    <Stack>
      <h1 className="sr-only">Капитал</h1>
      <Answer
        sum
        testId="capital-total"
        label={
          stale
            ? `Цены на ${shortDate(pricesDay, today)}`
            : `${countDebts && capital.debts !== 0 ? 'С долгом вам' : 'Остатки'}${newestBalance ? ` на ${shortDate(newestBalance, today)}` : ''}`
        }
        side={
          change &&
          Math.abs(change.delta) >= 1 && (
            <Change up={change.delta > 0} good={change.delta > 0}>
              <span data-testid="capital-change">
                {change.delta > 0 ? '+' : ''}
                {money(change.delta)}
                {percent !== undefined && percent !== 0 && (
                  <span className="narrow:hidden">, {Math.abs(percent)}&nbsp;%</span>
                )}{' '}
                за месяц
              </span>
            </Change>
          )
        }
        value={money(capital.total)}
        aside={
          <Button
            variant="ghost"
            size="icon"
            className="text-muted"
            aria-label={`Обновить цены, сейчас ${pricesAt === undefined ? '' : 'на '}${pricesText}`}
            disabled={busy}
            onClick={() => void refresh()}
          >
            <RefreshCw className={cn('size-[22px]', busy && 'animate-spin')} aria-hidden="true" />
          </Button>
        }
        row={
          present.length > 0 && (
            <Segments
              size="main"
              parts={present.map((g) => ({ tint: GROUPS[g].tint, value: groups[g] }))}
            />
          )
        }
        cells={
          present.length > 0 && (
            <Cells named>
              {present.map((g, i) => (
                <Cell
                  key={g}
                  icon={GROUPS[g].icon}
                  tint={GROUPS[g].tint}
                  value={`${groupShares[i] ?? 0}\u00a0%`}
                  name={GROUPS[g].name}
                />
              ))}
            </Cells>
          )
        }
      />
      {capital.unknown.length > 0 && (
        <Notice>Цена неизвестна, в сумму не вошли: {capital.unknown.join(', ')}.</Notice>
      )}

      <AccountsPanel
        accounts={data.accounts}
        balances={data.balances}
        holdings={holdings}
        currency={ctx.currency}
        newestBalance={newestBalance}
        countDebts={countDebts}
      />

      <RunwayPanel
        capital={capital}
        groups={groups}
        data={data}
        ctx={ctx}
        oldest={oldest}
        newest={newest}
        saved={saved}
        coin={
          biggestCoin && {
            asset: biggestCoin.asset,
            price: (biggestCoin.value as number) / biggestCoin.amount,
          }
        }
      />

      <Panel label="Состав и долг" lines tight>
        <Fold icon={Layers} title="Из чего состоит">
          <TrayText>
            <span role="status">
              {busy ? 'Обновляю цены…' : `Цены ${pricesAt === undefined ? '' : 'на '}${pricesText}`}
            </span>
          </TrayText>
          {!busy && prices && prices.failed.length > 0 && <Notice>{failedText(prices)}</Notice>}
          {!busy && prices && prices.suspicious.length > 0 && (
            <Notice>
              Цена из интернета слишком отличается от пакета, оставлена старая:{' '}
              {prices.suspicious.join(', ')}.
            </Notice>
          )}
          <ul className="divide-border border-border -mx-3.5 divide-y border-t last:-mb-3">
            {(allAssets ? assets : assets.slice(0, ASSETS_SHOWN)).map((a, i) => {
              const { icon: Glyph, tint, name } = assetLook(a.asset);
              const amount = amountText(a.amount, a.asset);
              return (
                <li
                  key={a.asset}
                  className="narrow:gap-2 flex min-h-[54px] items-center gap-3 px-3.5 py-[7px]"
                >
                  <Glyph
                    className="mx-px size-5 shrink-0"
                    style={{ color: tintColor(tint) }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="text-body narrow:text-sm block leading-[1.3] font-medium">
                      {name}
                      {a.asset !== ctx.currency && (
                        <small className="text-note text-muted ml-2 inline-block font-normal">
                          {amount}
                        </small>
                      )}
                    </span>
                    {(a.value ?? 0) > 0 && (
                      <SegmentsShort
                        tint={tint}
                        count={Math.max(1, Math.round((inRow[i] ?? 0) * squeeze))}
                        className="mt-1.5 mb-0.5"
                      />
                    )}
                  </span>
                  <span className="text-right">
                    <b className="narrow:text-body block text-base leading-tight font-semibold whitespace-nowrap">
                      {a.value === undefined ? 'нет цены' : money(a.value)}
                    </b>
                    {a.value !== undefined && (
                      <small className="text-note text-muted">{assetShares[i] ?? 0}&nbsp;%</small>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {assets.length > ASSETS_SHOWN && (
            <TextLink className="-mb-2" onClick={() => setAllAssets(!allAssets)}>
              {allAssets ? 'Свернуть' : `Показать ещё ${assets.length - ASSETS_SHOWN}`}
            </TextLink>
          )}
        </Fold>
        {capital.debts !== 0 && (
          <div className="narrow:gap-2 flex min-h-[46px] items-center gap-3 px-3.5">
            <HandCoins
              className="narrow:hidden text-muted mx-px size-5 shrink-0"
              aria-hidden="true"
            />
            <label
              htmlFor="count-debts"
              className="text-body narrow:text-sm flex min-h-11 flex-1 items-center gap-2.5 font-medium"
            >
              Считать долг вам
              <span className="text-note text-muted ml-auto font-normal whitespace-nowrap">
                {money(capital.debts)}
              </span>
            </label>
            <Switch
              id="count-debts"
              checked={countDebts}
              onChange={(on) => void db.settings.put({ key: DEBTS_KEY, value: on })}
            />
          </div>
        )}
      </Panel>

      {history.length > 1 && <HistoryPanel points={history} currency={ctx.currency} />}
    </Stack>
  );
}

import { Hourglass, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  convertPlan,
  monthsOfLife,
  readSpendPlan,
  type Capital,
  type SpendPlan,
} from '../../lib/finance/capital';
import { formatLifetime } from '../../lib/finance/money';
import { db } from '../../lib/db/db';
import { recentAverage } from '../../lib/finance/months';
import { addMonths } from '../../lib/finance/recurring';
import { readNumberText } from '../../lib/numberText';
import { FieldError } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { Panel } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { PartsBar } from '../../ui/Bar';
import { useCalendarToday } from '../../ui/useToday';
import { GROUPS } from './look';
import { SumField, TextLink } from './parts';
import type { TxContext } from './TxList';
import { RUNWAY_KEYS, type MoneyData } from './useMoney';
import { amountText, fieldText, glue, monthOf, monthShort, moneyText } from './words';

/** «own»: the sum the owner plans to spend; the others: the average of past months */
type Basis = 'own' | '3' | '6' | '12';
const AVERAGES = [3, 6, 12] as const;
const readBasis = (v: unknown): Basis =>
  (['own', '3', '6', '12'] as const).find((b) => b === v) ?? '3';

/** The typed sum is saved when typing ends: on Enter, on leaving the field or after this pause */
const PAUSE_MS = 900;
/** «больше 50 лет» */
const FOREVER = 600;
const MARKS = 5;

/** «до февраля 2028» */
const until = (today: string, months: number) => {
  const date = addMonths(today, Math.floor(months));
  return `до ${glue(`${monthOf(date)} ${date.slice(0, 4)}`)}`;
};

/** «На сколько хватит»: the capital against a month of spending, planned or usual. */
export function RunwayPanel({
  capital,
  groups,
  data,
  ctx,
  oldest,
  newest,
  coin,
  saved,
}: {
  capital: Capital;
  groups: { fiat: number; stable: number; crypto: number };
  data: MoneyData;
  ctx: TxContext;
  oldest?: string;
  newest?: string;
  /** The biggest coin and its price in the view currency */
  coin?: { asset: string; price: number };
  /** What the settings hold under RUNWAY_KEYS */
  saved: { months: unknown; plan: unknown };
}) {
  const today = useCalendarToday();
  const chosen = readBasis(saved.months);
  const plan = readSpendPlan(saved.plan);
  const setBasis = (value: Basis) => void db.settings.put({ key: RUNWAY_KEYS.months, value });
  const setPlan = (value: SpendPlan) => void db.settings.put({ key: RUNWAY_KEYS.plan, value });
  const { currency } = ctx;
  const money = (v: number) => moneyText(v, currency);

  /** What is typed, in the currency it is typed in; undefined: the saved plan is shown */
  const [draft, setDraft] = useState<{ text: string; currency: string }>();
  const [refused, setRefused] = useState(false);
  /** The sum from before the trial is one press away */
  const [before, setBefore] = useState<SpendPlan>();
  const pending = useRef<{ timer: number; save: () => void }>(undefined);
  useEffect(
    () => () => {
      // the screen closes while typing: what is typed is not lost
      if (!pending.current) return;
      window.clearTimeout(pending.current.timer);
      pending.current.save();
    },
    [],
  );

  const averageOver = (months: number) =>
    oldest && newest
      ? recentAverage(data.txs, oldest, newest, months, currency, data.book)
      : undefined;
  const average = averageOver(chosen === 'own' ? 3 : Number(chosen));
  const usual = average && average.spent > 0 ? average : undefined;
  // without a full month there is nothing to average: only the own sum works
  const basis = usual ? chosen : 'own';
  // a longer period than the data would only repeat a shorter one
  const available = averageOver(12)?.months ?? 0;
  const options = AVERAGES.filter(
    (_, i) => usual && (i === 0 || available > (AVERAGES[i - 1] ?? 0)),
  );
  const pressed = options.findLast((k) => k <= Number(chosen)) ?? 3;

  const usdPerRub = data.nowBook.usdPer('RUB', today);
  const inView = (p: SpendPlan | null | undefined) =>
    p ? convertPlan(p, currency, usdPerRub) : undefined;
  const own = inView(plan);
  const spent = basis === 'own' ? own : usual?.spent;
  const typed = draft?.currency === currency ? draft.text : undefined;
  const tried = basis === 'own' && before && plan && before.amount !== plan.amount;

  function take(text: string) {
    pending.current = undefined;
    const read = readNumberText(text);
    if (!text.trim()) return;
    if (!read.ok || !(read.value > 0)) {
      setRefused(true);
      return;
    }
    setRefused(false);
    if (own !== undefined && fieldText(own) === fieldText(read.value)) return;
    if (plan && !before) setBefore(plan);
    setPlan({ amount: read.value, currency });
  }
  const stopTimer = () => window.clearTimeout(pending.current?.timer);
  function type(text: string) {
    stopTimer();
    setRefused(false);
    setDraft({ text, currency });
    pending.current = {
      timer: window.setTimeout(() => take(text), PAUSE_MS),
      save: () => take(text),
    };
  }
  function finish() {
    if (typed === undefined) return;
    stopTimer();
    const waiting = pending.current;
    if (waiting) waiting.save();
    const read = readNumberText(typed);
    // a wrong text stays with its explanation, an empty field shows the saved sum again
    if (typed.trim() && !(read.ok && read.value > 0)) return;
    setDraft(typed.trim() && read.ok ? { text: fieldText(read.value), currency } : undefined);
  }

  const life = (sum: number) => monthsOfLife(sum, spent ?? 0) ?? 0;
  const rows =
    capital.crypto > 0
      ? [
          { title: 'Весь капитал', part: 1 },
          { title: 'Крипта упадёт на 30\u00a0%', part: 0.7 },
          { title: 'Крипта упадёт на 50\u00a0%', part: 0.5 },
          { title: 'Без крипты', part: 0 },
        ]
      : [{ title: 'Весь капитал', part: 1 }];
  const sumOf = (part: number) =>
    part === 0 ? capital.calm : capital.total - capital.crypto * (1 - part);

  // one axis of months under all rows
  const longest = Math.min(FOREVER, life(capital.total));
  const step = Math.max(1, Math.ceil(longest / MARKS));
  const end = step * MARKS;
  const marks = Array.from({ length: MARKS - 1 }, (_, i) => {
    const date = addMonths(today, (i + 1) * step);
    const year = date.slice(0, 4);
    const text =
      step >= 12 ? year : Number(date.slice(5, 7)) <= step ? `${monthShort(date)} ${year}` : '';
    return { at: ((i + 1) / MARKS) * 100, text: text || monthShort(date) };
  });

  const net =
    average && average.earned > 0 && spent !== undefined ? average.earned - spent : undefined;
  const unit = currency === 'USD' ? '$' : '₽';

  return (
    <Panel tight>
      <Fold
        icon={Hourglass}
        title="На сколько хватит"
        {...(spent === undefined
          ? { hint: 'введите сумму' }
          : {
              answer: (
                <>
                  <span className="narrow:hidden">по </span>
                  {money(spent)}
                </>
              ),
            })}
      >
        <TrayText>
          <span data-testid="runway-until">
            {spent === undefined
              ? 'Введите сумму и увидите, на сколько хватит капитала, если не зарабатывать.'
              : life(capital.total) >= 1 && life(capital.total) < FOREVER
                ? `Если не зарабатывать, всего капитала хватит ${until(today, life(capital.total))}${
                    capital.crypto > 0 && life(capital.calm) >= 1
                      ? `, без крипты ${until(today, life(capital.calm))}`
                      : ''
                  }`
                : `Если не зарабатывать, всего капитала хватит: ${formatLifetime(life(capital.total))}`}
          </span>
        </TrayText>
        <div className="flex min-h-11 items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-body narrow:text-sm font-medium">Трачу в месяц</p>
            {tried ? (
              <TextLink
                className="-mt-2 -mb-3"
                onClick={() => {
                  setDraft(undefined);
                  setPlan(before);
                  setBefore(undefined);
                }}
              >
                <Undo2 className="size-[18px]" aria-hidden="true" />
                вернуть {money(inView(before) ?? 0)}
              </TextLink>
            ) : (
              <p className="text-note text-muted" data-testid="runway-basis">
                {basis === 'own'
                  ? usual && `в среднем ${money(usual.spent)}`
                  : usual && `в среднем за ${usual.months} мес`}
              </p>
            )}
          </div>
          <SumField
            label={`Трачу в месяц, ${unit}`}
            suffix={unit}
            className="w-32 shrink-0"
            readOnly={basis !== 'own'}
            invalid={refused}
            value={
              basis === 'own'
                ? (typed ?? (own === undefined ? '' : fieldText(own)))
                : fieldText(spent ?? 0)
            }
            placeholder={
              own === undefined ? (currency === 'USD' ? '1500' : '100 000') : fieldText(own)
            }
            onFocus={() => {
              setRefused(false);
              setDraft({ text: '', currency });
            }}
            onChange={type}
            onBlur={finish}
          />
        </div>
        {refused && <FieldError>Введите сумму больше нуля, только цифры</FieldError>}
        {options.length > 0 && (
          <div
            role="group"
            aria-label="Сколько уходит в месяц"
            className="mt-2.5 flex flex-wrap gap-2"
          >
            <Pill pressed={basis === 'own'} onClick={() => setBasis('own')}>
              Своя сумма
            </Pill>
            {options.map((k) => (
              <Pill
                key={k}
                pressed={basis !== 'own' && pressed === k}
                onClick={() => setBasis(String(k) as Basis)}
              >
                Среднее за {Math.min(k, available)}&nbsp;мес
              </Pill>
            ))}
          </div>
        )}
        {spent !== undefined && (net !== undefined || coin) && (
          <p className="text-muted mt-2.5 text-sm text-pretty">
            {net !== undefined &&
              (net >= 0
                ? `С обычными доходами капитал растёт примерно на ${money(net)} в месяц. `
                : `С обычными доходами не хватает ${money(-net)} в месяц: капитала хватит на ${formatLifetime(Math.max(0, capital.total) / -net)}. `)}
            {coin &&
              `Такой месяц стоит примерно ${amountText(Number((spent / coin.price).toPrecision(3)), coin.asset)}.`}
          </p>
        )}
      </Fold>
      {spent !== undefined && (
        <div className="pt-[7px] pb-1">
          <ul data-testid="runway" aria-live="polite">
            {rows.map(({ title, part }) => {
              const months = life(sumOf(part));
              const share = (v: number) => (spent > 0 ? Math.max(0, v) / spent : 0);
              // a debt on a credit card takes its part of the money
              const crypto = share(groups.crypto * part);
              const stable = Math.min(share(groups.stable), Math.max(0, months - crypto));
              const fiat = Math.max(0, months - crypto - stable);
              return (
                <li
                  key={title}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 px-3.5 pt-[5px] pb-[13px]"
                >
                  <span className="text-body narrow:text-sm font-medium">
                    {title}
                    {months >= 1 && months < FOREVER && (
                      <span className="sr-only">, {until(today, months)}</span>
                    )}
                  </span>
                  <b className="narrow:text-body text-base font-semibold whitespace-nowrap">
                    {glue(formatLifetime(months))}
                  </b>
                  <PartsBar
                    size="parts"
                    className="col-span-2 mt-2"
                    parts={[
                      { tint: GROUPS.fiat.tint, value: Math.min(end, fiat) },
                      { tint: GROUPS.stable.tint, value: Math.min(end, stable) },
                      { tint: GROUPS.crypto.tint, value: Math.min(end, crypto) },
                    ]}
                    goal={end}
                  />
                </li>
              );
            })}
          </ul>
          {longest > 0 && (
            <div
              className="text-axis relative mx-3.5 -mt-[3px] h-[26px] text-xs"
              aria-hidden="true"
            >
              {marks.map((m) => (
                <span
                  key={m.at}
                  className="before:bg-axis absolute top-0.5 -translate-x-1/2 leading-[14px] whitespace-nowrap before:absolute before:-top-1.5 before:left-1/2 before:h-[5px] before:w-px"
                  style={{ left: `${m.at}%` }}
                >
                  {m.text}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

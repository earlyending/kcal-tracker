import { Hourglass } from 'lucide-react';
import { useState } from 'react';
import {
  convertPlan,
  monthsOfLife,
  readSpendPlan,
  type Capital,
  type SpendPlan,
} from '../../lib/finance/capital';
import { formatAmount, formatLifetime, formatMoney } from '../../lib/finance/money';
import { recentAverage } from '../../lib/finance/months';
import { addMonths } from '../../lib/finance/recurring';
import { formatNum } from '../../lib/format';
import { readNumberText } from '../../lib/numberText';
import { Card, FieldError, FieldLabel, Segmented, TextInput } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { useToday } from '../../ui/useToday';
import type { TxContext } from './TxList';
import { useMoneySetting, type MoneyData } from './useMoney';

/** «own»: the sum the owner plans to spend; the others: the average of past months */
type Basis = 'own' | '3' | '6' | '12';
const BASIS: { value: Basis; title: string }[] = [
  { value: 'own', title: 'Своя' },
  { value: '3', title: '3 мес' },
  { value: '6', title: '6 мес' },
  { value: '12', title: '12 мес' },
];
const readBasis = (v: unknown): Basis => BASIS.find((b) => b.value === v)?.value ?? '3';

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

/** «На сколько хватит»: the capital against a month of spending, planned or usual. */
export function RunwayCard({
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
  oldest?: string;
  newest?: string;
  /** Biggest coin first, price in the view currency */
  cryptoPrices: { asset: string; price: number }[];
}) {
  const today = useToday();
  const [chosen, setBasis] = useMoneySetting<Basis>('moneyRunwayMonths', readBasis);
  const [plan, setPlan] = useMoneySetting<SpendPlan | null>('moneyRunwayPlan', readSpendPlan);
  /** What is typed, in the currency it was typed in; undefined: the saved plan is shown */
  const [draft, setDraft] = useState<{ text: string; currency: string }>();

  const averageOver = (months: number) =>
    oldest && newest
      ? recentAverage(data.txs, oldest, newest, months, ctx.currency, data.book)
      : undefined;
  const average = averageOver(chosen === 'own' ? 3 : Number(chosen));
  const usual = average && average.spent > 0 ? average : undefined;
  // without a full month there is nothing to average: only the own sum works
  const basis = usual ? chosen : 'own';

  const saved = plan
    ? convertPlan(plan, ctx.currency, data.nowBook.usdPer('RUB', today))
    : undefined;
  const typed = draft?.currency === ctx.currency ? draft.text : undefined;
  const text = typed ?? (saved === undefined ? '' : formatNum(saved, 0));
  const read = readNumberText(text);
  const own = typed === undefined ? saved : read.ok && read.value > 0 ? read.value : undefined;

  function type(next: string) {
    setDraft({ text: next, currency: ctx.currency });
    const value = readNumberText(next);
    if (value.ok && value.value > 0) setPlan({ amount: value.value, currency: ctx.currency });
    else if (!next.trim()) setPlan(null);
  }

  const spent = basis === 'own' ? own : usual?.spent;
  const money = (v: number) => formatMoney(v, ctx.currency);
  const life = (sum: number) => monthsOfLife(sum, spent ?? 0) ?? 0;
  const net =
    average && average.earned > 0 && spent !== undefined ? average.earned - spent : undefined;
  const coin = cryptoPrices[0];
  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <IconTile icon={Hourglass} tone="emerald" size="sm" />
        <h2 className="font-semibold">На сколько хватит</h2>
      </div>
      {usual && (
        <Segmented
          label="Сколько тратить в месяц"
          size="sm"
          value={basis}
          options={BASIS}
          onChange={setBasis}
        />
      )}
      {basis === 'own' ? (
        <div className="mt-3 mb-3">
          <FieldLabel htmlFor="runway-plan">Планирую тратить в месяц</FieldLabel>
          <TextInput
            id="runway-plan"
            inputMode="numeric"
            suffix={ctx.currency === 'USD' ? '$' : '₽'}
            placeholder={ctx.currency === 'USD' ? '1500' : '100000'}
            value={text}
            onChange={type}
            invalid={text.trim() !== '' && own === undefined}
          />
          {text.trim() !== '' && own === undefined && (
            <FieldError>Введите сумму больше нуля, только цифры</FieldError>
          )}
          <p className="text-muted mt-2 text-sm" data-testid="runway-basis">
            {own !== undefined
              ? `Если не зарабатывать и тратить ${money(own)} в месяц.`
              : 'Введите сумму и увидите, на сколько хватит капитала.'}
            {usual && ` Для сравнения: в среднем уходит ${money(usual.spent)}.`}
          </p>
        </div>
      ) : (
        usual && (
          <p className="mt-3 mb-3 text-sm" data-testid="runway-basis">
            Если не зарабатывать и тратить как раньше:{' '}
            <b className="tabular-nums">{money(usual.spent)}</b> в месяц
            {usual.months < Number(basis) && (
              <span className="text-muted"> (полных месяцев пока {usual.months})</span>
            )}
            <span className="text-muted mt-1 block">
              Это среднее вместе с крупными разовыми тратами. Чтобы ввести сумму, которую
              планируете, нажмите «Своя».
            </span>
          </p>
        )
      )}
      {spent !== undefined && (
        <>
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
          {(net !== undefined || coin) && (
            <p className="text-muted border-border border-t pt-3 text-sm">
              {net !== undefined &&
                (net >= 0
                  ? `С обычными доходами капитал растёт примерно на ${money(net)} в месяц. `
                  : `С обычными доходами не хватает ${money(-net)} в месяц: капитала хватит на ${formatLifetime(Math.max(0, capital.total) / -net)}. `)}
              {coin &&
                `Такой месяц стоит примерно ${formatAmount(Number((spent / coin.price).toPrecision(3)), coin.asset)}.`}
            </p>
          )}
        </>
      )}
    </Card>
  );
}

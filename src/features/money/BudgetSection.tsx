import { Flag, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import {
  BUDGETS_KEY,
  TOTAL,
  budgetMonth,
  forecastBasis,
  suggestLimits,
  type BudgetRow,
} from '../../lib/finance/budget';
import { periodOf, periodParam, shiftPeriod, type Period } from '../../lib/finance/period';
import { readNumberText } from '../../lib/numberText';
import { rowLength } from '../../lib/segments';
import { db } from '../../lib/db/db';
import { Answer } from '../../ui/Answer';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { FieldLabel } from '../../ui/controls';
import { Fold, FoldArrow, TrayText } from '../../ui/Fold';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { scrollPageToTop } from '../../ui/scroll';
import { Segments } from '../../ui/Segments';
import { tintColor } from '../../ui/tint';
import { useFold } from '../../ui/useFold';
import { useToast } from '../../ui/Toast';
import { useToday } from '../../ui/useToday';
import { CategorySelect } from './CategorySelect';
import { categoryLook, shortCategory } from './look';
import { Notice, Stack, SumField, TextLink } from './parts';
import { PeriodTitle } from './PeriodTitle';
import type { TxContext } from './TxList';
import { coverage, type MoneyData } from './useMoney';
import { about, daysText, fieldText, moneyText } from './words';

/** A limit to type: the field, «Сохранить» and, if it exists already, a red «Убрать». */
function LimitForm({
  label,
  initial,
  currency,
  onSave,
  onRemove,
  onCancel,
}: {
  label: string;
  initial?: number;
  currency: string;
  onSave: (limit: number) => void;
  onRemove?: () => void;
  onCancel?: () => void;
}) {
  const start = initial === undefined ? '' : fieldText(initial);
  const [text, setText] = useState(start);
  const read = readNumberText(text);
  // a limit converted from the other currency is not rounded by opening it
  const value = text === start ? initial : read.ok && read.value > 0 ? read.value : undefined;
  return (
    <form
      className="narrow:flex-wrap flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (value !== undefined) onSave(value);
      }}
    >
      <SumField
        label={label}
        suffix={currency}
        value={text}
        onChange={setText}
        invalid={text.trim() !== '' && value === undefined}
        className="narrow:flex-[1_0_100%] flex-1"
      />
      <Button
        type="submit"
        size="sm"
        disabled={value === undefined}
        className="border-edge-tray narrow:flex-1 border"
      >
        Сохранить
      </Button>
      {onRemove && (
        <Button
          size="sm"
          variant="destructive"
          onClick={onRemove}
          data-red=""
          className="border-edge-tray narrow:flex-1"
        >
          Убрать
        </Button>
      )}
      {onCancel && (
        <Button
          size="sm"
          variant="outline"
          onClick={onCancel}
          className="border-edge-tray narrow:flex-1"
        >
          Отмена
        </Button>
      )}
    </form>
  );
}

/** A limit for one more category. */
function NewLimit({
  used,
  currency,
  onSave,
  onCancel,
}: {
  used: string[];
  currency: string;
  onSave: (category: string, limit: number) => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState('');
  return (
    <div className="grid gap-2.5">
      <div>
        <FieldLabel htmlFor="budget-category">Категория</FieldLabel>
        <CategorySelect
          id="budget-category"
          side="spending"
          used={used}
          value={category}
          onChange={setCategory}
        />
        <p className="text-muted text-note mt-1.5">«Без категории» — лимит на все траты вместе.</p>
      </div>
      <LimitForm
        label="Лимит на месяц"
        currency={currency}
        onSave={(limit) => onSave(category.trim() || TOTAL, limit)}
        onCancel={onCancel}
      />
    </div>
  );
}

/** How much is missing at the end of the month, if it goes on like this; 0: enough. */
const lackOf = (r: BudgetRow) => (r.status === 'risk' ? about((r.forecast ?? 0) - r.limit) : 0);
/** The forecast stands on the usual months; without them on the pace of this one. */
const lackText = (usual: number) =>
  usual > 0 ? 'если тратить как обычно, не хватит около' : 'при таком темпе не хватит около';

/** One category: what is left in a word, its row, a warning only if it will not last. */
function LimitRow({
  row,
  sign,
  money,
  opsLink,
  usual,
  onSave,
  onRemove,
}: {
  row: BudgetRow;
  sign: string;
  money: (v: number) => string;
  opsLink: string;
  /** Full months behind the forecast; 0: the pace of this month */
  usual: number;
  onSave: (limit: number) => void;
  onRemove: () => void;
}) {
  const fold = useFold();
  const { icon: Glyph, tint } = categoryLook(row.category);
  const over = row.status === 'over';
  const lack = lackOf(row);
  return (
    <div className={cn('relative', fold.open && 'bg-pressed')}>
      {fold.open && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[3px]"
          style={{ backgroundColor: tintColor(tint) }}
        />
      )}
      <button
        type="button"
        {...fold.toggle}
        className={cn(
          'active:bg-pressed grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3.5 pt-[11px] text-left transition-colors duration-150',
          lack > 0 ? 'pb-[9px]' : 'pb-[13px]',
        )}
      >
        <span className="narrow:gap-2 flex min-w-0 items-center gap-3">
          <Glyph
            className="mx-px size-5 shrink-0"
            style={{ color: tintColor(tint) }}
            aria-hidden="true"
          />
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="text-body narrow:text-sm truncate font-medium">
              {shortCategory(row.category)}
            </span>
            <FoldArrow open={fold.open} />
          </span>
        </span>
        <span className="text-muted text-sm whitespace-nowrap">
          {over ? 'сверх' : 'ещё'}{' '}
          <b
            className={cn(
              'narrow:text-body text-base font-semibold',
              over ? 'text-danger' : 'text-text',
            )}
          >
            {money(Math.abs(row.left))}
          </b>
        </span>
        <Segments
          parts={[{ tint, value: row.spent }]}
          goal={row.limit}
          className="col-span-2 mt-[7px]"
        />
        {lack > 0 && (
          <span className="text-muted text-note col-span-2 mt-1.5 text-pretty">
            {lackText(usual)} {money(lack)}
          </span>
        )}
      </button>
      <div {...fold.tray} className="narrow:pl-3.5 pr-3.5 pb-1 pl-12">
        {fold.open && (
          <>
            <p className="text-muted pb-2 text-sm text-pretty">
              Потрачено {money(row.spent)}
              {!over && row.perDay !== undefined && `, можно по ${money(row.perDay)} в день`}.
              Лимит:
            </p>
            <LimitForm
              label={`Лимит на месяц: ${row.category}`}
              initial={row.limit}
              currency={sign}
              onSave={(limit) => {
                fold.close();
                onSave(limit);
              }}
              onRemove={() => {
                fold.close();
                onRemove();
              }}
            />
            <TextLink to={opsLink}>Показать операции</TextLink>
          </>
        )}
      </div>
    </div>
  );
}

/** «Бюджет»: what is left of the limit of the month, then the categories with limits. */
export function BudgetSection({
  data,
  ctx,
  period,
  onPeriod,
  newest,
}: {
  data: MoneyData;
  ctx: TxContext;
  period: Period;
  onPeriod: (p: Period) => void;
  newest?: string;
}) {
  const today = useToday();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const { budgets } = data;

  // a year or all time has no monthly limits: the newest month of it
  const latest = periodOf('month', newest ?? today);
  const month = period.kind === 'month' ? period : latest;
  const covered = coverage(data.txs);
  const {
    rows,
    daysLeft,
    asOf,
    typicalMonths,
    factor = 1,
  } = budgetMonth(
    data.txs,
    periodParam(month),
    budgets,
    ctx.currency,
    data.book,
    data.nowBook,
    covered,
    newest,
    today,
  );
  const money = (v: number) => moneyText(v, ctx.currency);
  const sign = ctx.currency === 'USD' ? '$' : '₽';
  const hasLimits = Object.keys(budgets.limits).length > 0;
  const current = budgets.limits;
  /** From the currency on the screen to the one the limits are kept in */
  const stored = (limit: number) => (hasLimits ? limit / factor : limit);

  const put = (value: typeof budgets) => void db.settings.put({ key: BUDGETS_KEY, value });
  function change(limits: Record<string, number>, text: string) {
    const before = budgets;
    // the first limits fix the currency; later ones stay in it, so a new rate moves nothing
    put({ currency: hasLimits ? budgets.currency : ctx.currency, limits });
    setAdding(false);
    toast({ text, actionLabel: 'Отменить', onAction: () => put(before) });
  }
  const nameOf = (category: string) => (category === TOTAL ? 'все траты' : category);
  const save = (category: string, limit: number) =>
    change(
      { ...current, [category]: stored(limit) },
      `${category in current ? 'Лимит изменён' : 'Лимит добавлен'}: ${nameOf(category)}`,
    );
  const remove = (category: string) =>
    change(
      Object.fromEntries(Object.entries(current).filter(([c]) => c !== category)),
      `Лимит убран: ${nameOf(category)}`,
    );

  function suggest() {
    const found = suggestLimits(data.txs, ctx.currency, data.book, covered);
    if (Object.keys(found).length === 0) {
      toast({ text: 'Нужен хотя бы один полный месяц операций' });
      return;
    }
    const added = Object.entries(found).filter(([c]) => !(c in current));
    if (added.length === 0) {
      toast({ text: 'На все обычные траты лимиты уже есть' });
      return;
    }
    change(
      { ...Object.fromEntries(added.map(([c, v]) => [c, stored(v)])), ...current },
      'Лимиты расставлены по обычным тратам',
    );
  }

  const newLimit = (done: () => void) => (
    <NewLimit
      used={ctx.categories.spending.filter((c) => !(c in current))}
      currency={sign}
      onSave={(category, limit) => {
        done();
        save(category, limit);
      }}
      onCancel={() => setAdding(false)}
    />
  );

  if (!hasLimits) {
    return (
      <Stack>
        <h1 className="sr-only">Бюджет</h1>
        <EmptyPanel
          action={
            adding ? (
              newLimit(() => undefined)
            ) : (
              <div className="grid gap-2">
                <Button block onClick={suggest}>
                  Предложить по моим тратам
                </Button>
                <Button block variant="outline" onClick={() => setAdding(true)}>
                  Задать самому
                </Button>
              </div>
            )
          }
        >
          <h2 className="text-text mb-1.5 text-base font-semibold">Лимиты на месяц</h2>
          Здесь будет видно, сколько осталось, сколько можно тратить в день и хватит ли до конца
          месяца. Можно начать с ваших обычных трат и потом поправить любую сумму.
        </EmptyPanel>
      </Stack>
    );
  }

  const total = rows.find((r) => r.category === TOTAL);
  const over = total !== undefined && total.left < 0;
  const days = daysLeft > 0 ? `ещё ${daysText(daysLeft)}` : 'месяц закончен';
  const param = periodParam(month);
  return (
    <Stack>
      <h1 className="sr-only">Бюджет</h1>
      {param !== periodParam(latest) && (
        <PeriodTitle
          period={month}
          onChange={onPeriod}
          newest={newest}
          note={asOf ? undefined : 'данных нет'}
          monthsOnly
        />
      )}
      {rows.length === 0 && (
        <Notice>
          Лимиты заданы в другой валюте, а курса рубля нет. Переключите валюту сверху.
        </Notice>
      )}
      {total && (
        <Answer
          sum
          testId="budget-left"
          label={over ? `Сверх лимита ${money(total.limit)}` : 'Осталось'}
          side={
            <span data-testid="budget-days">
              {over || daysLeft === 0 ? days : `${money(total.perDay ?? 0)} в день, ${days}`}
            </span>
          }
          value={over ? `+${money(-total.left)}` : money(total.left)}
          after={over ? undefined : `из ${money(total.limit)}`}
          over={over}
          row={
            <>
              <Segments
                size="main"
                parts={[{ tint: 'spent', value: total.spent }]}
                goal={total.limit}
                length={rowLength(total.limit)}
                grow
              />
              {lackOf(total) > 0 && (
                <p className="text-muted text-note mt-2 text-pretty">
                  {lackText(typicalMonths)} {money(lackOf(total))}
                </p>
              )}
            </>
          }
        />
      )}
      {rows.some((r) => r.category !== TOTAL) && (
        <Panel>
          <PanelStrip
            icon={Flag}
            title="Лимиты на категории"
            {...(total ? {} : { hint: <span data-testid="budget-days">{days}</span> })}
          />
          {rows
            .filter((r) => r.category !== TOTAL)
            .map((r) => (
              <LimitRow
                key={r.category}
                row={r}
                sign={sign}
                money={money}
                usual={typicalMonths}
                opsLink={`/money/ops?p=${param}&kind=spending&cat=${encodeURIComponent(r.category)}`}
                onSave={(limit) => save(r.category, limit)}
                onRemove={() => remove(r.category)}
              />
            ))}
        </Panel>
      )}
      <Panel label="Настройка" lines>
        <Fold icon={SlidersHorizontal} title="Настроить лимиты">
          {(close) =>
            adding ? (
              newLimit(close)
            ) : (
              <>
                <TrayText>Лимит на все траты за месяц:</TrayText>
                <LimitForm
                  key={total?.limit}
                  label="Лимит на месяц: все траты"
                  initial={total?.limit}
                  currency={sign}
                  onSave={(limit) => {
                    close();
                    save(TOTAL, limit);
                  }}
                  {...(total
                    ? {
                        onRemove: () => {
                          close();
                          remove(TOTAL);
                        },
                      }
                    : {})}
                />
                <div className="mt-2 flex flex-wrap gap-2 *:flex-auto *:last:flex-none">
                  <Pill onClick={() => setAdding(true)}>Ещё категория</Pill>
                  <Pill
                    onClick={() => {
                      close();
                      suggest();
                    }}
                  >
                    По обычным тратам
                  </Pill>
                  {param === periodParam(latest) && (
                    <Pill
                      onClick={() => {
                        close();
                        onPeriod(shiftPeriod(month, -1));
                        scrollPageToTop(false);
                      }}
                    >
                      Прошлый месяц
                    </Pill>
                  )}
                </div>
                {daysLeft > 0 && (
                  <p className="text-muted text-note mt-2.5 text-pretty">
                    Прогноз: потрачено {forecastBasis(typicalMonths)}.
                  </p>
                )}
              </>
            )
          }
        </Fold>
      </Panel>
    </Stack>
  );
}

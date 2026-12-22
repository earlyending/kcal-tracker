import { CircleAlert, CircleCheck, PiggyBank, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatShortDate } from '../../lib/date';
import { formatNum, parseDecimal } from '../../lib/format';
import {
  BUDGETS_KEY,
  TOTAL,
  budgetMonth,
  readBudgets,
  suggestLimits,
  type BudgetRow,
  type Budgets,
} from '../../lib/finance/budget';
import { formatMoney } from '../../lib/finance/money';
import { periodOf, periodParam, periodRange, type Period } from '../../lib/finance/period';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { Card, FieldLabel, TextInput } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { useToast } from '../../ui/Toast';
import { useToday } from '../../ui/useToday';
import { CategorySelect } from './CategorySelect';
import { PeriodBar } from './PeriodBar';
import type { TxContext } from './TxList';
import { coverage, useMoneySetting, type MoneyData } from './useMoney';

const nameOf = (category: string) => (category === TOTAL ? 'Все траты' : category);

const STATUS = {
  ok: { icon: CircleCheck, className: 'text-ok', bar: 'bg-chart' },
  risk: { icon: TriangleAlert, className: 'text-warning', bar: 'bg-warning' },
  over: { icon: CircleAlert, className: 'text-danger', bar: 'bg-danger' },
} as const;

function statusText(r: BudgetRow, money: (v: number) => string): string {
  if (r.status === 'over') return `Перерасход ${money(-r.left)}`;
  if (Math.round(r.left) <= 0) return 'Лимит потрачен ровно';
  if (r.forecast === undefined) return `Осталось ${money(r.left)}`;
  if (r.status === 'risk')
    return `Осталось ${money(r.left)}, но к концу месяца выйдет ~${money(r.forecast)}`;
  return `Осталось ${money(r.left)} · по ${money(r.perDay ?? 0)} в день`;
}

function LimitForm({
  label,
  initial,
  currency,
  onSave,
  onDelete,
  onCancel,
}: {
  label: string;
  initial?: number;
  currency: string;
  onSave: (limit: number) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial === undefined ? '' : formatNum(initial, 0));
  const value = parseDecimal(text);
  const valid = value !== undefined && value > 0;
  return (
    <form
      className="space-y-3 pb-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave(value);
      }}
    >
      <div>
        <FieldLabel htmlFor="budget-limit">{label}</FieldLabel>
        <TextInput
          id="budget-limit"
          inputMode="decimal"
          suffix={currency}
          value={text}
          onChange={setText}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!valid}>
          Сохранить
        </Button>
        <Button variant="outline" onClick={onCancel}>
          Отмена
        </Button>
        {onDelete && (
          <Button variant="ghost" className="text-danger" onClick={onDelete}>
            Убрать лимит
          </Button>
        )}
      </div>
    </form>
  );
}

/** «Бюджет»: limits by category, what is left and where the month is heading. */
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
  const [budgets, setBudgets] = useMoneySetting<Budgets>(BUDGETS_KEY, readBudgets);
  const [editing, setEditing] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [newCategory, setNewCategory] = useState('');

  // a year or all time has no monthly limits: the newest month of it
  const month = period.kind === 'month' ? period : periodOf('month', newest ?? today);
  const covered = coverage(data.txs);
  const {
    rows,
    daysLeft,
    asOf,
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
  const money = (v: number) => formatMoney(v, ctx.currency);
  const sign = ctx.currency === 'USD' ? '$' : '₽';
  const hasLimits = Object.keys(budgets.limits).length > 0;
  const { to } = periodRange(month);

  function change(limits: Record<string, number>, text: string) {
    const before = budgets;
    // the first limits fix the currency; later ones stay in it, so a new rate moves nothing
    setBudgets({ currency: hasLimits ? budgets.currency : ctx.currency, limits });
    setEditing(undefined);
    setAdding(false);
    setNewCategory('');
    toast({ text, actionLabel: 'Отменить', onAction: () => setBudgets(before) });
  }
  const current = budgets.limits;
  /** From the currency on the screen to the one the limits are kept in */
  const stored = (limit: number) => (hasLimits ? limit / factor : limit);

  function suggest() {
    const found = suggestLimits(data.txs, ctx.currency, data.book, covered);
    if (Object.keys(found).length === 0) {
      toast({ text: 'Нужен хотя бы один полный месяц операций' });
      return;
    }
    const added = Object.fromEntries(Object.entries(found).map(([c, v]) => [c, stored(v)]));
    change({ ...added, ...current }, 'Лимиты расставлены по обычным тратам');
  }

  const addForm = (
    <div className="space-y-3">
      <div>
        <FieldLabel htmlFor="budget-category">Категория</FieldLabel>
        <CategorySelect
          id="budget-category"
          side="spending"
          used={ctx.categories.spending.filter((c) => !(c in budgets.limits))}
          value={newCategory}
          onChange={setNewCategory}
        />
        <p className="text-muted mt-1.5 text-xs">«Без категории» — лимит на все траты вместе.</p>
      </div>
      <LimitForm
        label="Лимит на месяц"
        currency={sign}
        onSave={(limit) =>
          change({ ...current, [newCategory.trim() || TOTAL]: stored(limit) }, 'Лимит добавлен')
        }
        onCancel={() => setAdding(false)}
      />
    </div>
  );

  if (!hasLimits) {
    return (
      <Card>
        <div className="mb-2 flex items-center gap-3">
          <IconTile icon={PiggyBank} tone="emerald" size="sm" />
          <h2 className="font-semibold">Лимиты на месяц</h2>
        </div>
        <p className="text-muted mb-4 text-sm">
          Трекер покажет, сколько осталось, сколько можно тратить в день и хватит ли до конца
          месяца. Можно начать с ваших обычных трат и потом поправить любую сумму.
        </p>
        {adding ? (
          addForm
        ) : (
          <div className="space-y-2">
            <Button size="lg" block onClick={suggest}>
              Предложить по моим тратам
            </Button>
            <Button size="lg" variant="outline" block onClick={() => setAdding(true)}>
              Задать самому
            </Button>
          </div>
        )}
      </Card>
    );
  }

  return (
    <>
      <PeriodBar period={month} onChange={onPeriod} newest={newest} onlyArrows />
      <Card className="px-0 pb-1">
        <p className="text-muted px-4 pb-3 text-sm" data-testid="budget-days">
          {daysLeft === 0
            ? 'Месяц закончен'
            : asOf
              ? `Данные по ${formatShortDate(asOf, today)}, впереди дней: ${daysLeft}`
              : `В этом месяце операций ещё нет (до ${formatShortDate(to ?? today, today)})`}
        </p>
        {rows.length === 0 && (
          <p className="text-warning px-4 pb-3 text-sm">
            Лимиты заданы в другой валюте, а курса рубля нет. Переключите валюту сверху.
          </p>
        )}
        <ul>
          {rows.map((r) => {
            const s = STATUS[r.status];
            const share = Math.max(0, r.spent) / r.limit;
            return (
              <li key={r.category} className="border-border border-t px-4">
                <button
                  type="button"
                  aria-expanded={editing === r.category}
                  onClick={() => setEditing(editing === r.category ? undefined : r.category)}
                  className="w-full py-3 text-left"
                >
                  <span className="flex items-baseline gap-2">
                    <span
                      className={cn(
                        'min-w-0 flex-1 break-words',
                        r.category === TOTAL && 'font-semibold',
                      )}
                    >
                      {nameOf(r.category)}
                    </span>
                    <span className="tabular-nums">
                      <span className="font-medium">{money(r.spent)}</span>
                      <span className="text-muted text-sm"> из {money(r.limit)}</span>
                    </span>
                  </span>
                  <span className="bg-surface-2 relative mt-2 block h-2 overflow-hidden rounded-full">
                    <span
                      className={cn('block h-full rounded-full', s.bar)}
                      style={{ width: `${Math.min(100, Math.round(share * 100))}%` }}
                    />
                  </span>
                  <span className="mt-1.5 flex items-start gap-1.5 text-xs">
                    <s.icon
                      className={cn('mt-px size-3.5 shrink-0', s.className)}
                      aria-hidden="true"
                    />
                    <span
                      className={cn('tabular-nums', r.status === 'ok' ? 'text-muted' : s.className)}
                    >
                      {statusText(r, money)}
                    </span>
                  </span>
                </button>
                {editing === r.category && (
                  <>
                    <LimitForm
                      label={`Лимит на месяц: ${nameOf(r.category)}`}
                      initial={r.limit}
                      currency={sign}
                      onSave={(limit) =>
                        change({ ...current, [r.category]: stored(limit) }, 'Лимит изменён')
                      }
                      onDelete={() =>
                        change(
                          Object.fromEntries(
                            Object.entries(current).filter(([c]) => c !== r.category),
                          ),
                          `Лимит убран: ${nameOf(r.category)}`,
                        )
                      }
                      onCancel={() => setEditing(undefined)}
                    />
                    <Link
                      to={`/money/ops?p=${periodParam(month)}&kind=spending${r.category === TOTAL ? '' : `&cat=${encodeURIComponent(r.category)}`}`}
                      className="text-accent mb-2 flex min-h-11 items-center text-sm font-medium"
                    >
                      Показать операции
                    </Link>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {rows.length === 0 ? null : adding ? (
          <div className="border-border border-t px-4 pt-3">{addForm}</div>
        ) : (
          <div className="border-border flex flex-wrap gap-x-2 border-t px-2 py-1">
            <Button
              variant="ghost"
              className="text-accent"
              onClick={() => {
                setEditing(undefined);
                setAdding(true);
              }}
            >
              Добавить лимит
            </Button>
            <Button variant="ghost" className="text-accent" onClick={suggest}>
              Дополнить по тратам
            </Button>
          </div>
        )}
      </Card>
      <p className="text-muted px-1 text-xs">
        Прогноз: потрачено плюс то, что обычно уходит в оставшиеся дни месяца (по последним трём
        полным месяцам).
      </p>
    </>
  );
}

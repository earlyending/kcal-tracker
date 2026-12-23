import { Check } from 'lucide-react';
import type { LogEntry, Meal } from '../../lib/db/types';
import { formatGrouped } from '../../lib/format';
import { balance, type Totals } from '../../lib/nutrition/entries';
import type { Norms } from '../../lib/nutrition/norms';
import { rowLength } from '../../lib/segments';
import { Answer } from '../../ui/Answer';
import { ButtonLink } from '../../ui/button';
import { Cell, Cells } from '../../ui/Cells';
import { cn } from '../../ui/cn';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { Key, Segments } from '../../ui/Segments';
import { scrollPageToPanel } from '../../ui/scroll';
import { macroWords } from './dayWords';
import { diaryQuery, mealTitle } from './diaryParams';
import { MEAL_ICONS, MEAL_ORDER, mealPanelId } from './meals';

export type DayMeals = Record<Meal, { entries: LogEntry[]; totals: Totals }>;

/** The answer of the diary: «Осталось 962 из 2 150», its row in the colours of the meals and their legend. */
export function DayAnswer({
  meals,
  eaten,
  target,
  date,
}: {
  meals: DayMeals;
  eaten: number;
  /** Absent while the profile has no norm */
  target: number | undefined;
  date: string;
}) {
  const b = target === undefined ? undefined : balance(target, eaten);
  const over = b?.kind === 'over';
  const goal = b?.kind === 'exact' ? eaten : target; // half a kcal is neither left nor over
  const words =
    b === undefined || target === undefined
      ? { label: 'Съедено, ккал', value: formatGrouped(eaten) }
      : over
        ? {
            label: 'Перебор, ккал',
            value: `+${formatGrouped(b.amount)}`,
            after: `сверх ${formatGrouped(target)}`,
          }
        : {
            label: 'Осталось, ккал',
            value: formatGrouped(b.amount),
            after: `из ${formatGrouped(target)}`,
          };
  return (
    <Answer
      {...words}
      over={over}
      testId="balance"
      row={
        <Segments
          size="main"
          parts={MEAL_ORDER.map((m) => ({ tint: m, value: meals[m].totals.values.kcal }))}
          goal={goal}
          length={goal === undefined ? undefined : rowLength(goal)}
          grow
        />
      }
      cells={
        <Cells>
          {MEAL_ORDER.map((m) => {
            const { entries, totals } = meals[m];
            const kcal = formatGrouped(totals.values.kcal);
            const look = { icon: MEAL_ICONS[m], tint: m, value: kcal };
            return entries.length > 0 ? (
              <Cell
                key={m}
                {...look}
                label={`${mealTitle(m)}, ${kcal} ккал. Показать записи`}
                onClick={() => scrollPageToPanel(mealPanelId(m))}
              />
            ) : (
              <Cell
                key={m}
                {...look}
                label={`${mealTitle(m)}, записей нет. Добавить`}
                to={`/add${diaryQuery(date, m)}`}
              />
            );
          })}
        </Cells>
      }
    />
  );
}

const MACROS = [
  { key: 'protein', title: 'Белки' },
  { key: 'fat', title: 'Жиры' },
  { key: 'carbs', title: 'Углеводы' },
] as const;

/** One row and one answer in words for each; how much is eaten stands in «За день» under the meals. */
export function DayMacros({ totals, norms }: { totals: Totals; norms: Norms | undefined }) {
  if (!norms) {
    return (
      <EmptyPanel
        action={
          <ButtonLink to="/profile/edit" size="sm" variant="secondary">
            Изменить данные
          </ButtonLink>
        }
      >
        Нормы пока нет: в профиле не хватает данных для расчёта.
      </EmptyPanel>
    );
  }
  return (
    <Panel label="Белки, жиры, углеводы">
      <ul className="grid gap-2.5 px-3.5 pt-[7px] pb-3">
        {MACROS.map(({ key, title }) => {
          const target = norms.values[key];
          const eaten = totals.values[key];
          const { text, state } = macroWords(key, {
            eaten,
            target,
            incomplete: totals.missing[key] > 0,
          });
          return (
            <li key={key}>
              <p className="text-body flex items-baseline justify-between gap-2 leading-5 whitespace-nowrap">
                <span className="font-medium">
                  <Key tint={key} className="narrow:hidden mr-[7px]" />
                  {title}
                </span>
                <b
                  className={cn(
                    'narrow:text-body text-[17px] leading-5 font-semibold tracking-[-0.01em]',
                    state === 'met' && 'text-ok',
                    state === 'over' && 'text-danger',
                  )}
                >
                  {state === 'met' && (
                    <Check
                      className="narrow:hidden mr-[5px] inline size-[18px] align-[-3px]"
                      aria-hidden="true"
                    />
                  )}
                  {text}
                </b>
              </p>
              <Segments
                parts={[{ tint: key, value: Math.round(eaten) }]}
                goal={Math.round(target)}
                excess={state === 'over' ? 'over' : 'fine'}
                className="mt-[5px]"
              />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

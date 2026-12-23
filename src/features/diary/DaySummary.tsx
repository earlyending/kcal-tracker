import { formatGrouped } from '../../lib/format';
import { balance, type Totals } from '../../lib/nutrition/entries';
import type { Norms } from '../../lib/nutrition/norms';
import { Answer } from '../../ui/Answer';
import { Bar } from '../../ui/Bar';
import { ButtonLink } from '../../ui/button';
import { cn } from '../../ui/cn';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { eatenShare, macroWords } from './dayWords';

const MACROS = [
  { key: 'protein', title: 'Белки' },
  { key: 'fat', title: 'Жиры' },
  { key: 'carbs', title: 'Углеводы' },
] as const;

/** One line and one answer in words for each; how much is eaten stands in «За день» under the meals. */
function DayMacros({ totals, norms }: { totals: Totals; norms: Norms }) {
  return (
    <section aria-label="Белки, жиры, углеводы">
      <ul className="mt-2.5">
        {MACROS.map(({ key, title }) => {
          const target = norms.values[key];
          const eaten = totals.values[key];
          const { text, state } = macroWords(key, {
            eaten,
            target,
            incomplete: totals.missing[key] > 0,
          });
          return (
            <li key={key} className="pt-[7px] pb-2">
              <p className="text-body flex items-baseline justify-between gap-2 leading-5 whitespace-nowrap">
                <span className="font-medium">{title}</span>
                <b
                  className={cn(
                    'narrow:text-body text-base leading-5 font-semibold',
                    state === 'met' && 'text-ok',
                    state === 'over' && 'text-danger',
                  )}
                >
                  {text}
                </b>
              </p>
              <Bar
                tint={key}
                percent={state === 'left' ? (eaten / target) * 100 : 100}
                className="mt-1.5"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The card of the diary: «Осталось 962 из 2 150», how much of it is eaten, and the three macros. */
export function DayCard({ totals, norms }: { totals: Totals; norms: Norms | undefined }) {
  const eaten = totals.values.kcal;
  const target = norms?.values.kcal;
  const b = target === undefined ? undefined : balance(target, eaten);
  const over = b?.kind === 'over';
  const share = target === undefined ? undefined : eatenShare(eaten, target);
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
    <>
      <Panel>
        <div className="px-3.5 pt-2 pb-1.5">
          <Answer
            {...words}
            sum
            over={over}
            testId="balance"
            side={share && <span className="text-muted">съедено {share}</span>}
          />
          {norms && <DayMacros totals={totals} norms={norms} />}
        </div>
      </Panel>
      {!norms && (
        <EmptyPanel
          action={
            <ButtonLink to="/profile/edit" size="sm" variant="secondary">
              Изменить данные
            </ButtonLink>
          }
        >
          Нормы пока нет: в профиле не хватает данных для расчёта.
        </EmptyPanel>
      )}
    </>
  );
}

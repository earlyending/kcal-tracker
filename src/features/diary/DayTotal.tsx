import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import { copyEntries } from '../../lib/db/diaryRepo';
import { formatGrouped } from '../../lib/format';
import type { Totals } from '../../lib/nutrition/entries';
import type { Norms } from '../../lib/nutrition/norms';
import { cn } from '../../ui/cn';
import { Fold, TrayText } from '../../ui/Fold';
import { Panel } from '../../ui/Panel';
import { Pill, Pills } from '../../ui/Pills';
import { useToast } from '../../ui/Toast';
import { copiedToast } from './copied';
import { wholeGrams } from './dayWords';
import { FOOD_GRID, MacroCells } from './MealPanel';
import { CopyToForm } from './trayForms';

/** What was eaten: the only place of the diary that says it. In the tray: the norm and copying the day. */
export function DayTotal({
  totals,
  norms,
  explained,
  date,
  today,
}: {
  totals: Totals;
  norms: Norms | undefined;
  /** How the watch changed the norm of this day */
  explained?: string;
  date: string;
  today: string;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [copying, setCopying] = useState(false);
  const { values, missing } = totals;
  const kcal = formatGrouped(values.kcal);

  async function copyDay(target: string) {
    toast(copiedToast(await copyEntries(db, { date }, { date: target }), target, today));
  }

  return (
    <Panel>
      <div>
        <Fold
          icon={CalendarDays}
          title="За день"
          answer={kcal}
          answerLabel={`${kcal} ккал`}
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            setCopying(false);
          }}
        >
          {(close) =>
            copying ? (
              <CopyToForm
                label="Весь день: копировать на дату"
                defaultDate={date === today ? addDays(date, 1) : today}
                onCopy={(d) => {
                  close();
                  void copyDay(d);
                }}
                onCancel={() => setCopying(false)}
              />
            ) : (
              <>
                {norms && (
                  <TrayText>
                    Норма: белки {wholeGrams(norms.values.protein)}&nbsp;г, жиры{' '}
                    {wholeGrams(norms.values.fat)}&nbsp;г, углеводы {wholeGrams(norms.values.carbs)}
                    &nbsp;г
                  </TrayText>
                )}
                {explained && (
                  <TrayText>
                    <span data-testid="activity-explain">{explained}</span>
                  </TrayText>
                )}
                <Pills>
                  <Pill onClick={() => setCopying(true)}>Копировать день</Pill>
                </Pills>
              </>
            )
          }
        </Fold>
        <p
          className={cn(
            FOOD_GRID,
            open ? 'border-border border-t pt-2 pb-2.5' : '-mt-[7px] pb-2.5',
          )}
        >
          <span className="text-muted text-sm leading-[1.45] whitespace-nowrap">
            {norms && `из ${formatGrouped(norms.values.kcal)}`}
          </span>
          <MacroCells n={values} />
        </p>
        {missing.protein + missing.fat + missing.carbs > 0 && (
          <p className="text-note text-muted -mt-1 px-3.5 pb-2.5 text-pretty">
            У части записей нет данных о БЖУ, сумма неполная
          </p>
        )}
      </div>
    </Panel>
  );
}

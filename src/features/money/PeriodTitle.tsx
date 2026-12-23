import type { ReactNode } from 'react';
import {
  periodOf,
  periodRange,
  shiftPeriod,
  type Period,
  type PeriodKind,
} from '../../lib/finance/period';
import { Pill, Pills } from '../../ui/Pills';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { useCalendarToday } from '../../ui/useToday';
import { periodName } from './words';

const KINDS: { value: PeriodKind; title: string }[] = [
  { value: 'month', title: 'Месяц' },
  { value: 'year', title: 'Год' },
  { value: 'all', title: 'Всё время' },
];

/**
 * Switching keeps the place: December 2026 → 2026; 2026 → the newest month of 2026
 * (or December); all time → the period of the newest operation.
 */
function switchKind(period: Period, kind: PeriodKind, newest: string): Period {
  if (period.kind === 'all') return periodOf(kind, newest);
  if (period.kind === 'year' && kind === 'month') {
    return periodOf(
      'month',
      newest.startsWith(`${period.year}-`) ? newest : `${period.year}-12-01`,
    );
  }
  return periodOf(kind, periodRange(period).from ?? newest);
}

/**
 * «Декабрь ⌄ данные по 22 дек ‹ ›»: the name opens month, year and all time, the arrows never go past
 * today or the newest operation. With `title` the period stands in second colour after it.
 */
export function PeriodTitle({
  period,
  onChange,
  newest,
  title,
  note,
  monthsOnly,
}: {
  period: Period;
  onChange: (p: Period) => void;
  newest?: string;
  title?: string;
  note?: ReactNode;
  /** The screen works with months */
  monthsOnly?: boolean;
}) {
  const today = useCalendarToday();
  const limit = newest && newest > today ? newest : today;
  const next = shiftPeriod(period, 1);
  const nextFrom = periodRange(next).from;
  const name = periodName(period, today);
  const step = { month: 'месяц', year: 'год', all: '' }[period.kind];
  return (
    <ScreenTitle
      title={title ?? name}
      date={
        <span data-testid="money-period" data-period={name}>
          {title ? name.toLowerCase() : note}
        </span>
      }
      {...(period.kind === 'all'
        ? {}
        : {
            back: {
              label: `Предыдущий ${step}`,
              onClick: () => onChange(shiftPeriod(period, -1)),
            },
            forth: {
              label: `Следующий ${step}`,
              onClick: () => onChange(next),
              disabled: nextFrom !== undefined && nextFrom > limit,
            },
          })}
      tray={
        monthsOnly
          ? undefined
          : (close) => (
              <Pills label="Период">
                {KINDS.map((k) => (
                  <Pill
                    key={k.value}
                    pressed={k.value === period.kind}
                    onClick={() => {
                      onChange(switchKind(period, k.value, newest ?? today));
                      close();
                    }}
                  >
                    {k.title}
                  </Pill>
                ))}
              </Pills>
            )
      }
    />
  );
}

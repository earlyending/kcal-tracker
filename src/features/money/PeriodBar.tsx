import { ChevronLeft, ChevronRight } from 'lucide-react';
import { localDateString } from '../../lib/date';
import {
  periodOf,
  periodRange,
  periodTitle,
  shiftPeriod,
  type Period,
  type PeriodKind,
} from '../../lib/finance/period';
import { buttonVariants } from '../../ui/buttonVariants';
import { Segmented } from '../../ui/controls';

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

/** Месяц / Год / Всё время + ‹ Декабрь 2026 ›. Never goes past today or the newest operation. */
export function PeriodBar({
  period,
  onChange,
  newest,
}: {
  period: Period;
  onChange: (p: Period) => void;
  newest?: string;
}) {
  const today = localDateString();
  const limit = newest && newest > today ? newest : today;
  const next = shiftPeriod(period, 1);
  const nextFrom = periodRange(next).from;
  const nextDisabled = period.kind === 'all' || (nextFrom !== undefined && nextFrom > limit);
  return (
    <div className="mb-3">
      <Segmented
        label="Период"
        size="sm"
        value={period.kind}
        options={KINDS}
        onChange={(kind) => onChange(switchKind(period, kind, newest ?? today))}
      />
      {period.kind !== 'all' && (
        <div className="mt-2 flex items-center">
          <button
            type="button"
            aria-label="Предыдущий период"
            onClick={() => onChange(shiftPeriod(period, -1))}
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <h2 className="flex-1 text-center text-lg font-semibold" data-testid="money-period">
            {periodTitle(period)}
          </h2>
          <button
            type="button"
            aria-label="Следующий период"
            onClick={() => onChange(next)}
            disabled={nextDisabled}
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

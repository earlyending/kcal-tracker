import { CalendarClock } from 'lucide-react';
import { formatDayTitle } from '../../lib/date';
import { cn } from '../../ui/cn';

/** «Запись на: вчера» — only when an entry would go to another day than today. */
export function DayNote({
  date,
  today,
  className = 'mb-3',
}: {
  date: string;
  today: string;
  className?: string;
}) {
  if (date === today) return null;
  return (
    <p
      className={cn('text-warning flex items-center gap-2 px-1 text-sm', className)}
      data-testid="day-note"
    >
      <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
      Запись на: {formatDayTitle(date, today).toLowerCase()}
    </p>
  );
}

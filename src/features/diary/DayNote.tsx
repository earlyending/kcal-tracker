import { CalendarClock } from 'lucide-react';
import { formatDayTitle } from '../../lib/date';

/** «Запись на: вчера» — only when an entry would go to another day than today. */
export function DayNote({ date, today }: { date: string; today: string }) {
  if (date === today) return null;
  return (
    <p className="text-warning mb-3 flex items-center gap-2 px-1 text-sm" data-testid="day-note">
      <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
      Запись на: {formatDayTitle(date, today).toLowerCase()}
    </p>
  );
}

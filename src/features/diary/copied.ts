import { formatDayTitle } from '../../lib/date';
import { db } from '../../lib/db/db';
import { deleteEntries } from '../../lib/db/diaryRepo';
import type { LogEntry } from '../../lib/db/types';

/** «Отменить» in the message after copying */
export const undoCopy = (copies: LogEntry[]) => ({
  actionLabel: 'Отменить',
  onAction: () => void deleteEntries(db, copies),
});

export function copiedToast(copies: LogEntry[], target: string, today: string) {
  if (copies.length === 0) return { text: 'Копировать нечего: записей нет' };
  return {
    done: true,
    text: `Скопировано записей: ${copies.length} → ${formatDayTitle(target, today)}`,
    ...undoCopy(copies),
  };
}

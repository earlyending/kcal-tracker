import { useLiveQuery } from 'dexie-react-hooks';
import { DatabaseBackup, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LAST_BACKUP_KEY } from '../../lib/backup/backup';
import { BACKUP_SNOOZE_KEY, backupReminder } from '../../lib/backup/reminder';
import { parseLocalDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { buttonVariants } from '../../ui/buttonVariants';

const num = (v: unknown) => (typeof v === 'number' ? v : undefined);

/** Diary banner: «Давно не сохраняли копию» (SPEC §8). «Скрыть» snoozes it for 3 days. */
export function BackupReminder() {
  const [now] = useState(() => Date.now());
  const state = useLiveQuery(async () => {
    const first = await db.log.orderBy('date').first();
    const p = first ? parseLocalDate(first.date) : undefined;
    return backupReminder({
      lastBackupAt: num((await db.settings.get(LAST_BACKUP_KEY))?.value),
      firstEntryAt: p ? new Date(p.y, p.m - 1, p.d).getTime() : undefined,
      snoozedAt: num((await db.settings.get(BACKUP_SNOOZE_KEY))?.value),
      now,
    });
  }, [now]);
  if (!state?.show) return null;

  return (
    <div
      role="note"
      className="mb-3 flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 pl-3.5"
    >
      <DatabaseBackup className="text-warning size-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm">
        {state.days === undefined
          ? 'Копию данных ещё не сохраняли'
          : `Последняя копия — ${state.days} дн. назад`}
      </p>
      <Link
        to="/profile/data"
        className={buttonVariants({ size: 'sm', variant: 'secondary', className: 'shrink-0' })}
      >
        Сохранить
      </Link>
      <button
        type="button"
        aria-label="Скрыть напоминание на 3 дня"
        onClick={() => void db.settings.put({ key: BACKUP_SNOOZE_KEY, value: Date.now() })}
        className="text-muted -my-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-2"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

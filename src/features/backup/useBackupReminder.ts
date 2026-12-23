import { useLiveQuery } from 'dexie-react-hooks';
import { LAST_BACKUP_KEY } from '../../lib/backup/backup';
import { BACKUP_SNOOZE_KEY, backupReminder } from '../../lib/backup/reminder';
import { parseLocalDate } from '../../lib/date';
import { db } from '../../lib/db/db';

const num = (v: unknown) => (typeof v === 'number' ? v : undefined);

/** Is it time to remind (SPEC §8)? `today` recounts the days when the app stays open. */
export function useBackupReminder(today: string) {
  return useLiveQuery(async () => {
    const first = await db.log.orderBy('date').first();
    const p = first ? parseLocalDate(first.date) : undefined;
    const firstMoney = await db.finImports.orderBy('importedAt').first();
    const firsts = [
      p ? new Date(p.y, p.m - 1, p.d).getTime() : undefined,
      firstMoney?.importedAt,
    ].filter((v) => v !== undefined);
    return backupReminder({
      lastBackupAt: num((await db.settings.get(LAST_BACKUP_KEY))?.value),
      firstEntryAt: firsts.length > 0 ? Math.min(...firsts) : undefined,
      snoozedAt: num((await db.settings.get(BACKUP_SNOOZE_KEY))?.value),
      now: Date.now(),
    });
  }, [today]);
}

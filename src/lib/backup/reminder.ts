// SPEC §8: «последний бэкап был N дней назад», если прошло больше 14 дней.

export const BACKUP_REMIND_AFTER_DAYS = 14;
/** «Скрыть» hides the reminder for this many days */
export const BACKUP_SNOOZE_DAYS = 3;
export const BACKUP_SNOOZE_KEY = 'backupReminderSnoozedAt';

const DAY_MS = 86_400_000;

export type BackupReminder =
  | { show: false }
  /** `days` since the last backup; undefined = a backup was never saved */
  | { show: true; days: number | undefined };

/**
 * Show the reminder when there is something to lose (diary entries or loaded money) and the last
 * backup (or, if there was none, the first of them) is more than 14 days old — unless snoozed recently.
 */
export function backupReminder(input: {
  lastBackupAt: number | undefined;
  firstEntryAt: number | undefined;
  snoozedAt: number | undefined;
  now: number;
}): BackupReminder {
  const { lastBackupAt, firstEntryAt, snoozedAt, now } = input;
  if (firstEntryAt === undefined) return { show: false };
  const since = lastBackupAt ?? firstEntryAt;
  const days = Math.floor((now - since) / DAY_MS);
  if (days <= BACKUP_REMIND_AFTER_DAYS) return { show: false };
  if (snoozedAt !== undefined && now - snoozedAt < BACKUP_SNOOZE_DAYS * DAY_MS) {
    return { show: false };
  }
  return { show: true, days: lastBackupAt === undefined ? undefined : days };
}

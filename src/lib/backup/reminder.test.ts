import { describe, expect, it } from 'vitest';
import { backupReminder } from './reminder';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 17, 12);

describe('backup reminder (SPEC §8: more than 14 days)', () => {
  it('nothing to lose → no reminder', () => {
    expect(
      backupReminder({
        lastBackupAt: undefined,
        firstEntryAt: undefined,
        snoozedAt: undefined,
        now,
      }),
    ).toEqual({ show: false });
  });

  it('14 days is fine, 15 days reminds with the number of days', () => {
    const base = { firstEntryAt: now - 100 * DAY, snoozedAt: undefined, now };
    expect(backupReminder({ ...base, lastBackupAt: now - 14 * DAY })).toEqual({ show: false });
    expect(backupReminder({ ...base, lastBackupAt: now - 15 * DAY })).toEqual({
      show: true,
      days: 15,
    });
  });

  it('never saved: counts from the first diary entry', () => {
    const base = { lastBackupAt: undefined, snoozedAt: undefined, now };
    expect(backupReminder({ ...base, firstEntryAt: now - 3 * DAY })).toEqual({ show: false });
    expect(backupReminder({ ...base, firstEntryAt: now - 20 * DAY })).toEqual({
      show: true,
      days: undefined,
    });
  });

  it('«Скрыть» hides it for 3 days', () => {
    const base = { lastBackupAt: now - 30 * DAY, firstEntryAt: now - 60 * DAY, now };
    expect(backupReminder({ ...base, snoozedAt: now - 2 * DAY }).show).toBe(false);
    expect(backupReminder({ ...base, snoozedAt: now - 3 * DAY }).show).toBe(true);
  });
});

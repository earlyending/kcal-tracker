import { DatabaseBackup } from 'lucide-react';
import { BACKUP_SNOOZE_KEY } from '../../lib/backup/reminder';
import { db } from '../../lib/db/db';
import { Fold, TrayText } from '../../ui/Fold';
import { Pill, Pills } from '../../ui/Pills';

/** Low line at the bottom of the diary: «Копия данных 20 дн. назад». «Скрыть» snoozes it for 3 days. */
export function BackupLine({ days }: { days: number | undefined }) {
  return (
    <div role="note">
      <Fold
        icon={DatabaseBackup}
        tint="warning"
        title="Копия данных"
        hint={days === undefined ? 'ещё нет' : `${days} дн. назад`}
      >
        <TrayText>
          {days === undefined
            ? 'Копию данных ещё не сохраняли'
            : `Последняя копия — ${days} дн. назад`}
          . Все записи лежат только на этом телефоне.
        </TrayText>
        <Pills>
          <Pill to="/profile/data">Сохранить копию</Pill>
          <Pill
            label="Скрыть напоминание на 3 дня"
            onClick={() => void db.settings.put({ key: BACKUP_SNOOZE_KEY, value: Date.now() })}
          >
            Скрыть на 3 дня
          </Pill>
        </Pills>
      </Fold>
    </div>
  );
}

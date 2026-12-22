import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { backupCounts, phoneCounts, type Backup, type DataCounts } from '../../lib/backup/backup';
import { db } from '../../lib/db/db';
import { cn } from '../../ui/cn';
import { PrimaryButton, SecondaryButton } from '../../ui/controls';
import { ConfirmDialog } from '../../ui/dialog';

const ROWS: { key: keyof DataCounts; title: string; table: keyof Backup['data'] }[] = [
  { key: 'entries', title: 'Записи дневника', table: 'log' },
  { key: 'weights', title: 'Взвешивания', table: 'weights' },
  { key: 'foods', title: 'Свои и найденные продукты', table: 'foods' },
  { key: 'recipes', title: 'Свои рецепты', table: 'recipes' },
  { key: 'sets', title: 'Наборы', table: 'sets' },
  { key: 'water', title: 'Записи воды', table: 'water' },
  { key: 'activity', title: 'Дни активности', table: 'activity' },
  { key: 'finTx', title: 'Деньги: операции', table: 'finTx' },
  { key: 'finAccounts', title: 'Деньги: счета', table: 'finAccounts' },
];

/** «В копии / На телефоне» for every kind of data, so nothing disappears unnoticed. */
export function RestorePreview({
  backup,
  skipped,
  title,
  onConfirm,
  onCancel,
}: {
  backup: Backup;
  skipped: number;
  title: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const phone = useLiveQuery(() => phoneCounts(db), []);
  if (!phone) return null;
  const copy = backupCounts(backup);
  const rows = ROWS.map((r) => {
    const kept = backup.absent?.includes(r.table) ?? false;
    return {
      ...r,
      kept,
      inCopy: copy[r.key],
      now: phone[r.key],
      less: !kept && copy[r.key] < phone[r.key],
    };
  }).filter((r) => r.inCopy > 0 || r.now > 0);
  const losses = rows.filter((r) => r.less);

  return (
    <div className="border-border mt-3 border-t pt-3">
      <p className="mb-2 text-sm font-medium">{title}</p>
      <table className="mb-3 w-full text-sm tabular-nums" data-testid="restore-table">
        <thead>
          <tr className="text-muted text-xs">
            <th className="pb-1 text-left font-normal" />
            <th className="pb-1 text-right font-normal whitespace-nowrap">на телефоне</th>
            <th className="pb-1 text-right font-normal">станет</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-border border-t">
              <td className="py-1.5 pr-2">{r.title}</td>
              <td className="text-right">{r.now}</td>
              <td
                className={cn(
                  'pl-3 text-right whitespace-nowrap',
                  r.less && 'text-danger font-semibold',
                )}
              >
                {r.kept ? 'не изменится' : r.inCopy}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.some((r) => r.kept && r.now > 0) && (
        <p className="text-muted mb-3 text-sm">
          Копия сделана старой версией и не знает о части разделов. Они останутся как есть.
        </p>
      )}
      {skipped > 0 && (
        <p className="text-warning mb-3 text-sm">
          В файле повреждено записей: {skipped}. Они будут пропущены, остальное восстановится.
        </p>
      )}
      {losses.length > 0 && (
        <p className="text-danger mb-3 text-sm">
          Красным отмечено то, чего станет меньше. Сначала сохраните копию нынешних данных (кнопка
          выше).
        </p>
      )}
      <div className="space-y-2">
        <PrimaryButton onClick={() => (losses.length > 0 ? setAsking(true) : onConfirm())}>
          Заменить данные
        </PrimaryButton>
        <SecondaryButton onClick={onCancel}>Отмена</SecondaryButton>
      </div>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Данных станет меньше"
        confirmLabel="Заменить"
        destructive
        onConfirm={onConfirm}
      >
        <ul className="space-y-1">
          {losses.map((r) => (
            <li key={r.key}>
              {r.title}: {r.now} → {r.inCopy}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </div>
  );
}

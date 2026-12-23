import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { backupCounts, phoneCounts, type Backup, type DataCounts } from '../../lib/backup/backup';
import { db } from '../../lib/db/db';
import { formatGrouped } from '../../lib/format';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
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

/** «На телефоне / станет» for every kind of data, so nothing disappears unnoticed. Stands in a panel. */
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
    <div className="p-3.5">
      <p className="text-body mb-2 font-medium text-pretty">{title}</p>
      {rows.length === 0 ? (
        <p className="text-muted mb-3 text-sm">Ни в копии, ни на телефоне записей нет.</p>
      ) : (
        <table className="narrow:text-note mb-3 w-full text-sm" data-testid="restore-table">
          <thead>
            <tr className="text-muted text-note">
              <th className="pb-1 text-left font-normal" />
              <th className="pb-1 text-right font-normal">на{'\u00a0'}телефоне</th>
              <th className="pb-1 text-right font-normal">станет</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-border border-t">
                <td className="py-2 pr-2">{r.title}</td>
                <td className="text-right whitespace-nowrap">{formatGrouped(r.now)}</td>
                <td
                  className={cn(
                    'narrow:whitespace-normal py-2 pl-3 text-right whitespace-nowrap',
                    r.kept ? 'text-muted' : 'font-semibold',
                    r.less && 'text-danger',
                  )}
                >
                  {r.kept ? 'не изменится' : formatGrouped(r.inCopy)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.some((r) => r.kept && r.now > 0) && (
        <p className="text-muted mb-3 text-sm text-pretty">
          Копия сделана старой версией и не знает о части разделов. Они останутся как есть.
        </p>
      )}
      {skipped > 0 && (
        <p className="text-warning mb-3 text-sm text-pretty">
          В файле повреждено записей: {formatGrouped(skipped)}. Они будут пропущены, остальное
          восстановится.
        </p>
      )}
      {losses.length > 0 && (
        <p className="text-danger mb-3 text-sm text-pretty">
          Красным отмечено то, чего станет меньше. Сначала сохраните копию нынешних данных (кнопка
          выше).
        </p>
      )}
      <div className="space-y-2">
        <Button
          block
          variant={losses.length > 0 ? 'destructive' : 'default'}
          onClick={() => (losses.length > 0 ? setAsking(true) : onConfirm())}
        >
          Заменить данные
        </Button>
        <Button block variant="outline" onClick={onCancel}>
          Отмена
        </Button>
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
              {r.title}: {formatGrouped(r.now)} → {formatGrouped(r.inCopy)}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </div>
  );
}

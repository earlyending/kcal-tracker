import { useLiveQuery } from 'dexie-react-hooks';
import { FileUp } from 'lucide-react';
import { buttonVariants } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { BackButton } from '../../ui/BackButton';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  LAST_BACKUP_KEY,
  createBackup,
  diaryCsv,
  parseBackup,
  phoneCounts,
  restoreBackup,
  type Backup,
} from '../../lib/backup/backup';
import { localDateString } from '../../lib/date';
import { db } from '../../lib/db/db';
import { ensureLocalBase } from '../../lib/foods/localBase';
import { Card, PrimaryButton, SecondaryButton, Warning } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useToast } from '../../ui/Toast';
import { RestorePreview } from './RestorePreview';
import { backupFile, rememberBackup, shareOrDownload } from './saveCopy';

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** «Вернуть как было» after a restore stays longer than a usual toast */
const RESTORE_UNDO_MS = 20_000;

export function DataPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const lastBackupAt = useLiveQuery(async () => {
    const v = (await db.settings.get(LAST_BACKUP_KEY))?.value;
    return typeof v === 'number' ? v : null;
  }, []);
  const counts = useLiveQuery(() => phoneCounts(db), []);
  const [pending, setPending] = useState<{ file: File; isBackup: boolean }>();
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const [incoming, setIncoming] = useState<{ backup: Backup; skipped: number }>();
  const [importError, setImportError] = useState<string>();

  async function deliver(file: File, isBackup: boolean) {
    const outcome = await shareOrDownload(file);
    if (outcome === 'needs-tap') {
      setPending({ file, isBackup });
      return;
    }
    setPending(undefined);
    if (outcome === 'cancelled') return;
    if (isBackup) await rememberBackup();
    toast({ text: outcome === 'shared' ? 'Готово' : `Файл сохранён: ${file.name}` });
  }

  async function exportJson() {
    setBusy(true);
    try {
      await deliver(await backupFile(), true);
    } catch (error) {
      toast({ text: `Не получилось: ${error instanceof Error ? error.message : String(error)}` });
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    setBusy(true);
    try {
      const csv = diaryCsv(await db.log.toArray());
      const file = new File([csv], `tracker-diary-${localDateString()}.csv`, { type: 'text/csv' });
      await deliver(file, false);
    } catch (error) {
      toast({ text: `Не получилось: ${error instanceof Error ? error.message : String(error)}` });
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(file: File | undefined) {
    setImportError(undefined);
    setIncoming(undefined);
    if (!file) return;
    const result = parseBackup(await file.text());
    if (result.ok) setIncoming(result);
    else setImportError(result.error);
  }

  async function confirmRestore() {
    if (!incoming) return;
    try {
      // kept in memory for «Отменить»: a wrong file must not cost the current data
      const before = await createBackup(db, __APP_VERSION__);
      await restoreBackup(db, incoming.backup);
      const savedAt = Date.parse(incoming.backup.exportedAt);
      if (Number.isFinite(savedAt)) await rememberBackup(savedAt);
      // A backup may hold an older food base (or none): bring the bundled one back
      ensureLocalBase(db).catch((error: unknown) => console.error('Local food base', error));
      setIncoming(undefined);
      toast({
        text: 'Данные восстановлены из копии',
        actionLabel: 'Вернуть как было',
        onAction: () => void restoreBackup(db, before),
        timeoutMs: RESTORE_UNDO_MS,
      });
      void navigate('/');
    } catch (error) {
      setImportError(
        `Не удалось восстановить, текущие данные не изменены (${error instanceof Error ? error.message : String(error)}).`,
      );
    }
  }

  const daysSinceBackup =
    lastBackupAt == null ? undefined : Math.floor((openedAt - lastBackupAt) / 86_400_000);
  const hasData = counts !== undefined && (counts.entries > 0 || counts.finTx > 0);

  return (
    <div>
      <BackButton to="/profile" label="Профиль" />
      <PageTitle>Данные и копии</PageTitle>

      <Card>
        <h2 className="mb-1 font-semibold">Резервная копия</h2>
        <p className="text-muted mb-3 text-sm">
          Все данные хранятся только на этом телефоне. Сохраните копию в «Файлы» (или iCloud Drive),
          чтобы не потерять их при удалении приложения. В копии есть и данные о деньгах: не
          отправляйте её посторонним.
        </p>
        <p className="mb-3 text-sm">
          Последняя копия:{' '}
          {lastBackupAt === undefined
            ? '…'
            : lastBackupAt === null
              ? 'ещё не было'
              : formatDateTime(lastBackupAt)}
        </p>
        {(lastBackupAt === null || (daysSinceBackup ?? 0) >= 7) && hasData && (
          <Warning>Рекомендуем сохранять копию хотя бы раз в неделю.</Warning>
        )}
        <PrimaryButton onClick={() => void exportJson()} disabled={busy}>
          Сохранить копию
        </PrimaryButton>
        {pending && (
          <div className="mt-3">
            <p className="text-muted mb-2 text-sm">Файл готов. Нажмите ещё раз, чтобы отправить:</p>
            <SecondaryButton onClick={() => void deliver(pending.file, pending.isBackup)}>
              Отправить {pending.file.name}
            </SecondaryButton>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">Восстановить из копии</h2>
        <p className="text-muted mb-3 text-sm">
          Текущие данные будут <b>заменены</b> данными из файла. Перед заменой покажу, что
          изменится.
        </p>
        <label
          className={cn(
            buttonVariants({ variant: 'secondary', size: 'lg', block: true }),
            'cursor-pointer',
          )}
        >
          <FileUp aria-hidden="true" />
          Выбрать файл копии…
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              void pickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {importError && (
          <p role="alert" className="text-danger mt-2 text-sm">
            {importError}
          </p>
        )}
        {incoming && (
          <RestorePreview
            backup={incoming.backup}
            skipped={incoming.skipped}
            title={`Копия от ${formatDateTime(Date.parse(incoming.backup.exportedAt))}`}
            onConfirm={() => void confirmRestore()}
            onCancel={() => setIncoming(undefined)}
          />
        )}
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">Таблица дневника (CSV)</h2>
        <p className="text-muted mb-3 text-sm">
          Все записи с КБЖУ — открывается в Numbers и Excel. Восстановить из неё нельзя, для этого
          нужна копия выше.
        </p>
        <SecondaryButton onClick={() => void exportCsv()} disabled={busy}>
          Экспорт в CSV
        </SecondaryButton>
      </Card>
      <p className="mt-6 text-center">
        <Link to="/profile/diagnostics" className="text-muted text-xs underline">
          Диагностика (для поиска неполадок)
        </Link>
      </p>
    </div>
  );
}

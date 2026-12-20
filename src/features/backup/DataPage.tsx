import { useLiveQuery } from 'dexie-react-hooks';
import { FileUp } from 'lucide-react';
import { buttonVariants } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { BackButton } from '../../ui/BackButton';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  LAST_BACKUP_KEY,
  backupFileName,
  backupSummary,
  createBackup,
  diaryCsv,
  parseBackup,
  restoreBackup,
  type Backup,
} from '../../lib/backup/backup';
import { localDateString } from '../../lib/date';
import { db } from '../../lib/db/db';
import { ensureLocalBase } from '../../lib/foods/localBase';
import { Card, PrimaryButton, SecondaryButton, Warning } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useToast } from '../../ui/Toast';

type Outcome = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap';

/** iPhone: share sheet → «Сохранить в Файлы». Elsewhere: a normal download. */
async function shareOrDownload(file: File): Promise<Outcome> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Safari forgets the tap if preparing the file took too long: ask for one more tap
      if (error instanceof DOMException && error.name === 'NotAllowedError') return 'needs-tap';
      throw error;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DataPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const lastBackupAt = useLiveQuery(async () => {
    const v = (await db.settings.get(LAST_BACKUP_KEY))?.value;
    return typeof v === 'number' ? v : null;
  }, []);
  const counts = useLiveQuery(
    async () => ({ log: await db.log.count(), weights: await db.weights.count() }),
    [],
  );
  const [pending, setPending] = useState<{ file: File; isBackup: boolean }>();
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const [incoming, setIncoming] = useState<Backup>();
  const [importError, setImportError] = useState<string>();

  async function deliver(file: File, isBackup: boolean) {
    const outcome = await shareOrDownload(file);
    if (outcome === 'needs-tap') {
      setPending({ file, isBackup });
      return;
    }
    setPending(undefined);
    if (outcome === 'cancelled') return;
    if (isBackup) await db.settings.put({ key: LAST_BACKUP_KEY, value: Date.now() });
    toast({ text: outcome === 'shared' ? 'Готово' : `Файл сохранён: ${file.name}` });
  }

  async function exportJson() {
    setBusy(true);
    try {
      const backup = await createBackup(db, __APP_VERSION__);
      const file = new File([JSON.stringify(backup)], backupFileName(), {
        type: 'application/json',
      });
      await deliver(file, true);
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
    if (result.ok) setIncoming(result.backup);
    else setImportError(result.error);
  }

  async function confirmRestore() {
    if (!incoming) return;
    try {
      await restoreBackup(db, incoming);
      // A backup may hold an older food base (or none): bring the bundled one back
      ensureLocalBase(db).catch((error: unknown) => console.error('Local food base', error));
      setIncoming(undefined);
      toast({ text: 'Данные восстановлены из копии' });
      void navigate('/');
    } catch (error) {
      setImportError(
        `Не удалось восстановить, текущие данные не изменены (${error instanceof Error ? error.message : String(error)}).`,
      );
    }
  }

  const daysSinceBackup =
    lastBackupAt == null ? undefined : Math.floor((openedAt - lastBackupAt) / 86_400_000);
  const summary = incoming ? backupSummary(incoming) : undefined;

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
        {(lastBackupAt === null || (daysSinceBackup ?? 0) >= 7) && (counts?.log ?? 0) > 0 && (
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
          Текущие данные будут <b>заменены</b> данными из файла.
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
        {incoming && summary && (
          <div className="border-border mt-3 border-t pt-3">
            <p className="mb-1 text-sm">
              В копии от {formatDateTime(Date.parse(incoming.exportedAt))}: записей в дневнике —{' '}
              {summary.entries} (дней: {summary.days}), записей веса — {summary.weights}, своих
              продуктов — {summary.customFoods}, наборов — {summary.sets}, воды — {summary.water},
              дней активности — {summary.activity}, денежных операций — {summary.finTx}
              {summary.hasProfile ? ', профиль' : ''}.
            </p>
            <p className="text-danger mb-3 text-sm">
              Сейчас на телефоне записей в дневнике: {counts?.log ?? 0}, веса:{' '}
              {counts?.weights ?? 0}. Они будут заменены.
            </p>
            <div className="flex gap-2">
              <PrimaryButton onClick={() => void confirmRestore()}>Заменить данные</PrimaryButton>
              <SecondaryButton onClick={() => setIncoming(undefined)}>Отмена</SecondaryButton>
            </div>
          </div>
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

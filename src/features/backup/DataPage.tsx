import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArchiveRestore,
  DatabaseBackup,
  Download,
  FileUp,
  Stethoscope,
  Table2,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  LAST_BACKUP_KEY,
  createBackup,
  diaryCsv,
  parseBackup,
  phoneCounts,
  restoreBackup,
  type Backup,
} from '../../lib/backup/backup';
import { formatLongDate, localDateString } from '../../lib/date';
import { db } from '../../lib/db/db';
import { ensureLocalBase } from '../../lib/foods/localBase';
import { Button, WideButton } from '../../ui/button';
import { Warning } from '../../ui/controls';
import { FileButton } from '../../ui/FileButton';
import { Fold, TrayText } from '../../ui/Fold';
import { LowLine } from '../../ui/Line';
import { Panel, PanelStrip } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';
import { useToast } from '../../ui/Toast';
import { RestorePreview } from './RestorePreview';
import { backupFile, rememberBackup, shareOrDownload } from './saveCopy';

/** «3 декабря в 19:13», the year only if it is not this one */
function formatDateTime(ms: number): string {
  const at = new Date(ms);
  const time = at.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const day = formatLongDate(localDateString(at), localDateString());
  return `${day.replace(' ', '\u00a0')} в\u00a0${time}`;
}

/** The date in the file is only a text there: it may be damaged while the rest is fine. */
function copyTitle(backup: Backup): string {
  const at = Date.parse(backup.exportedAt);
  return Number.isFinite(at) ? `Копия от ${formatDateTime(at)}` : 'Копия без даты';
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
    toast({ text: outcome === 'shared' ? 'Готово' : `Файл сохранён: ${file.name}`, done: true });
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
        done: true,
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

  /** Safari forgot the press while the file was being made: one more press sends it. */
  const again = (isBackup: boolean) =>
    pending?.isBackup === isBackup && (
      <div className="mt-3">
        <p className="text-muted mb-2 text-sm">Файл готов. Нажмите ещё раз, чтобы отправить:</p>
        <Button
          block
          variant="outline"
          className="py-1.5 leading-tight whitespace-normal"
          onClick={() => void deliver(pending.file, pending.isBackup)}
        >
          <span className="min-w-0 wrap-anywhere">Отправить {pending.file.name}</span>
        </Button>
      </div>
    );

  return (
    <section>
      <InnerTitle from="Профиль" to="/profile" title="Данные и копии" />
      <div className="space-y-2.5">
        {(lastBackupAt === null || (daysSinceBackup ?? 0) >= 7) && hasData && (
          <Warning className="mb-2.5">Рекомендуем сохранять копию хотя бы раз в неделю.</Warning>
        )}
        <Panel>
          <PanelStrip icon={DatabaseBackup} tint="ok" title="Резервная копия" />
          <div className="p-3.5">
            <p className="text-body mb-1.5 font-medium text-pretty">
              Последняя копия:{' '}
              {lastBackupAt === undefined
                ? '…'
                : lastBackupAt === null
                  ? 'ещё не было'
                  : formatDateTime(lastBackupAt)}
            </p>
            <p className="text-muted mb-3 text-sm text-pretty">
              Все данные хранятся только на этом телефоне. Сохраните копию в «Файлы» (или iCloud
              Drive), чтобы не потерять их при удалении приложения. В копии есть и данные о деньгах:
              не отправляйте её посторонним.
            </p>
            <WideButton icon={Download} onClick={() => void exportJson()} disabled={busy}>
              Сохранить копию
            </WideButton>
            {again(true)}
          </div>
        </Panel>

        <Panel>
          <PanelStrip icon={ArchiveRestore} title="Восстановить из копии" />
          <div className="p-3.5">
            <p className="text-muted mb-3 text-sm text-pretty">
              Текущие данные будут <b className="text-text font-semibold">заменены</b> данными из
              файла. Перед заменой покажу, что изменится.
            </p>
            <FileButton
              icon={FileUp}
              accept=".json,application/json"
              onPick={(file) => void pickFile(file)}
            >
              Выбрать файл копии…
            </FileButton>
            {importError && (
              <p role="alert" className="text-danger mt-2.5 text-sm text-pretty wrap-anywhere">
                {importError}
              </p>
            )}
          </div>
          {incoming && (
            <RestorePreview
              backup={incoming.backup}
              skipped={incoming.skipped}
              title={copyTitle(incoming.backup)}
              onConfirm={() => void confirmRestore()}
              onCancel={() => setIncoming(undefined)}
            />
          )}
        </Panel>

        <Panel lines tight label="Ещё">
          <Fold icon={Table2} title="Таблица дневника (CSV)" hint="не копия">
            <TrayText>
              Все записи с КБЖУ, открывается в Numbers и Excel. Восстановить из неё нельзя, для
              этого нужна копия выше.
            </TrayText>
            <Pill onClick={() => void exportCsv()} disabled={busy}>
              Экспорт в CSV
            </Pill>
            {again(false)}
          </Fold>
          <LowLine
            to="/profile/diagnostics"
            icon={Stethoscope}
            title="Диагностика"
            hint="поиск неполадок"
          />
        </Panel>
      </div>
    </section>
  );
}

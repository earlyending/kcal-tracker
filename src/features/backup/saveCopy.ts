import { LAST_BACKUP_KEY, backupFileName, createBackup } from '../../lib/backup/backup';
import { db } from '../../lib/db/db';

export type Outcome = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap';

/** iPhone: share sheet → «Сохранить в Файлы». Elsewhere: a normal download. */
export async function shareOrDownload(file: File): Promise<Outcome> {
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

/** The whole database as a file, ready to be shared. */
export async function backupFile(): Promise<File> {
  const backup = await createBackup(db, __APP_VERSION__);
  return new File([JSON.stringify(backup)], backupFileName(), { type: 'application/json' });
}

export async function rememberBackup(at = Date.now()): Promise<void> {
  await db.settings.put({ key: LAST_BACKUP_KEY, value: at });
}

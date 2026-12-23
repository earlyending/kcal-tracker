import { useState } from 'react';
import { useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import { applyImport, planImport, type ImportPlan } from '../../lib/db/financeRepo';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { parsePackage, type FinancePackage } from '../../lib/finance/pkg';
import { scrollPageToTop } from '../../ui/scroll';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';

/**
 * A package from Claude: read → show what will change → save. The report takes the place of the open tab,
 * wherever the file button was pressed.
 */
export function useImporter() {
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, once] = useOnce();
  const [error, setError] = useState<string>();
  const [manual, setManual] = useState(false);
  const [text, setText] = useState('');
  const [incoming, setIncoming] = useState<{ pkg: FinancePackage; plan: ImportPlan }>();
  const [removeTwins, setRemoveTwins] = useState(true);

  async function read(source: string) {
    setError(undefined);
    setIncoming(undefined);
    scrollPageToTop(false);
    // read from the database, not from the props: the screen may be older than the saved accounts
    const parsed = parsePackage(source, {
      known: (await db.finAccounts.toArray()).filter((a) => a.id !== MANUAL_ACCOUNT),
    });
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setRemoveTwins(true);
    setIncoming({ pkg: parsed.pkg, plan: await planImport(db, parsed.pkg) });
    setManual(false);
    setText('');
  }

  async function paste() {
    let source: string;
    try {
      source = await navigator.clipboard.readText();
    } catch {
      setError('Телефон не дал прочитать буфер обмена. Вставьте текст вручную ниже.');
      setManual(true);
      scrollPageToTop(false);
      return;
    }
    await read(source);
  }

  async function save() {
    if (!incoming) return;
    try {
      const record = await applyImport(db, incoming.pkg, Date.now(), { removeTwins });
      setIncoming(undefined);
      toast({
        text: `Сохранено: новых операций ${record.added}`,
        done: true,
        // the copy on the phone is older than what has just come
        actionLabel: 'Сохранить копию',
        onAction: () => void navigate('/profile/data'),
      });
    } catch (e) {
      setError(
        `Не удалось сохранить, данные не изменены (${e instanceof Error ? e.message : String(e)}).`,
      );
    }
  }

  return {
    busy,
    error,
    manual,
    openManual: () => setManual(true),
    text,
    setText,
    plan: incoming?.plan,
    removeTwins,
    setRemoveTwins,
    /** The report stands on the screen */
    open: error !== undefined || manual || incoming !== undefined,
    readFile: (file: File) => void once(async () => read(await file.text())),
    paste: () => void once(paste),
    check: () => void once(() => read(text)),
    save: () => void once(save),
    close: () => {
      setError(undefined);
      setManual(false);
      setText('');
      setIncoming(undefined);
    },
  };
}

export type Importer = ReturnType<typeof useImporter>;

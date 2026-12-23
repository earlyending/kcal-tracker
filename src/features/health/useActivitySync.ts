import { useState } from 'react';
import { saveActivityDays } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import { getProfile, updateProfile } from '../../lib/db/profileRepo';
import { enabledWatch } from '../../lib/health/activity';
import { parseActivityText, shortcutRunUrl } from '../../lib/health/activityText';
import { useToast } from '../../ui/Toast';

export type SyncState =
  | { kind: 'idle' }
  /** the shortcut was started: the next step is «Вставить» */
  | { kind: 'launched' }
  | { kind: 'error'; message: string }
  | { kind: 'saved'; days: number };

/**
 * Apple Health → Tracker via the «Tracker Activity» shortcut (NUTRITION_MATH §13):
 * run it, come back, paste. The first successful paste switches the watch setting on.
 */
export function useActivitySync() {
  const toast = useToast();
  const [state, setState] = useState<SyncState>({ kind: 'idle' });
  const [manual, setManual] = useState(false);

  function launch() {
    setState({ kind: 'launched' });
    window.location.href = shortcutRunUrl();
  }

  async function importText(text: string): Promise<boolean> {
    const parsed = parseActivityText(text);
    if (parsed.kind === 'error') {
      setState({ kind: 'error', message: parsed.message });
      return false;
    }
    await saveActivityDays(db, parsed.days);
    const profile = await getProfile(db);
    if (profile && !profile.watch?.enabled) {
      await updateProfile(db, { watch: enabledWatch(profile.watch) });
    }
    setState({ kind: 'saved', days: parsed.days.length });
    setManual(false);
    toast({ text: `Активность обновлена: дней — ${parsed.days.length}`, done: true });
    return true;
  }

  async function paste() {
    try {
      await importText(await navigator.clipboard.readText());
    } catch {
      setState({
        kind: 'error',
        message: 'Телефон не дал прочитать буфер обмена. Вставьте текст вручную ниже.',
      });
      setManual(true);
    }
  }

  return { state, manual, launch, paste, importText };
}

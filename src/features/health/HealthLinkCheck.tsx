import { useState } from 'react';
import { formatShortDate } from '../../lib/date';
import { formatNum } from '../../lib/format';
import {
  SHORTCUT_NAME,
  parseActivityText,
  shortcutRunUrl,
  type ActivityParseResult,
} from '../../lib/health/activityText';
import { Button } from '../../ui/button';
import { ShortcutGuide } from './ShortcutGuide';

/**
 * Part 1 of the Apple Health plan: proves on the real iPhone that the Home Screen app can run the
 * shortcut and read what it copied. Nothing is saved yet.
 */
export function HealthLinkCheck() {
  const [raw, setRaw] = useState<string>();
  const [result, setResult] = useState<ActivityParseResult>();
  const [manual, setManual] = useState(false);
  const [pasteError, setPasteError] = useState<string>();

  function check(text: string) {
    setRaw(text);
    setResult(parseActivityText(text));
  }

  async function paste() {
    setPasteError(undefined);
    try {
      check(await navigator.clipboard.readText());
    } catch {
      setPasteError('Телефон не дал прочитать буфер обмена. Вставьте текст вручную ниже.');
      setManual(true);
    }
  }

  return (
    <section className="surface-card mb-4 rounded-xl p-4" data-testid="health-check">
      <h2 className="mb-1 font-semibold">Apple Watch → Tracker (проверка связи)</h2>
      <p className="text-muted mb-3 text-sm">
        Проверяем, что приложение с экрана «Домой» может запустить команду «{SHORTCUT_NAME}» и
        прочитать активную энергию из «Здоровья». Пока ничего не сохраняется.
      </p>

      <details className="mb-3">
        <summary className="text-accent min-h-11 cursor-pointer py-2.5 text-sm font-medium">
          Как собрать команду
        </summary>
        <ShortcutGuide />
      </details>

      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => (window.location.href = shortcutRunUrl())}>1. Запустить</Button>
        <Button variant="outline" onClick={() => void paste()}>
          2. Вставить
        </Button>
      </div>
      <p className="text-muted mt-2 text-xs">
        После запуска команда откроется в «Командах». Вернитесь в Tracker (стрелка «◀ Tracker» в
        левом верхнем углу или свайп) и нажмите «Вставить».
      </p>

      {pasteError && <p className="text-danger mt-3 text-sm">{pasteError}</p>}
      {manual && (
        <textarea
          aria-label="Текст из команды"
          rows={4}
          placeholder="2026-12-18;640"
          onChange={(e) => check(e.target.value)}
          className="bg-surface-2 border-border mt-3 w-full rounded-lg border p-3.5"
        />
      )}

      {result?.kind === 'error' && (
        <p className="text-danger mt-3 text-sm" role="alert">
          {result.message}
        </p>
      )}
      {result?.kind === 'ok' && (
        <div className="mt-3" role="status">
          <p className="text-ok text-sm font-medium">
            ✓ Связь работает: дней — {result.days.length}
          </p>
          <ul className="mt-2 grid gap-1 text-sm tabular-nums">
            {result.days.map((d) => (
              <li key={d.date} className="flex justify-between">
                <span className="text-muted">{formatShortDate(d.date)}</span>
                <span>{formatNum(d.activeKcal, 0)} ккал</span>
              </li>
            ))}
          </ul>
          {result.skipped > 0 && (
            <p className="text-muted mt-2 text-xs">Пропущено строк: {result.skipped}</p>
          )}
        </div>
      )}
      {raw !== undefined && (
        <details className="mt-3">
          <summary className="text-muted cursor-pointer text-xs">Что пришло из команды</summary>
          <pre className="bg-bg mt-2 max-h-40 overflow-auto rounded-lg p-2 text-xs whitespace-pre-wrap">
            {raw.slice(0, 1000) || '(пусто)'}
          </pre>
        </details>
      )}
    </section>
  );
}

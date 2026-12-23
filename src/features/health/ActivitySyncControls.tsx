import { ClipboardPaste, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { SHORTCUT_NAME } from '../../lib/health/activityText';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { useActivitySync } from './useActivitySync';

/** «Обновить» → (shortcut runs) → «Вставить», in a panel. Manual paste field as a fallback. */
export function ActivitySyncControls() {
  const { state, manual, launch, paste, importText } = useActivitySync();
  const [text, setText] = useState('');
  const waiting = state.kind === 'launched';
  return (
    <div className="p-3.5">
      {waiting ? (
        <p className="mb-3 text-sm text-pretty" role="status">
          Команда запущена. Вернитесь в Tracker («◀{'\u00a0'}Tracker» вверху слева) и нажмите
          «Вставить».
        </p>
      ) : (
        <p className="text-muted mb-3 text-sm text-pretty">
          «Обновить» запускает команду «{SHORTCUT_NAME}», она копирует активность за 7 дней.
          Вернитесь в Tracker и нажмите «Вставить». Повторная отправка не создаёт дублей.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        {/* the next step is filled and has the blue icon */}
        <Button variant={waiting ? 'outline' : 'default'} onClick={launch}>
          <RefreshCw className={cn(!waiting && 'text-accent')} aria-hidden="true" />
          Обновить
        </Button>
        <Button variant={waiting ? 'default' : 'outline'} onClick={() => void paste()}>
          <ClipboardPaste className={cn(waiting && 'text-accent')} aria-hidden="true" />
          Вставить
        </Button>
      </div>
      {state.kind === 'error' && (
        <p className="text-danger mt-2.5 text-sm text-pretty" role="alert">
          {state.message}
        </p>
      )}
      {manual && (
        <div className="mt-2.5 grid gap-2">
          <textarea
            aria-label="Текст из команды"
            rows={3}
            placeholder="2026-12-18;640"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="bg-bg border-edge focus:border-ring placeholder:text-axis w-full rounded-xl border p-3.5 outline-none"
          />
          <Button
            block
            disabled={!text.trim()}
            onClick={() => void importText(text).then((ok) => ok && setText(''))}
          >
            Сохранить
          </Button>
        </div>
      )}
    </div>
  );
}

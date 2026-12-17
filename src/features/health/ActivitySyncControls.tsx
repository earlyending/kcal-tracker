import { ClipboardPaste, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { useActivitySync } from './useActivitySync';

/** «Обновить из Здоровья» → (shortcut runs) → «Вставить». Manual paste field as a fallback. */
export function ActivitySyncControls({ compact }: { compact?: boolean }) {
  const { state, manual, launch, paste, importText } = useActivitySync();
  const [text, setText] = useState('');
  const waiting = state.kind === 'launched';
  return (
    <div className={compact ? 'mt-3' : ''}>
      <div className="grid grid-cols-2 gap-2">
        <Button variant={waiting ? 'outline' : 'default'} onClick={launch}>
          <RefreshCw className="size-4" aria-hidden="true" />
          Обновить
        </Button>
        <Button variant={waiting ? 'default' : 'outline'} onClick={() => void paste()}>
          <ClipboardPaste className="size-4" aria-hidden="true" />
          Вставить
        </Button>
      </div>
      {waiting && (
        <p className="text-muted mt-2 text-xs" role="status">
          Команда запущена. Вернитесь в Tracker («◀ Tracker» вверху слева) и нажмите «Вставить».
        </p>
      )}
      {state.kind === 'error' && (
        <p className="text-danger mt-2 text-sm" role="alert">
          {state.message}
        </p>
      )}
      {manual && (
        <div className="mt-2">
          <textarea
            aria-label="Текст из команды"
            rows={3}
            placeholder="2026-12-18;640"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="bg-surface-2 border-border w-full rounded-lg border p-3.5"
          />
          <Button
            variant="secondary"
            className="mt-2"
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

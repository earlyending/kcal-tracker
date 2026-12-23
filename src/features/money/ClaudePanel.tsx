import { Copy, UsersRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { HiddenName } from '../../lib/finance/reviewSummary';
import { Button } from '../../ui/button';
import { Fold } from '../../ui/Fold';
import { Panel, PanelStrip } from '../../ui/Panel';
import { revealInPage } from '../../ui/scroll';
import { TrayList } from './parts';

const SUMMARY = 'СВОДКА ДЛЯ РАЗБОРА ТРАТ, версия';

/** «Спросить Claude»: the whole text is shown before it is copied. Who is behind a number stays on the phone. */
export function ClaudePanel({
  text,
  names,
  onClose,
}: {
  text: string;
  names: HiddenName[];
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLPreElement>(null);
  const start = useRef<HTMLElement>(null);
  const [done, setDone] = useState<'copied' | 'selected'>();
  const at = text.indexOf(SUMMARY);

  useEffect(() => {
    // the sums first, the task is above them
    if (sheet.current && start.current) {
      sheet.current.scrollTop = start.current.offsetTop - 12;
    }
    if (box.current) revealInPage(box.current, box.current);
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone('copied');
    } catch {
      if (sheet.current) window.getSelection()?.selectAllChildren(sheet.current);
      setDone('selected');
    }
  }

  return (
    <div ref={box}>
      <Panel>
        <PanelStrip icon={Copy} title="Что будет скопировано" />
        <div className="grid gap-2.5 p-3.5">
          <p className="text-muted text-sm text-pretty">
            Сначала задание, ниже суммы. Магазины и люди заменены номерами, счетов и остатков здесь
            нет.
          </p>
          <pre
            ref={sheet}
            tabIndex={0}
            aria-label="Текст для Claude"
            className="bg-bg border-border text-muted text-note relative h-[250px] overflow-auto rounded-lg border p-3 font-sans leading-normal wrap-anywhere whitespace-pre-wrap"
          >
            {text.slice(0, Math.max(0, at))}
            <b ref={start} className="text-text font-semibold">
              {at >= 0 ? text.slice(at, at + SUMMARY.length) : ''}
            </b>
            {text.slice(at >= 0 ? at + SUMMARY.length : 0)}
          </pre>
          <Button block onClick={() => void copy()}>
            <Copy aria-hidden="true" />
            <span aria-live="polite">
              {done === 'copied'
                ? 'Скопировано, вставьте в чат'
                : done === 'selected'
                  ? 'Текст выделен, скопируйте его'
                  : 'Скопировать'}
            </span>
          </Button>
          <Button block variant="outline" onClick={onClose}>
            Закрыть
          </Button>
        </div>
        {names.length > 0 && (
          <Fold icon={UsersRound} title="Кто есть кто" hint="не копируется">
            <TrayList>
              {names.map((n) => (
                <li key={n.as} className="flex justify-between gap-4 px-3.5 py-2.5 text-sm">
                  <span className="text-muted">{n.as}</span>
                  <span className="text-right font-medium wrap-anywhere">{n.name}</span>
                </li>
              ))}
            </TrayList>
          </Fold>
        )}
      </Panel>
    </div>
  );
}

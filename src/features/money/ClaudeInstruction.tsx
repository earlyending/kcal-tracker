import { Copy } from 'lucide-react';
import { useState } from 'react';
import { db } from '../../lib/db/db';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { MY_RULES_KEY, claudeInstruction, cleanMyRules } from '../../lib/finance/claudePrompt';
import type { FinAccount } from '../../lib/finance/types';
import { Button } from '../../ui/button';
import { useToast } from '../../ui/Toast';
import { useMoneySetting } from './useMoney';

/**
 * The text for the Claude chat. The owner's own rules (who is who) are typed here, kept only on
 * the phone and added to the text together with the accounts.
 */
export function ClaudeInstruction({
  accounts,
  start,
}: {
  accounts: FinAccount[];
  start: string | null;
}) {
  const toast = useToast();
  const [saved] = useMoneySetting(MY_RULES_KEY, cleanMyRules);
  /** What is typed; undefined: nothing was changed since the last save */
  const [draft, setDraft] = useState<string>();
  const changed = draft !== undefined && cleanMyRules(draft) !== saved;
  const instruction = claudeInstruction(
    accounts.filter((a) => a.id !== MANUAL_ACCOUNT),
    draft ?? saved,
    start,
  );

  async function store(value: string): Promise<boolean> {
    try {
      await db.settings.put({ key: MY_RULES_KEY, value });
      return true;
    } catch {
      toast({ text: 'Не удалось сохранить правила. Скопируйте их и попробуйте ещё раз.' });
      return false;
    }
  }

  async function save(text: string) {
    const [before, next] = [saved, cleanMyRules(draft)];
    if (!(await store(next))) return;
    setDraft(next);
    toast({
      text,
      actionLabel: 'Отменить',
      onAction: () => void store(before).then((ok) => ok && setDraft(undefined)),
    });
  }

  async function copy() {
    try {
      // first of all: iOS allows it only right after the tap
      await navigator.clipboard.writeText(instruction);
    } catch {
      toast({ text: 'Не получилось скопировать: выделите текст инструкции ниже вручную.' });
      return;
    }
    if (changed) await save('Правила сохранены, инструкция скопирована');
    else toast({ text: 'Инструкция скопирована. Вставьте её в чат с Claude.' });
  }

  return (
    <details className="border-border mt-4 border-t pt-3">
      <summary className="text-accent min-h-11 cursor-pointer py-2.5 text-sm font-medium">
        Инструкция для Claude
      </summary>
      <p className="text-muted mb-4 text-sm">
        Вставьте её в чат с Claude, приложите выписки и напишите «файл для трекера». Claude задаст
        вопросы о непонятном и пришлёт файл. Ваши счета и правила добавляются в конец сами.
      </p>

      <label htmlFor="my-rules" className="block font-medium">
        Мои правила
      </label>
      <p id="my-rules-hint" className="text-muted mt-1 mb-2 text-sm">
        Кто есть кто и что считать тратой, по одному правилу в строке. Хранятся только на этом
        телефоне и в вашей резервной копии. Пароли, PIN и секретные слова сюда не пишите.
      </p>
      <textarea
        id="my-rules"
        aria-describedby="my-rules-hint"
        rows={Math.min(16, Math.max(5, (draft ?? saved).split('\n').length + 1))}
        placeholder="Телефон …1234 — брат, переводы ему — «Переводы людям»"
        value={draft ?? saved}
        onChange={(e) => setDraft(e.target.value)}
        className="bg-bg border-input w-full rounded-2xl border p-3.5"
      />
      {changed && (
        <Button
          variant="secondary"
          block
          className="mt-2"
          onClick={() => void save('Правила сохранены')}
        >
          Сохранить правила
        </Button>
      )}

      <Button block className="mt-4" onClick={() => void copy()}>
        <Copy aria-hidden="true" />
        Скопировать инструкцию
      </Button>
      <p className="text-muted mt-2 mb-3 text-xs">
        В тексте есть ваши счета и правила: вставляйте его только в свой чат, не в открытую для всех
        страницу.
      </p>
      <pre className="bg-bg border-border text-muted max-h-64 overflow-auto rounded-2xl border p-3 text-xs whitespace-pre-wrap">
        {instruction}
      </pre>
    </details>
  );
}

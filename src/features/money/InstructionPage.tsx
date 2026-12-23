import { Copy } from 'lucide-react';
import { useState } from 'react';
import { db } from '../../lib/db/db';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { MY_RULES_KEY, claudeInstruction, cleanMyRules } from '../../lib/finance/claudePrompt';
import { BackButton } from '../../ui/BackButton';
import { Button, WideButton } from '../../ui/button';
import { Panel, PanelStrip } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { useToast } from '../../ui/Toast';
import { Stack } from './parts';
import { useMoneyData, useMoneySetting, type MoneyData } from './useMoney';

/** /money/instruction — the text for the Claude chat that turns statements into a file */
export function InstructionPage() {
  const data = useMoneyData();
  if (!data) return null;
  return (
    <section>
      <BackButton to="/money" label="Деньги" />
      <Instruction data={data} />
    </section>
  );
}

/**
 * The owner's own rules (who is who) are typed here, kept only on the phone and added to the text
 * together with the accounts.
 */
function Instruction({ data }: { data: MoneyData }) {
  const toast = useToast();
  const [saved] = useMoneySetting(MY_RULES_KEY, cleanMyRules);
  /** What is typed; undefined: nothing was changed since the last save */
  const [draft, setDraft] = useState<string>();
  const changed = draft !== undefined && cleanMyRules(draft) !== saved;
  const instruction = claudeInstruction(
    data.allAccounts.filter((a) => a.id !== MANUAL_ACCOUNT),
    draft ?? saved,
    data.start.from,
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
      done: true,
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
    else toast({ text: 'Инструкция скопирована. Вставьте её в чат с Claude.', done: true });
  }

  return (
    <Stack>
      <ScreenTitle title="Инструкция для Claude" />
      <p className="text-muted text-body text-pretty">
        Вставьте её в чат с Claude, приложите выписки и напишите «файл для трекера». Claude задаст
        вопросы о непонятном и пришлёт файл. Ваши счета и правила добавляются в конец сами.
      </p>
      <WideButton icon={Copy} onClick={() => void copy()}>
        Скопировать инструкцию
      </WideButton>
      <Panel>
        <div className="grid gap-2 p-3.5">
          <label htmlFor="my-rules" className="text-body font-semibold">
            Мои правила
          </label>
          <p id="my-rules-hint" className="text-muted text-sm text-pretty">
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
            className="bg-bg border-edge focus:border-ring placeholder:text-axis w-full rounded-xl border p-3.5 outline-none"
          />
          {changed && (
            <Button block onClick={() => void save('Правила сохранены')}>
              Сохранить правила
            </Button>
          )}
        </div>
      </Panel>
      <Panel>
        <PanelStrip icon={Copy} title="Что будет скопировано" />
        <div className="p-3.5">
          <p className="text-muted mb-2.5 text-sm text-pretty">
            В тексте есть ваши счета и правила: вставляйте его только в свой чат, не в открытую для
            всех страницу.
          </p>
          <pre
            tabIndex={0}
            className="bg-bg border-border text-muted text-note max-h-64 overflow-auto rounded-lg border p-3 font-sans leading-normal wrap-anywhere whitespace-pre-wrap"
          >
            {instruction}
          </pre>
        </div>
      </Panel>
    </Stack>
  );
}

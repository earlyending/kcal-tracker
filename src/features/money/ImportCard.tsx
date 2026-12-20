import { ClipboardPaste, Copy, FileUp, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { formatShortDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { applyImport, planImport, undoLastImport, type ImportPlan } from '../../lib/db/financeRepo';
import { CLAUDE_INSTRUCTION } from '../../lib/finance/claudePrompt';
import { parsePackage, type FinancePackage } from '../../lib/finance/pkg';
import type { FinImport } from '../../lib/finance/types';
import { Button } from '../../ui/button';
import { buttonVariants } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { Card, Warning } from '../../ui/controls';
import { ConfirmDialog } from '../../ui/dialog';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PlanView({ plan }: { plan: ImportPlan }) {
  return (
    <div className="border-border mt-3 border-t pt-3">
      <h3 className="mb-2 font-semibold">Что изменится</h3>
      <ul className="space-y-2 text-sm">
        {plan.accounts.map((a) => (
          <li key={a.account}>
            <span className="font-medium">{a.name}</span>
            {a.isNew && <span className="text-muted"> · новый счёт</span>}
            <br />
            <span className="text-muted">
              {a.period
                ? `${formatShortDate(a.period.from)} – ${formatShortDate(a.period.to)}: новых ${a.added}, без изменений ${a.kept}${a.removed > 0 ? `, уберётся ${a.removed}` : ''}`
                : 'только остатки'}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm">
        Всего: новых операций — <b>{plan.added}</b>, без изменений — {plan.kept}
        {plan.removed > 0 && (
          <>
            , уберётся — <b>{plan.removed}</b> (их нет в новом пакете за этот период)
          </>
        )}
        . Остатков — {plan.balances}, курсов — {plan.rates}.
      </p>
      {plan.warnings.length > 0 && (
        <div className="mt-3">
          <Warning>
            <ul className="space-y-1">
              {plan.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Warning>
        </div>
      )}
    </div>
  );
}

/** «Обновить данные»: a package from Claude → preview → save. Undo for the newest import. */
export function ImportCard({ lastImport }: { lastImport?: FinImport }) {
  const toast = useToast();
  const [busy, once] = useOnce();
  const [error, setError] = useState<string>();
  const [manual, setManual] = useState(false);
  const [text, setText] = useState('');
  const [incoming, setIncoming] = useState<{ pkg: FinancePackage; plan: ImportPlan }>();
  const [confirmUndo, setConfirmUndo] = useState(false);

  async function read(source: string) {
    setError(undefined);
    setIncoming(undefined);
    const parsed = parsePackage(source);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setIncoming({ pkg: parsed.pkg, plan: await planImport(db, parsed.pkg) });
    setManual(false);
    setText('');
  }

  async function paste() {
    try {
      await read(await navigator.clipboard.readText());
    } catch {
      setError('Телефон не дал прочитать буфер обмена. Вставьте текст вручную ниже.');
      setManual(true);
    }
  }

  async function save() {
    if (!incoming) return;
    try {
      const record = await applyImport(db, incoming.pkg);
      setIncoming(undefined);
      toast({ text: `Сохранено: новых операций — ${record.added}` });
    } catch (e) {
      setError(
        `Не удалось сохранить, данные не изменены (${e instanceof Error ? e.message : String(e)}).`,
      );
    }
  }

  async function copyInstruction() {
    try {
      await navigator.clipboard.writeText(CLAUDE_INSTRUCTION);
      toast({ text: 'Инструкция скопирована. Вставьте её в чат с Claude.' });
    } catch {
      toast({ text: 'Не получилось скопировать: выделите текст инструкции ниже вручную.' });
    }
  }

  return (
    <Card>
      <h2 className="mb-1 font-semibold">Обновить данные</h2>
      <p className="text-muted mb-3 text-sm">
        Попросите Claude в чате со сводкой: «файл для трекера». Сохраните файл в «Файлы» или
        скопируйте текст, затем нажмите кнопку ниже.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <label
          className={cn(buttonVariants({ variant: 'default' }), 'cursor-pointer')}
          aria-disabled={busy || undefined}
        >
          <FileUp aria-hidden="true" />
          Файл…
          <input
            type="file"
            accept=".json,.txt,application/json,text/plain"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void once(async () => read(await file.text()));
            }}
          />
        </label>
        <Button variant="outline" disabled={busy} onClick={() => void once(paste)}>
          <ClipboardPaste aria-hidden="true" />
          Вставить
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-danger mt-3 text-sm">
          {error}
        </p>
      )}

      {manual && (
        <div className="mt-3">
          <textarea
            aria-label="Текст пакета"
            rows={4}
            placeholder='{"app": "tracker-finance", …}'
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="bg-bg border-input w-full rounded-2xl border p-3.5 font-mono text-sm"
          />
          <Button
            variant="secondary"
            className="mt-2"
            disabled={!text.trim() || busy}
            onClick={() => void once(() => read(text))}
          >
            Проверить
          </Button>
        </div>
      )}

      {incoming && (
        <>
          <PlanView plan={incoming.plan} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="lg" disabled={busy} onClick={() => void once(save)}>
              Сохранить
            </Button>
            <Button variant="outline" size="lg" onClick={() => setIncoming(undefined)}>
              Отмена
            </Button>
          </div>
        </>
      )}

      {lastImport && !incoming && (
        <div className="border-border mt-4 border-t pt-3 text-sm">
          <p className="text-muted">
            Последняя загрузка: {formatDateTime(lastImport.importedAt)} · новых {lastImport.added}
            {lastImport.removed > 0 ? `, убрано ${lastImport.removed}` : ''}
          </p>
          {lastImport.undo && (
            <Button
              variant="ghost"
              size="sm"
              className="text-accent -ml-3.5 mt-1"
              onClick={() => setConfirmUndo(true)}
            >
              <Undo2 aria-hidden="true" />
              Отменить последнюю загрузку
            </Button>
          )}
        </div>
      )}

      <details className="border-border mt-4 border-t pt-3">
        <summary className="text-accent min-h-11 cursor-pointer py-2.5 text-sm font-medium">
          Инструкция для Claude
        </summary>
        <p className="text-muted mb-3 text-sm">
          Один раз вставьте этот текст в чат со сводкой или в инструкции проекта в Claude. После
          этого Claude будет делать пакет по просьбе «файл для трекера».
        </p>
        <Button variant="secondary" block onClick={() => void copyInstruction()}>
          <Copy aria-hidden="true" />
          Скопировать инструкцию
        </Button>
        <pre className="bg-bg border-border text-muted mt-3 max-h-64 overflow-auto rounded-2xl border p-3 text-xs whitespace-pre-wrap">
          {CLAUDE_INSTRUCTION}
        </pre>
      </details>

      <ConfirmDialog
        open={confirmUndo}
        onOpenChange={setConfirmUndo}
        title="Отменить последнюю загрузку?"
        confirmLabel="Отменить загрузку"
        cancelLabel="Оставить"
        destructive
        onConfirm={() =>
          void undoLastImport(db).then((ok) =>
            toast({ text: ok ? 'Загрузка отменена, данные как были до неё' : 'Нечего отменять' }),
          )
        }
      >
        Операции, счета, остатки и курсы вернутся к состоянию до последней загрузки.
      </ConfirmDialog>
    </Card>
  );
}

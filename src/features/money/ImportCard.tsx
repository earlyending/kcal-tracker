import { ClipboardPaste, Copy, FileUp, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatShortDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import {
  applyImport,
  planImport,
  undoLastImport,
  type ImportPlan,
  type ImportPlanAccount,
} from '../../lib/db/financeRepo';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { formatSignedAmount } from '../../lib/finance/money';
import { claudeInstruction } from '../../lib/finance/claudePrompt';
import { parsePackage, type FinancePackage } from '../../lib/finance/pkg';
import type { FinAccount, FinImport } from '../../lib/finance/types';
import { Button } from '../../ui/button';
import { buttonVariants } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { Card, Switch, Warning } from '../../ui/controls';
import { ConfirmDialog } from '../../ui/dialog';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { useToday } from '../../ui/useToday';
import { txTitle } from './txUtils';

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function periodText(a: ImportPlanAccount, today: string): string {
  if (a.periods.length === 0 && a.added + a.kept + a.changed === 0) return 'только остатки';
  const periods = a.periods
    .map((p) => `${formatShortDate(p.from, today)} – ${formatShortDate(p.to, today)}`)
    .join(' и ');
  const counts = [
    `новых ${a.added}`,
    `без изменений ${a.kept}`,
    a.changed > 0 ? `изменится тип или категория ${a.changed}` : '',
    a.removed > 0 ? `уберётся ${a.removed}` : '',
  ].filter(Boolean);
  return `${periods ? `${periods}: ` : ''}${counts.join(', ')}`;
}

function PlanView({ plan }: { plan: ImportPlan }) {
  const today = useToday();
  return (
    <div className="border-border mt-3 border-t pt-3">
      <h3 className="mb-2 font-semibold">Что изменится</h3>
      <ul className="space-y-2 text-sm">
        {plan.accounts.map((a) => (
          <li key={a.account}>
            <span className="font-medium">{a.name}</span>
            {a.isNew && <span className="text-muted"> · новый счёт</span>}
            <br />
            <span className="text-muted">{periodText(a, today)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm">
        Всего: новых операций — <b>{plan.added}</b>, без изменений — {plan.kept}
        {plan.changed > 0 && <>, изменится тип или категория — {plan.changed}</>}
        {plan.removed > 0 && (
          <>
            , уберётся — <b>{plan.removed}</b> (их нет в новом пакете за этот период)
          </>
        )}
        . Остатков — {plan.balances}, курсов — {plan.rates}.
      </p>
      {plan.risks.length > 0 && (
        <ul role="alert" className="text-danger mt-3 space-y-1 text-sm" data-testid="plan-risks">
          {plan.risks.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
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
export function ImportCard({
  lastImport,
  accounts,
  lastBackupAt,
}: {
  lastImport?: FinImport;
  accounts: FinAccount[];
  lastBackupAt?: number;
}) {
  const toast = useToast();
  const [busy, once] = useOnce();
  const [error, setError] = useState<string>();
  const [manual, setManual] = useState(false);
  const [text, setText] = useState('');
  const [incoming, setIncoming] = useState<{ pkg: FinancePackage; plan: ImportPlan }>();
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [confirmRisk, setConfirmRisk] = useState(false);
  const [removeTwins, setRemoveTwins] = useState(true);
  const instruction = claudeInstruction(accounts.filter((a) => a.id !== MANUAL_ACCOUNT));

  async function read(source: string) {
    setError(undefined);
    setIncoming(undefined);
    // read from the database, not from the props: the card may be older than the saved accounts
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
      return;
    }
    await read(source);
  }

  async function save() {
    if (!incoming) return;
    try {
      const record = await applyImport(db, incoming.pkg, Date.now(), { removeTwins });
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
      await navigator.clipboard.writeText(instruction);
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
          {incoming.plan.twins.length > 0 && (
            <div className="border-border mt-3 flex min-h-11 items-center gap-3 border-t pt-3">
              <label htmlFor="remove-twins" className="flex-1 text-sm">
                Убрать записанное вручную, что уже есть в пакете: {incoming.plan.twins.length}
                <span className="text-muted block text-xs">
                  {incoming.plan.twins
                    .slice(0, 3)
                    .map((t) => `${txTitle(t)} ${formatSignedAmount(t.amount, t.currency)}`)
                    .join(', ')}
                  {incoming.plan.twins.length > 3 ? '…' : ''}. Иначе эти траты посчитаются дважды.
                </span>
              </label>
              <Switch id="remove-twins" checked={removeTwins} onChange={setRemoveTwins} />
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              size="lg"
              disabled={busy}
              onClick={() =>
                incoming.plan.risks.length > 0 ? setConfirmRisk(true) : void once(save)
              }
            >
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
          {(lastBackupAt ?? 0) < lastImport.importedAt && (
            <p className="mt-1">
              После неё копию данных ещё не сохраняли.{' '}
              <Link to="/profile/data" className="text-accent font-medium">
                Сохранить копию
              </Link>
            </p>
          )}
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
          Вставьте этот текст в чат со сводкой или в инструкции проекта в Claude. После этого Claude
          будет делать пакет по просьбе «файл для трекера». Внизу текста — список ваших счетов: если
          появился новый счёт, вставьте инструкцию заново.
        </p>
        <Button variant="secondary" block onClick={() => void copyInstruction()}>
          <Copy aria-hidden="true" />
          Скопировать инструкцию
        </Button>
        <pre className="bg-bg border-border text-muted mt-3 max-h-64 overflow-auto rounded-2xl border p-3 text-xs whitespace-pre-wrap">
          {instruction}
        </pre>
      </details>

      <ConfirmDialog
        open={confirmRisk && incoming !== undefined}
        onOpenChange={setConfirmRisk}
        title="Похоже на ошибку в пакете"
        confirmLabel="Сохранить"
        destructive
        onConfirm={() => void once(save)}
      >
        <ul className="space-y-1">
          {incoming?.plan.risks.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </ConfirmDialog>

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

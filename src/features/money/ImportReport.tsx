import { CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { formatShortDate } from '../../lib/date';
import type { ImportPlanAccount } from '../../lib/db/financeRepo';
import { formatSignedAmount } from '../../lib/finance/money';
import { Button } from '../../ui/button';
import { Switch, Warning } from '../../ui/controls';
import { ConfirmDialog } from '../../ui/dialog';
import { Panel } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { useCalendarToday } from '../../ui/useToday';
import { Facts, Stack } from './parts';
import { txTitle } from './txUtils';
import type { Importer } from './useImporter';
import { glue } from './words';

function periodText(a: ImportPlanAccount, today: string): string {
  if (a.periods.length === 0 && a.added + a.kept + a.changed === 0) return 'только остатки';
  const periods = a.periods
    .map((p) => glue(`${formatShortDate(p.from, today)} – ${formatShortDate(p.to, today)}`))
    .join(' и ');
  const counts = [
    `новых ${a.added}`,
    `без изменений ${a.kept}`,
    a.changed > 0 ? `изменится тип или категория ${a.changed}` : '',
    a.removed > 0 ? `уберётся ${a.removed}` : '',
  ].filter(Boolean);
  return `${periods ? `${periods}: ` : ''}${counts.join(', ')}`;
}

/** What a package changes, before anything is saved; or why it could not be read. */
export function ImportReport({ importer }: { importer: Importer }) {
  const today = useCalendarToday();
  const [confirmRisk, setConfirmRisk] = useState(false);
  const { plan, error, manual, busy } = importer;
  return (
    <Stack>
      <ScreenTitle title={plan ? 'Что изменится' : 'Загрузка'} />
      {error && (
        <p role="alert" className="text-danger text-body text-pretty wrap-anywhere">
          {error}
        </p>
      )}

      {plan && (
        <>
          {plan.risks.length > 0 && (
            <section
              role="alert"
              data-testid="plan-risks"
              className="surface-card text-danger text-body flex gap-3 rounded-xl p-3.5"
            >
              <CircleAlert className="mt-px size-5 shrink-0" aria-hidden="true" />
              <ul className="space-y-1">
                {plan.risks.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          )}
          <Panel label="Счета в пакете">
            <ul className="divide-border divide-y">
              {plan.accounts.map((a) => (
                <li key={a.account} className="px-3.5 py-2.5">
                  <p className="text-body font-medium wrap-anywhere">
                    {a.name}
                    {a.isNew && (
                      <span className="text-note text-muted ml-2 font-normal">новый счёт</span>
                    )}
                  </p>
                  <p className="text-note text-muted text-pretty">{periodText(a, today)}</p>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel label="Всего">
            <div className="px-3.5 py-1" data-testid="plan-total">
              <Facts
                rows={[
                  ['Новых операций', plan.added],
                  ['Без изменений', plan.kept],
                  plan.changed > 0 && ['Изменится тип или категория', plan.changed],
                  plan.removed > 0 && ['Уберётся, их нет в новом пакете', plan.removed],
                  plan.dust > 0 && ['Из них мелочь дешевле 0,3 $', plan.dust],
                  ['Остатков', plan.balances],
                  ['Курсов', plan.rates],
                ]}
              />
            </div>
          </Panel>
          {plan.warnings.length > 0 && (
            <div className="-mb-3">
              <Warning>
                <ul className="space-y-1">
                  {plan.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Warning>
            </div>
          )}
          {plan.twins.length > 0 && (
            <Panel label="Повторы">
              <div className="flex items-center gap-3 px-3.5 py-2">
                <label htmlFor="remove-twins" className="text-body flex-1 font-medium">
                  Убрать записанное вручную, что уже есть в пакете: {plan.twins.length}
                  <span className="text-note text-muted block font-normal">
                    {plan.twins
                      .slice(0, 3)
                      .map((t) => `${txTitle(t)} ${formatSignedAmount(t.amount, t.currency)}`)
                      .join(', ')}
                    {plan.twins.length > 3 ? '…' : ''}. Иначе эти траты посчитаются дважды.
                  </span>
                </label>
                <Switch
                  id="remove-twins"
                  checked={importer.removeTwins}
                  onChange={importer.setRemoveTwins}
                />
              </div>
            </Panel>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button
              disabled={busy}
              onClick={() => (plan.risks.length > 0 ? setConfirmRisk(true) : importer.save())}
            >
              Сохранить
            </Button>
            <Button variant="outline" onClick={importer.close}>
              Отмена
            </Button>
          </div>
        </>
      )}

      {!plan && (
        <>
          {manual ? (
            <>
              <textarea
                aria-label="Текст пакета"
                rows={6}
                placeholder='{"app": "tracker-finance", …}'
                value={importer.text}
                onChange={(e) => importer.setText(e.target.value)}
                className="bg-bg border-edge focus:border-ring placeholder:text-axis w-full rounded-xl border p-3.5 font-mono outline-none"
              />
              <Button block disabled={!importer.text.trim() || busy} onClick={importer.check}>
                Проверить
              </Button>
            </>
          ) : (
            <Button block onClick={importer.openManual}>
              Вставить текст вручную
            </Button>
          )}
          <Button block variant="outline" onClick={importer.close}>
            Закрыть
          </Button>
        </>
      )}

      <ConfirmDialog
        open={confirmRisk && plan !== undefined}
        onOpenChange={setConfirmRisk}
        title="Похоже на ошибку в пакете"
        confirmLabel="Сохранить"
        destructive
        onConfirm={importer.save}
      >
        <ul className="space-y-1">
          {plan?.risks.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </ConfirmDialog>
    </Stack>
  );
}

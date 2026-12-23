import { formatLongDate, formatShortDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { START_KEY, isStartDate, type MoneyStart } from '../../lib/finance/start';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/button';
import { FieldLabel, Switch, TextInput } from '../../ui/controls';
import { Panel, PanelStrip } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { useToast } from '../../ui/Toast';
import { useCalendarToday } from '../../ui/useToday';
import { Stack } from './parts';
import { useMoneyData } from './useMoney';

/** /money/start — «Начало учёта»: from which day and which accounts count. Nothing is deleted. */
export function StartPage() {
  const today = useCalendarToday();
  const toast = useToast();
  const data = useMoneyData();
  if (!data) return null;
  const { start, hiddenTxs, outdated } = data;
  const accounts = data.allAccounts.filter((a) => a.id !== MANUAL_ACCOUNT);

  const save = (next: MoneyStart) =>
    void db.settings
      .put({ key: START_KEY, value: next })
      .catch(() => toast({ text: 'Не удалось сохранить. Попробуйте ещё раз.' }));

  return (
    <section>
      <BackButton to="/money" label="Деньги" />
      <Stack>
        <ScreenTitle title="Начало учёта" />
        <p className="text-muted text-body text-pretty" data-testid="money-start">
          {start.from
            ? `Деньги считаются с ${formatLongDate(start.from, today)}.`
            : 'Деньги считаются за всё время.'}
          {hiddenTxs > 0 && ` Скрыто операций: ${hiddenTxs}. Они не удалены.`}
        </p>
        <Panel label="Дата">
          <div className="grid gap-2.5 p-3.5">
            <div>
              <FieldLabel htmlFor="money-start-date">Считать с даты</FieldLabel>
              <TextInput
                id="money-start-date"
                type="date"
                max={today}
                value={start.from ?? ''}
                onChange={(v) => {
                  if (isStartDate(v) && v <= today) save({ ...start, from: v });
                }}
              />
            </div>
            {start.from && (
              <Button block variant="outline" onClick={() => save({ ...start, from: null })}>
                Показать всё время
              </Button>
            )}
          </div>
        </Panel>
        {accounts.length > 0 && (
          <Panel>
            <PanelStrip title="Какие счета считать" />
            <ul className="divide-border divide-y">
              {accounts.map((a) => (
                <li key={a.id} className="flex min-h-[50px] items-center gap-3 px-3.5">
                  <label
                    htmlFor={`count-${a.id}`}
                    className="text-body flex min-h-11 min-w-0 flex-1 items-center py-1 font-medium wrap-anywhere"
                  >
                    {a.name}
                  </label>
                  {outdated.has(a.id) && start.from ? (
                    <span className="text-note text-muted text-right">
                      скрыт: нет данных
                      <br />с {formatShortDate(start.from, today)}
                    </span>
                  ) : (
                    <Switch
                      id={`count-${a.id}`}
                      checked={!start.hidden.includes(a.id)}
                      onChange={(on) =>
                        save({
                          ...start,
                          hidden: on
                            ? start.hidden.filter((id) => id !== a.id)
                            : [...start.hidden, a.id],
                        })
                      }
                    />
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </Stack>
    </section>
  );
}

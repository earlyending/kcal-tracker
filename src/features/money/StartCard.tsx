import { useState } from 'react';
import { formatLongDate, formatShortDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { START_KEY, isStartDate, type MoneyStart } from '../../lib/finance/start';
import { Button } from '../../ui/button';
import { Card, FieldLabel, Switch, TextInput } from '../../ui/controls';
import { useToast } from '../../ui/Toast';
import { useToday } from '../../ui/useToday';
import type { MoneyData } from './useMoney';

/** «Начало учёта»: from which day and which accounts count. Nothing is deleted. */
export function StartCard({ data }: { data: MoneyData }) {
  const today = useToday();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { start, hiddenTxs, outdated } = data;
  const accounts = data.allAccounts.filter((a) => a.id !== MANUAL_ACCOUNT);

  const save = (next: MoneyStart) =>
    void db.settings
      .put({ key: START_KEY, value: next })
      .catch(() => toast({ text: 'Не удалось сохранить. Попробуйте ещё раз.' }));

  return (
    <Card>
      <h2 className="mb-1 font-semibold">Начало учёта</h2>
      <p className="text-muted text-sm" data-testid="money-start">
        {start.from
          ? `Деньги считаются с ${formatLongDate(start.from, today)}.`
          : 'Деньги считаются за всё время.'}
        {hiddenTxs > 0 && ` Скрыто операций: ${hiddenTxs}. Они не удалены.`}
      </p>
      {!open ? (
        <Button
          variant="ghost"
          size="sm"
          className="text-accent mt-1 -ml-3.5"
          onClick={() => setOpen(true)}
        >
          Изменить
        </Button>
      ) : (
        <div className="mt-3">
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
          {start.from && (
            <Button
              variant="secondary"
              block
              className="mt-2"
              onClick={() => save({ ...start, from: null })}
            >
              Показать всё время
            </Button>
          )}
          {accounts.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-medium">Какие счета считать</h3>
              <ul>
                {accounts.map((a) => (
                  <li
                    key={a.id}
                    className="border-border flex min-h-12 items-center gap-3 border-b last:border-b-0"
                  >
                    <label htmlFor={`count-${a.id}`} className="min-w-0 flex-1 text-sm">
                      {a.name}
                    </label>
                    {outdated.has(a.id) && start.from ? (
                      <span className="text-muted text-right text-xs">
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
            </>
          )}
          <Button variant="outline" block className="mt-3" onClick={() => setOpen(false)}>
            Готово
          </Button>
        </div>
      )}
    </Card>
  );
}

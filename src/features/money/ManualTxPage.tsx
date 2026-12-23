import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import {
  MANUAL_ACCOUNT,
  deleteManual,
  restoreManual,
  saveManual,
  type ManualInput,
} from '../../lib/db/manualRepo';
import { formatNum, parseDecimal } from '../../lib/format';
import { formatShortDate } from '../../lib/date';
import { recipientKey } from '../../lib/finance/recurring';
import type { FinTx } from '../../lib/finance/types';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { FieldError, FieldLabel, Segmented, TextInput } from '../../ui/controls';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { useCalendarToday } from '../../ui/useToday';
import { CategorySelect } from './CategorySelect';
import { shortCategory } from './look';
import { Notice, Stack } from './parts';
import { byNewest, usedCategories } from './txUtils';
import { useMoneyData, type MoneyData } from './useMoney';

const KINDS: { value: ManualInput['kind']; title: string }[] = [
  { value: 'expense', title: 'Трата' },
  { value: 'income', title: 'Доход' },
];
const CHIPS = 6;

/** /money/add and /money/edit/:id — an operation written by hand */
export function ManualTxPage() {
  const { id } = useParams();
  const data = useMoneyData();
  if (!data) return null;
  const tx = id ? data.txs.find((t) => t.id === id && t.account === MANUAL_ACCOUNT) : undefined;
  if (id && !tx) {
    return (
      <section>
        <BackButton />
        <EmptyPanel>Запись не найдена.</EmptyPanel>
      </section>
    );
  }
  return <ManualForm key={id ?? 'new'} data={data} {...(tx ? { previous: tx } : {})} />;
}

function ManualForm({ data, previous }: { data: MoneyData; previous?: FinTx }) {
  const navigate = useNavigate();
  const toast = useToast();
  const today = useCalendarToday();
  const [busy, once] = useOnce();
  const newest = [...data.txs].sort(byNewest);
  const lastManual = newest.find((t) => t.account === MANUAL_ACCOUNT);
  const [kind, setKind] = useState<ManualInput['kind']>(
    previous?.kind === 'income' ? 'income' : 'expense',
  );
  const [amount, setAmount] = useState(previous ? formatNum(Math.abs(previous.amount), 8) : '');
  const [currency, setCurrency] = useState(previous?.currency ?? lastManual?.currency ?? 'RUB');
  const [recipient, setRecipient] = useState(previous?.counterparty ?? '');
  // undefined: not chosen by hand yet, so it follows the recipient
  const [chosen, setChosen] = useState<string | undefined>(previous?.category);
  const [day, setDay] = useState<string | undefined>(previous?.date);
  const [note, setNote] = useState(previous?.note ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const date = day ?? today;
  const side = kind === 'income' ? 'income' : 'spending';
  const used = usedCategories(data.txs)[side];
  const key = recipientKey(recipient);
  const suggested = key
    ? newest.find(
        (t) =>
          t.category &&
          t.counterparty &&
          (t.kind === 'income') === (kind === 'income') &&
          recipientKey(t.counterparty) === key,
      )?.category
    : undefined;
  const category = chosen ?? suggested ?? '';
  const value = parseDecimal(amount);
  const amountError = value === undefined || value <= 0 ? 'Укажите сумму больше нуля' : undefined;
  const dateError = !date || date > today ? 'Дата не позже сегодняшней' : undefined;
  const currencies = [
    ...new Set([currency, 'RUB', ...data.accounts.map((a) => a.currency), 'USD', 'USDT']),
  ];

  async function save() {
    if (amountError || dateError || value === undefined) {
      setShowErrors(true);
      return;
    }
    const input: ManualInput = { date, amount: value, currency, kind };
    if (category.trim()) input.category = category.trim();
    if (recipient.trim()) input.counterparty = recipient.trim();
    if (note.trim()) input.note = note.trim();
    const saved = await saveManual(db, input, previous?.id);
    void navigate(-1);
    toast(
      previous
        ? {
            text: 'Запись изменена',
            done: true,
            actionLabel: 'Отменить',
            onAction: () => void restoreManual(db, [previous]),
          }
        : {
            text: `Записано на ${formatShortDate(date, today)}`,
            done: true,
            actionLabel: 'Отменить',
            onAction: () => void deleteManual(db, [saved.id]),
          },
    );
  }

  async function remove() {
    if (!previous) return;
    const removed = await deleteManual(db, [previous.id]);
    void navigate(-1);
    toast({
      text: 'Запись удалена',
      done: true,
      actionLabel: 'Отменить',
      onAction: () => void restoreManual(db, removed),
    });
  }

  return (
    <section>
      <BackButton />
      <Stack>
        <ScreenTitle title={previous ? 'Изменить запись' : 'Новая запись'} />
        <Panel label="Запись">
          <div className="grid gap-3.5 p-3.5">
            <Segmented
              label="Тип"
              value={kind}
              options={KINDS}
              onChange={(k) => {
                setKind(k);
                setChosen(undefined);
              }}
            />
            <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
              <div>
                <FieldLabel htmlFor="mt-amount">Сумма</FieldLabel>
                <TextInput
                  id="mt-amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={setAmount}
                  invalid={showErrors && Boolean(amountError)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="mt-currency">Валюта</FieldLabel>
                <select
                  id="mt-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className={inputClass()}
                >
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              {showErrors && amountError && (
                <div className="col-span-2 -mt-2">
                  <FieldError>{amountError}</FieldError>
                </div>
              )}
            </div>
            <div>
              <FieldLabel htmlFor="mt-recipient">
                {kind === 'income' ? 'От кого' : 'Где или кому'}
                <span className="text-muted font-normal"> (необязательно)</span>
              </FieldLabel>
              <TextInput
                id="mt-recipient"
                value={recipient}
                onChange={setRecipient}
                placeholder={kind === 'income' ? 'Работа' : 'Рынок'}
              />
            </div>
            <div>
              <FieldLabel htmlFor="mt-category">Категория</FieldLabel>
              {used.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {used.slice(0, CHIPS).map((c) => (
                    <Pill
                      key={c}
                      pressed={c === category}
                      onClick={() => setChosen(c === category ? '' : c)}
                    >
                      {shortCategory(c)}
                    </Pill>
                  ))}
                </div>
              )}
              <CategorySelect
                id="mt-category"
                side={side}
                used={used}
                value={category}
                onChange={setChosen}
              />
            </div>
            <div>
              <FieldLabel htmlFor="mt-date">Дата</FieldLabel>
              <TextInput
                id="mt-date"
                type="date"
                max={today}
                value={date}
                onChange={setDay}
                invalid={showErrors && Boolean(dateError)}
              />
              <FieldError>{showErrors ? dateError : undefined}</FieldError>
              {data.start.from && date && date < data.start.from && (
                <div className="mt-1.5">
                  <Notice>
                    Это раньше начала учёта ({formatShortDate(data.start.from, today)}): запись
                    сохранится, но будет скрыта.
                  </Notice>
                </div>
              )}
            </div>
            <div>
              <FieldLabel htmlFor="mt-note">
                Заметка<span className="text-muted font-normal"> (необязательно)</span>
              </FieldLabel>
              <TextInput id="mt-note" value={note} onChange={setNote} />
            </div>
          </div>
        </Panel>
        <Button block onClick={() => void once(save)} disabled={busy}>
          Сохранить
        </Button>
        {previous && (
          <Button block variant="destructive" onClick={() => void once(remove)}>
            Удалить запись
          </Button>
        )}
        <p className="text-muted text-sm text-pretty">
          Когда эта же операция придёт в пакете от Claude, трекер предложит убрать запись, чтобы не
          посчитать её дважды.
        </p>
      </Stack>
    </section>
  );
}

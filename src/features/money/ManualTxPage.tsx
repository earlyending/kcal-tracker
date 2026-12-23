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
import { buttonVariants, inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import {
  Card,
  FieldError,
  FieldLabel,
  PrimaryButton,
  Segmented,
  TextInput,
} from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { useToday } from '../../ui/useToday';
import { CategorySelect } from './CategorySelect';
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
  if (id && !tx) return <p className="text-muted">Запись не найдена.</p>;
  return <ManualForm key={id ?? 'new'} data={data} {...(tx ? { previous: tx } : {})} />;
}

function ManualForm({ data, previous }: { data: MoneyData; previous?: FinTx }) {
  const navigate = useNavigate();
  const toast = useToast();
  const today = useToday();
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
            actionLabel: 'Отменить',
            onAction: () => void restoreManual(db, [previous]),
          }
        : {
            text: `Записано на ${formatShortDate(date, today)}`,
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
      actionLabel: 'Отменить',
      onAction: () => void restoreManual(db, removed),
    });
  }

  return (
    <div>
      <BackButton />
      <PageTitle>{previous ? 'Изменить запись' : 'Новая запись'}</PageTitle>
      <Card>
        <div className="space-y-3">
          <Segmented
            label="Тип"
            value={kind}
            options={KINDS}
            onChange={(k) => {
              setKind(k);
              setChosen(undefined);
            }}
          />
          <div className="grid grid-cols-[1fr_7rem] gap-2">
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
                className={cn(inputClass(), 'min-h-12 w-full appearance-none')}
              >
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <FieldError>{showErrors ? amountError : undefined}</FieldError>
          <div>
            <FieldLabel htmlFor="mt-recipient">
              {kind === 'income' ? 'От кого' : 'Где или кому'} (необязательно)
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
                  <button
                    key={c}
                    type="button"
                    aria-pressed={c === category}
                    onClick={() => setChosen(c === category ? '' : c)}
                    className={cn(
                      'min-h-10 rounded-full border px-3.5 text-sm',
                      c === category ? 'border-accent text-accent' : 'border-input text-text',
                    )}
                  >
                    {c}
                  </button>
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
              <p className="text-warning mt-1.5 text-sm">
                Это раньше начала учёта ({formatShortDate(data.start.from, today)}): запись
                сохранится, но будет скрыта.
              </p>
            )}
          </div>
          <div>
            <FieldLabel htmlFor="mt-note">Заметка (необязательно)</FieldLabel>
            <TextInput id="mt-note" value={note} onChange={setNote} />
          </div>
        </div>
      </Card>
      <p className="text-muted mb-3 px-1 text-sm">
        Когда эта же операция придёт в пакете от Claude, трекер предложит убрать запись, чтобы не
        посчитать её дважды.
      </p>
      <div className="space-y-2">
        <PrimaryButton onClick={() => void once(save)} disabled={busy}>
          Сохранить
        </PrimaryButton>
        {previous && (
          <button
            type="button"
            onClick={() => void once(remove)}
            className={buttonVariants({ variant: 'destructive', size: 'lg', block: true })}
          >
            Удалить запись
          </button>
        )}
      </div>
    </div>
  );
}

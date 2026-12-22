import { useState } from 'react';
import { db } from '../../lib/db/db';
import { recipientFixKey, restoreFixes, saveFix, type FixScope } from '../../lib/finance/fixes';
import { KIND_LABEL } from '../../lib/finance/money';
import { SPENDING_KINDS } from '../../lib/finance/summary';
import type { FinKind, FinTx } from '../../lib/finance/types';
import { inputClass } from '../../ui/buttonVariants';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { FieldLabel, Segmented } from '../../ui/controls';
import { useToast } from '../../ui/Toast';
import { CategorySelect } from './CategorySelect';

const OUT: FinKind[] = ['expense', 'fee', 'transfer', 'exchange', 'ignore'];
const IN: FinKind[] = ['income', 'refund', 'transfer', 'exchange', 'ignore'];

const SCOPES: { value: FixScope; title: string }[] = [
  { value: 'recipient', title: 'Всегда для него' },
  { value: 'operation', title: 'Только эта' },
];

/** Corrects the category or the type of an operation; the correction survives new packages. */
export function FixForm({
  t,
  categories,
  onDone,
}: {
  t: FinTx;
  categories: { spending: string[]; income: string[] };
  onDone: () => void;
}) {
  const toast = useToast();
  const source = t.original ?? t;
  const [category, setCategory] = useState(t.category ?? '');
  const [kind, setKind] = useState<FinKind>(t.kind);
  const hasRecipient = recipientFixKey(source) !== undefined;
  const [scope, setScope] = useState<FixScope>(hasRecipient ? 'recipient' : 'operation');
  const kinds = source.amount < 0 ? OUT : IN;
  const counted = SPENDING_KINDS.has(kind) || kind === 'income';

  async function apply(fixed: boolean) {
    const name = category.trim();
    const fix = {
      ...(counted && name && name !== source.category ? { category: name } : {}),
      ...(kind !== source.kind ? { kind } : {}),
    };
    // back to what the package says is not a correction of its own
    const before = await saveFix(
      db,
      t,
      scope,
      fixed && Object.keys(fix).length > 0 ? fix : undefined,
    );
    onDone();
    toast({
      text: fixed ? 'Исправлено' : 'Возвращено, как в пакете',
      actionLabel: 'Отменить',
      onAction: () => void restoreFixes(db, before),
    });
  }

  return (
    <div className="border-border mt-2 space-y-3 border-t pt-3">
      <div>
        <FieldLabel htmlFor="fix-kind">Что это</FieldLabel>
        <select
          id="fix-kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as FinKind)}
          className={cn(inputClass(), 'min-h-12 w-full appearance-none')}
        >
          {[...new Set([source.kind, ...kinds])].map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </div>
      {counted && (
        <div>
          <FieldLabel htmlFor="fix-category">Категория</FieldLabel>
          <CategorySelect
            id="fix-category"
            side={kind === 'income' ? 'income' : 'spending'}
            used={kind === 'income' ? categories.income : categories.spending}
            value={category}
            onChange={setCategory}
          />
        </div>
      )}
      {hasRecipient && (
        <div>
          <FieldLabel>Какие операции «{source.counterparty}»</FieldLabel>
          <Segmented
            label="Какие операции"
            size="sm"
            value={scope}
            options={SCOPES}
            onChange={setScope}
          />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" onClick={() => void apply(true)}>
          Сохранить
        </Button>
        <Button variant="outline" size="lg" onClick={onDone}>
          Отмена
        </Button>
      </div>
      {t.original && (
        <Button variant="ghost" className="text-accent" onClick={() => void apply(false)}>
          Вернуть, как в пакете
        </Button>
      )}
    </div>
  );
}

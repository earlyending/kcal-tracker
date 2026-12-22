import { useLiveQuery } from 'dexie-react-hooks';
import { cn } from '../../ui/cn';
import { buttonVariants, inputClass } from '../../ui/buttonVariants';
import { BackButton } from '../../ui/BackButton';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import { MEALS, deleteEntry, restoreEntry, updateEntry } from '../../lib/db/diaryRepo';
import type { LogEntry } from '../../lib/db/types';
import { parseDecimal } from '../../lib/format';
import { scaleNutrients } from '../../lib/nutrition/entries';
import { Card, FieldLabel, PrimaryButton, Segmented } from '../../ui/controls';
import { useToast } from '../../ui/Toast';
import { diaryPath } from './diaryParams';
import { MacroLine } from './nutrientsView';
import { fmtKcal } from './fmt';

export function EntryEditPage() {
  const { id } = useParams();
  const entry = useLiveQuery(async () => (id ? ((await db.log.get(id)) ?? null) : null), [id]);
  if (entry === undefined) return null;
  if (entry === null) return <p className="text-muted">Запись не найдена.</p>;
  return <EntryForm key={entry.id} entry={entry} />;
}

function EntryForm({ entry }: { entry: LogEntry }) {
  const navigate = useNavigate();
  const toast = useToast();
  const shownGrams = String(Math.round(entry.grams * 10) / 10).replace('.', ',');
  const [gramsText, setGramsText] = useState(shownGrams);
  const [meal, setMeal] = useState(entry.meal);
  const [error, setError] = useState<string>();
  const backToDay = () => void navigate(diaryPath(entry.date));

  // the field shows rounded grams: untouched text means the exact amount stays
  const untouched = entry.quick || gramsText === shownGrams;
  const grams = untouched ? entry.grams : (parseDecimal(gramsText) ?? 0);
  const n = scaleNutrients(entry.snapshot.per100g, grams);

  async function save() {
    if (!entry.quick && grams <= 0) {
      setError('Укажите граммы больше нуля');
      return;
    }
    const patch: Parameters<typeof updateEntry>[2] = { meal };
    if (!entry.quick && grams !== entry.grams) patch.grams = grams;
    await updateEntry(db, entry.id, patch);
    backToDay();
  }

  async function remove() {
    const deleted = await deleteEntry(db, entry.id);
    backToDay();
    if (deleted) {
      toast({
        text: `Удалено: ${deleted.snapshot.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreEntry(db, deleted),
      });
    }
  }

  return (
    <div>
      <BackButton onClick={backToDay} label="Дневник" />
      <h1 className="mb-1 text-xl font-bold">{entry.snapshot.name}</h1>
      <p className="mb-4">
        <span className="font-semibold tabular-nums">{fmtKcal(n.kcal)} ккал</span>{' '}
        <MacroLine n={n} />
      </p>
      <Card>
        {!entry.quick && (
          <div className="mb-4">
            <FieldLabel htmlFor="entry-grams">Граммы</FieldLabel>
            <input
              id="entry-grams"
              inputMode="decimal"
              autoComplete="off"
              value={gramsText}
              onChange={(e) => {
                setGramsText(e.target.value);
                setError(undefined);
              }}
              className={cn(inputClass(Boolean(error)), 'text-lg font-medium')}
            />
            {entry.amountLabel && (
              <p className="text-muted mt-1 text-xs">Было введено: {entry.amountLabel}</p>
            )}
            {error && <p className="text-danger mt-1 text-sm">{error}</p>}
          </div>
        )}
        <FieldLabel>Приём пищи</FieldLabel>
        <Segmented label="Приём пищи" value={meal} options={MEALS} onChange={setMeal} />
      </Card>
      <div className="space-y-2">
        <PrimaryButton onClick={() => void save()}>Сохранить</PrimaryButton>
        <button
          type="button"
          onClick={() => void remove()}
          className={buttonVariants({ variant: 'destructive', size: 'lg', block: true })}
        >
          Удалить
        </button>
      </div>
    </div>
  );
}

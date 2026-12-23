import { useLiveQuery } from 'dexie-react-hooks';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { formatLongDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { deleteEntry, restoreEntry, updateEntry } from '../../lib/db/diaryRepo';
import type { LogEntry } from '../../lib/db/types';
import { parseDecimal } from '../../lib/format';
import { scaleNutrients } from '../../lib/nutrition/entries';
import { WideButton } from '../../ui/button';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';
import { useToast } from '../../ui/Toast';
import { useToday } from '../../ui/useToday';
import { AmountRow, KcalOf, MacroTrio } from './amountParts';
import { diaryPath } from './diaryParams';
import { MealChoice } from './MealChoice';

export function EntryEditPage() {
  const { id } = useParams();
  const entry = useLiveQuery(async () => (id ? ((await db.log.get(id)) ?? null) : null), [id]);
  if (entry === undefined) return null;
  if (entry === null)
    return <EmptyPanel action={<Pill to="/">Открыть дневник</Pill>}>Запись не найдена.</EmptyPanel>;
  return <EntryForm key={entry.id} entry={entry} />;
}

function EntryForm({ entry }: { entry: LogEntry }) {
  const navigate = useNavigate();
  const toast = useToast();
  const today = useToday();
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
        done: true,
        text: `Удалено: ${deleted.snapshot.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreEntry(db, deleted),
      });
    }
  }

  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle
        from="Дневник"
        onBack={backToDay}
        title={entry.snapshot.name}
        date={formatLongDate(entry.date, today)}
      />
      <Panel>
        <div className="grid gap-3 px-3.5 py-3">
          {entry.quick ? (
            <KcalOf kcal={n.kcal} />
          ) : (
            <AmountRow
              label="Граммы"
              text={gramsText}
              onChange={(text) => {
                setGramsText(text);
                setError(undefined);
              }}
              invalid={Boolean(error)}
              kcal={n.kcal}
            />
          )}
          {error && (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          )}
          {entry.amountLabel && untouched && (
            <p className="text-muted text-note">Записано как «{entry.amountLabel}»</p>
          )}
          <MacroTrio n={n} />
        </div>
      </Panel>
      <MealChoice value={meal} onChange={setMeal} />
      <WideButton icon={Check} onClick={() => void save()}>
        Сохранить
      </WideButton>
      <Pill danger onClick={() => void remove()}>
        Удалить
      </Pill>
    </section>
  );
}

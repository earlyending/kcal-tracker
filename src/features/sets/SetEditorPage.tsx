import { useLiveQuery } from 'dexie-react-hooks';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import { deleteSet, restoreSet, saveSet, setKcal } from '../../lib/db/setRepo';
import type { Food, MealSet, MealSetItem } from '../../lib/db/types';
import { formatGrouped, formatNum, parseDecimal } from '../../lib/format';
import { WideButton } from '../../ui/button';
import { FieldError, FieldLabel, TextInput } from '../../ui/controls';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { useDiaryParams } from '../diary/diaryParams';
import { useFoods } from '../foods/useFoods';
import { FoodPicker, IngredientRow } from '../search/ingredients';
import { useAddSet } from './useAddSet';

type Row = { item: MealSetItem; gramsText: string };

const toRows = (items: MealSetItem[]): Row[] =>
  items.map((item) => ({ item, gramsText: formatNum(item.grams, 1) }));

export function SetNewPage() {
  return <SetForm title="Новый набор" initialName="" initialRows={[]} />;
}

export function SetEditPage() {
  const { id } = useParams();
  const set = useLiveQuery(async () => (id ? ((await db.sets.get(id)) ?? null) : null), [id]);
  if (set === undefined) return null;
  if (set === null) {
    return (
      <>
        <InnerTitle title="Набор" />
        <EmptyPanel>Набор не найден.</EmptyPanel>
      </>
    );
  }
  return (
    <SetForm
      key={set.id}
      title="Набор"
      existing={set}
      initialName={set.name}
      initialRows={toRows(set.items)}
    />
  );
}

function SetForm({
  title,
  existing,
  initialName,
  initialRows,
}: {
  title: string;
  existing?: MealSet;
  initialName: string;
  initialRows: Row[];
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { date, meal } = useDiaryParams();
  const foods = useFoods();
  const [name, setName] = useState(initialName);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, once] = useOnce();
  const addSet = useAddSet(date, meal);

  const grams = rows.map((r) => (r.item.quick ? r.item.grams : parseDecimal(r.gramsText)));
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = 'Укажите название';
  if (rows.length === 0) errors.rows = 'Добавьте продукты';
  grams.forEach((g, i) => {
    if (g === undefined || g <= 0 || g > 20_000) errors[`row${i}`] = 'Вес больше 0';
  });
  const shown = showErrors ? errors : {};
  const items: MealSetItem[] = rows.map((r, i) => {
    const g = grams[i] ?? 0;
    // a changed amount no longer matches the old «2 × 1 шт» label
    const { amountLabel, ...rest } = r.item;
    return g === r.item.grams && amountLabel
      ? { ...rest, amountLabel, grams: g }
      : { ...rest, grams: g };
  });
  const valid = Object.keys(errors).length === 0;

  function addFood(food: Food) {
    setRows((rs) => [
      ...rs,
      {
        item: {
          foodId: food.id,
          snapshot: {
            name: food.name,
            ...(food.brand ? { brand: food.brand } : {}),
            per100g: structuredClone(food.per100g),
          },
          grams: 100,
        },
        gramsText: '100',
      },
    ]);
  }

  async function save(): Promise<MealSet | undefined> {
    if (!valid) {
      setShowErrors(true);
      return undefined;
    }
    return saveSet(db, { name, items }, existing?.id);
  }

  async function remove() {
    if (!existing) return;
    const removed = await deleteSet(db, existing.id);
    void navigate(-1);
    if (removed) {
      toast({
        text: `Удалён набор: ${removed.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreSet(db, removed),
      });
    }
  }

  const waiting = busy || addSet.busy;
  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle title={title} />
      <Panel>
        <div className="px-3.5 pt-2.5 pb-3.5">
          <FieldLabel htmlFor="set-name">Название</FieldLabel>
          <TextInput
            id="set-name"
            value={name}
            onChange={setName}
            placeholder="Мой обычный завтрак"
            invalid={Boolean(shown.name)}
          />
          <FieldError>{shown.name}</FieldError>
        </div>
      </Panel>

      <Panel>
        <PanelStrip title="Продукты" answer={formatGrouped(setKcal(items) ?? 0)} unit="ккал" />
        {rows.length > 0 && (
          <ul className="divide-border divide-y">
            {rows.map((r, i) => (
              <IngredientRow
                key={`${r.item.foodId ?? 'q'}-${i}`}
                id={`set-g-${i}`}
                name={r.item.snapshot.name}
                kcal={setKcal([items[i] as MealSetItem])}
                gramsText={r.gramsText}
                onGrams={(v) =>
                  setRows((rs) => rs.map((x, j) => (j === i ? { ...x, gramsText: v } : x)))
                }
                invalid={Boolean(shown[`row${i}`])}
                onRemove={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                instead={
                  r.item.quick && (
                    <span className="text-muted text-note shrink-0">быстрая запись</span>
                  )
                }
              />
            ))}
          </ul>
        )}
        <FoodPicker label="Добавить продукт в набор" foods={foods} onAdd={addFood} />
        {shown.rows && (
          <div className="px-3.5 pb-3">
            <FieldError>{shown.rows}</FieldError>
          </div>
        )}
      </Panel>

      <WideButton
        icon={Check}
        disabled={waiting}
        onClick={() =>
          void once(async () => {
            const saved = await save();
            if (saved) void navigate(-1);
          })
        }
      >
        Сохранить набор
      </WideButton>
      <Pill
        disabled={waiting}
        onClick={() =>
          void once(async () => {
            const saved = await save();
            if (saved) await addSet.add(saved);
          })
        }
      >
        Сохранить и добавить в дневник
      </Pill>
      {existing && (
        <Pill danger onClick={() => void remove()}>
          Удалить набор
        </Pill>
      )}
      <p className="text-muted text-note px-1 text-pretty">
        При добавлении берутся текущие значения продуктов: если вы поправили продукт, в дневник
        попадут исправленные цифры. Уже сделанные записи не меняются.
      </p>
    </section>
  );
}

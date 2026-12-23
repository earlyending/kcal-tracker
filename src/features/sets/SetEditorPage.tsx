import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import { deleteSet, restoreSet, saveSet, setKcal } from '../../lib/db/setRepo';
import type { Food, MealSet, MealSetItem } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import { WideButton } from '../../ui/button';
import { FieldError, TextInput } from '../../ui/controls';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';
import { revealFirstError } from '../../ui/scroll';
import { FootNote, FootSum, FormFoot } from '../../ui/FormFoot';
import { sumEntries } from '../../lib/nutrition/entries';
import { Menu, MenuItem } from '../../ui/menu';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { mealTitle, useDiaryParams } from '../diary/diaryParams';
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
  const sum = sumEntries(items.map((i) => ({ per100g: i.snapshot.per100g, grams: i.grams })));
  // without the data of one food the sum would look exact
  const known = {
    kcal: sum.values.kcal,
    ...(sum.missing.protein ? {} : { protein: sum.values.protein }),
    ...(sum.missing.fat ? {} : { fat: sum.values.fat }),
    ...(sum.missing.carbs ? {} : { carbs: sum.values.carbs }),
  };
  const badRow = rows.findIndex((_, i) => errors[`row${i}`]);
  const firstError =
    errors.name ??
    errors.rows ??
    (badRow >= 0 ? `${rows[badRow]?.item.snapshot.name}: вес больше 0` : undefined);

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
      revealFirstError();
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
        done: true,
        text: `Удалён набор: ${removed.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreSet(db, removed),
      });
    }
  }

  const waiting = busy || addSet.busy;
  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle
        title={title}
        aside={
          existing && (
            <Menu label="Действия с набором">
              <MenuItem icon={<Trash2 />} destructive onSelect={() => void remove()}>
                Удалить набор
              </MenuItem>
            </Menu>
          )
        }
      />
      <div>
        <label htmlFor="set-name" className="sr-only">
          Название
        </label>
        <TextInput
          id="set-name"
          value={name}
          onChange={setName}
          placeholder="Название набора"
          invalid={Boolean(shown.name)}
        />
        <FieldError>{shown.name}</FieldError>
      </div>

      <Panel>
        <PanelStrip title="Состав" />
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

      <Pill
        disabled={waiting}
        onClick={() =>
          void once(async () => {
            const saved = await save();
            if (saved) await addSet.add(saved);
          })
        }
      >
        Сохранить и записать в {mealTitle(meal).toLowerCase()}
      </Pill>
      <p className="text-muted text-note px-1 text-pretty">
        При добавлении берутся текущие значения продуктов: если вы поправили продукт, в дневник
        попадут исправленные цифры. Уже сделанные записи не меняются.
      </p>
      <FormFoot
        line={
          showErrors && firstError ? (
            <FootNote error>{firstError}</FootNote>
          ) : rows.length > 0 ? (
            <FootSum label="Весь набор" n={known} />
          ) : (
            <FootNote>Добавьте продукты, калории посчитаются сами</FootNote>
          )
        }
      >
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
      </FormFoot>
    </section>
  );
}

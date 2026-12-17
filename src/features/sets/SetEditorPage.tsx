import { useLiveQuery } from 'dexie-react-hooks';
import { cn } from '../../ui/cn';
import { buttonVariants, inputClass } from '../../ui/buttonVariants';
import { useDeferredValue, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import { deleteSet, restoreSet, saveSet, setKcal } from '../../lib/db/setRepo';
import type { Food, MealSet, MealSetItem } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import { searchFoods } from '../../lib/foods/search';
import { Card, FieldError, FieldLabel, PrimaryButton, TextInput } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useFoods } from '../foods/useFoods';
import { useAddSet } from './useAddSet';
import { BackButton } from '../../ui/BackButton';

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
  if (set === null) return <p className="text-muted">Набор не найден.</p>;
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
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, once] = useOnce();
  const addSet = useAddSet(date, meal);

  const results = useMemo(
    () => (foods && deferred.trim() ? searchFoods(foods, deferred, 8) : []),
    [foods, deferred],
  );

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
    setQuery('');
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

  return (
    <div>
      <BackButton />
      <PageTitle>{title}</PageTitle>
      <Card>
        <FieldLabel htmlFor="set-name">Название</FieldLabel>
        <TextInput
          id="set-name"
          value={name}
          onChange={setName}
          placeholder="Мой обычный завтрак"
          invalid={Boolean(shown.name)}
        />
        <FieldError>{shown.name}</FieldError>
      </Card>

      <Card>
        <div className="mb-1 flex items-baseline">
          <h2 className="flex-1 font-semibold">Продукты</h2>
          <span className="text-muted text-sm tabular-nums">{fmtKcal(setKcal(items))} ккал</span>
        </div>
        <ul>
          {rows.map((r, i) => {
            const label = r.item.snapshot.name;
            return (
              <li
                key={`${r.item.foodId ?? 'q'}-${i}`}
                className="border-border flex items-center gap-2 border-t py-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{label}</span>
                  <span className="text-muted text-xs tabular-nums">
                    {fmtKcal(setKcal([items[i] as MealSetItem]))} ккал
                  </span>
                </span>
                {r.item.quick ? (
                  <span className="text-muted text-xs">быстрая запись</span>
                ) : (
                  <>
                    <label className="sr-only" htmlFor={`set-g-${i}`}>
                      Граммы: {label}
                    </label>
                    <input
                      id={`set-g-${i}`}
                      inputMode="decimal"
                      autoComplete="off"
                      value={r.gramsText}
                      onChange={(e) => {
                        const v = e.target.value;
                        setRows((rs) => rs.map((x, j) => (j === i ? { ...x, gramsText: v } : x)));
                      }}
                      onFocus={(e) => e.target.select()}
                      className={`bg-surface-2 min-h-11 w-20 rounded-full border px-3 text-right ${shown[`row${i}`] ? 'border-danger' : 'border-border'}`}
                    />
                    <span className="text-muted text-sm">г</span>
                  </>
                )}
                <button
                  type="button"
                  aria-label={`Убрать: ${label}`}
                  onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                  className="text-muted min-h-11 min-w-9 text-xl"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
        <FieldError>{shown.rows}</FieldError>
        <input
          type="search"
          aria-label="Добавить продукт в набор"
          placeholder="+ Добавить продукт"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(inputClass(), 'mt-2')}
        />
        {results.length > 0 && (
          <ul className="mt-1">
            {results.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => addFood(f)}
                  className="border-border flex min-h-11 w-full items-center gap-2 border-t py-1 text-left text-sm"
                >
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="text-muted tabular-nums">
                    {fmtKcal(f.per100g.kcal)} ккал/100 г
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <PrimaryButton
        disabled={busy || addSet.busy}
        onClick={() =>
          void once(async () => {
            const saved = await save();
            if (saved) void navigate(-1);
          })
        }
      >
        Сохранить набор
      </PrimaryButton>
      <button
        type="button"
        disabled={busy || addSet.busy}
        onClick={() =>
          void once(async () => {
            const saved = await save();
            if (saved) await addSet.add(saved);
          })
        }
        className={cn(buttonVariants({ variant: 'outline', size: 'lg', block: true }), 'mt-3')}
      >
        Сохранить и добавить в дневник
      </button>
      {existing && (
        <button
          type="button"
          onClick={() => void remove()}
          className="text-danger mt-4 min-h-11 w-full"
        >
          Удалить набор
        </button>
      )}
      <p className="text-muted mt-4 text-xs">
        При добавлении берутся текущие значения продуктов: если вы поправили продукт, в дневник
        попадут исправленные цифры. Уже сделанные записи не меняются.
      </p>
    </div>
  );
}

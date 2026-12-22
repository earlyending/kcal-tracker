import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import { addFoodEntry, deleteEntries } from '../../lib/db/diaryRepo';
import type { Food, Meal } from '../../lib/db/types';
import { USUAL_DAYS, usualFoods, type UsualFood } from '../../lib/foods/usual';
import { formatNum } from '../../lib/format';
import { Button } from '../../ui/button';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { diaryQuery, mealTitle } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';

const amountOf = (u: UsualFood) => u.amountLabel ?? `${formatNum(u.grams, 0)} г`;

/** «Обычно на завтрак»: habits of this meal, added with the usual amount in one tap. */
export function UsualFoods({ foods, date, meal }: { foods: Food[]; date: string; meal: Meal }) {
  const toast = useToast();
  const [busy, once] = useOnce();
  const entries = useLiveQuery(
    () =>
      db.log
        .where('date')
        .between(addDays(date, -USUAL_DAYS), date, true, true)
        .filter((e) => e.meal === meal)
        .toArray(),
    [date, meal],
  );
  if (!entries) return null;
  const already = new Set(entries.flatMap((e) => (e.date === date && e.foodId ? [e.foodId] : [])));
  const usual = usualFoods(entries, foods, already);
  if (usual.length === 0) return null;

  const add = (u: UsualFood) =>
    once(async () => {
      const entry = await addFoodEntry(db, {
        food: u.food,
        date,
        meal,
        grams: u.grams,
        ...(u.amountLabel ? { amountLabel: u.amountLabel } : {}),
      });
      toast({
        text: `${mealTitle(meal)}: ${u.food.name}, ${amountOf(u)}`,
        actionLabel: 'Отменить',
        onAction: () => void deleteEntries(db, [entry]),
      });
    });

  return (
    <section className="mb-4">
      <h2 className="text-muted mb-1.5 px-1 text-sm font-medium">
        Обычно: {mealTitle(meal).toLowerCase()}
      </h2>
      <ul className="surface-card overflow-hidden rounded-xl px-4 [&>li:first-child]:border-t-0">
        {usual.map((u) => (
          <li key={u.food.id} className="border-border flex items-center gap-2 border-t">
            <Link
              to={`/food/${encodeURIComponent(u.food.id)}${diaryQuery(date, meal)}`}
              className="min-h-14 min-w-0 flex-1 py-2 active:opacity-60"
            >
              <span className="block truncate text-[15px]">{u.food.name}</span>
              <span className="text-muted block text-xs tabular-nums">
                {amountOf(u)}
                {u.food.per100g.kcal !== undefined &&
                  ` · ${fmtKcal((u.food.per100g.kcal * u.grams) / 100)} ккал`}
              </span>
            </Link>
            <Button
              variant="secondary"
              size="icon"
              disabled={busy}
              aria-label={`Добавить сразу: ${u.food.name}, ${amountOf(u)}`}
              onClick={() => void add(u)}
            >
              <Plus className="size-5" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

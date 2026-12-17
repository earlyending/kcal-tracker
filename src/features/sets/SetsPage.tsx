import { Link, useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import { deleteSet, restoreSet, setKcal } from '../../lib/db/setRepo';
import type { Meal, MealSet } from '../../lib/db/types';
import { PageTitle } from '../../ui/Placeholder';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { diaryQuery, mealTitle, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useAddSet, useSets } from './useAddSet';

/** Row: tap the name → edit; «+» → whole set into the diary. */
export function SetRow({
  set,
  date,
  meal,
  onAdd,
  busy,
}: {
  set: MealSet;
  date: string;
  meal: Meal;
  onAdd: (s: MealSet) => void;
  busy: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Link
        to={`/set/${encodeURIComponent(set.id)}/edit${diaryQuery(date, meal)}`}
        className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2"
      >
        <span className="block truncate">{set.name}</span>
        <span className="text-muted block truncate text-xs">
          {fmtKcal(setKcal(set.items))} ккал · {set.items.map((i) => i.snapshot.name).join(', ')}
        </span>
      </Link>
      <button
        type="button"
        aria-label={`Добавить набор: ${set.name}`}
        disabled={busy}
        onClick={() => onAdd(set)}
        className="bg-accent min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        + Добавить
      </button>
    </div>
  );
}

export function SetsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { date, meal } = useDiaryParams();
  const sets = useSets();
  const { busy, add } = useAddSet(date, meal);

  async function remove(set: MealSet) {
    const removed = await deleteSet(db, set.id);
    if (removed) {
      toast({
        text: `Удалён набор: ${set.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreSet(db, removed),
      });
    }
  }

  return (
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <PageTitle>Наборы</PageTitle>
      <p className="text-muted mb-3 text-sm">
        Набор — несколько продуктов, которые добавляются в дневник одним нажатием. Добавляются в:{' '}
        {mealTitle(meal).toLowerCase()}.
      </p>
      <Link
        to={`/set/new${diaryQuery(date, meal)}`}
        className="border-border mb-4 flex min-h-12 items-center justify-center rounded-xl border"
      >
        + Новый набор
      </Link>
      {sets !== undefined && sets.length === 0 && (
        <p className="text-muted text-sm">
          Пока нет наборов. Самый быстрый способ: в дневнике нажмите «⋯» у приёма пищи → «Сохранить
          как набор».
        </p>
      )}
      <ul>
        {sets?.map((s) => (
          <li key={s.id} className="border-border border-t">
            <SwipeRow label={s.name} background="bg-bg" onDelete={() => void remove(s)}>
              <SetRow set={s} date={date} meal={meal} busy={busy} onAdd={(x) => void add(x)} />
            </SwipeRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

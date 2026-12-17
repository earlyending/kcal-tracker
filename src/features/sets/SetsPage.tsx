import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '../../ui/button';
import { buttonVariants } from '../../ui/buttonVariants';
import { db } from '../../lib/db/db';
import { deleteSet, restoreSet, setKcal } from '../../lib/db/setRepo';
import type { Meal, MealSet } from '../../lib/db/types';
import { PageTitle } from '../../ui/Placeholder';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { diaryQuery, mealTitle, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useAddSet, useSets } from './useAddSet';
import { BackButton } from '../../ui/BackButton';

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
        className={buttonVariants({ variant: 'secondary', size: 'sm' })}
      >
        <Plus aria-hidden="true" />
        Добавить
      </button>
    </div>
  );
}

export function SetsPage() {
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
      <BackButton />
      <PageTitle>Наборы</PageTitle>
      <p className="text-muted mb-3 text-sm">
        Набор — несколько продуктов, которые добавляются в дневник одним нажатием. Добавляются в:{' '}
        {mealTitle(meal).toLowerCase()}.
      </p>
      <ButtonLink
        to={`/set/new${diaryQuery(date, meal)}`}
        variant="outline"
        size="lg"
        block
        className="mb-4"
      >
        <Plus aria-hidden="true" />
        Новый набор
      </ButtonLink>
      {sets !== undefined && sets.length === 0 && (
        <p className="text-muted text-sm">
          Пока нет наборов. Самый быстрый способ: в дневнике нажмите «⋯» у приёма пищи → «Сохранить
          как набор».
        </p>
      )}
      <ul className="bg-surface border-border overflow-hidden rounded-xl border [&>li:first-child]:border-t-0">
        {sets?.map((s) => (
          <li key={s.id} className="border-border border-t">
            <SwipeRow label={s.name} onDelete={() => void remove(s)}>
              <div className="px-4">
                <SetRow set={s} date={date} meal={meal} busy={busy} onAdd={(x) => void add(x)} />
              </div>
            </SwipeRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

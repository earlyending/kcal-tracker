import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { localDateString } from '../../lib/date';
import { db } from '../../lib/db/db';
import { addSetToDiary, sortSets } from '../../lib/db/setRepo';
import type { Meal, MealSet } from '../../lib/db/types';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { diaryQuery, mealTitle } from '../diary/diaryParams';

/** Adds a whole set to the diary, goes back to that day and offers «Отменить». */
export function useAddSet(date: string, meal: Meal) {
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, once] = useOnce();
  const add = (set: MealSet) =>
    once(async () => {
      const added = await addSetToDiary(db, set.id, date, meal);
      void navigate(`/${date === localDateString() ? '' : diaryQuery(date)}`);
      toast({
        text: `Добавлен набор «${set.name}» в ${mealTitle(meal).toLowerCase()}: ${added.length} шт.`,
        actionLabel: 'Отменить',
        onAction: () => void db.log.bulkDelete(added.map((e) => e.id)),
      });
    });
  return { busy, add };
}

export function useSets(): MealSet[] | undefined {
  return useLiveQuery(async () => sortSets(await db.sets.toArray()), []);
}

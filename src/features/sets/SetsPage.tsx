import { BookOpenText, Layers, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import { deleteSet, restoreSet, setKcal } from '../../lib/db/setRepo';
import type { MealSet } from '../../lib/db/types';
import { formatGrouped } from '../../lib/format';
import { Button, WideButton } from '../../ui/button';
import { Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { Ways } from '../../ui/Ways';
import { diaryPath, diaryQuery, mealTitle, useDiaryParams } from '../diary/diaryParams';
import { MealChoice } from '../diary/MealChoice';
import { foodRowClass } from '../search/FoodRows';
import { useAddSet, useSets } from './useAddSet';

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
        done: true,
        text: `Удалён набор: ${set.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreSet(db, removed),
      });
    }
  }

  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle title="Наборы" />
      {sets && sets.length > 0 && (
        <>
          <MealChoice
            value={meal}
            onChange={(m) => void navigate(`/sets${diaryQuery(date, m)}`, { replace: true })}
          />
          <Panel>
            <PanelStrip title={`Нажмите «+», запишется в ${mealTitle(meal).toLowerCase()}`} />
            <ul className="divide-border divide-y">
              {sets.map((s) => (
                <li key={s.id}>
                  <SwipeRow label={s.name} onDelete={() => void remove(s)}>
                    <div className="flex items-center pr-2">
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/set/${encodeURIComponent(s.id)}/edit${diaryQuery(date, meal)}`}
                          className={foodRowClass}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="text-body line-clamp-2 leading-snug font-medium">
                              {s.name}
                            </span>
                            <span className="text-muted text-note block truncate">
                              {s.items.map((i) => i.snapshot.name.toLowerCase()).join(', ')}
                            </span>
                          </span>
                          <b className="shrink-0 text-base font-semibold">
                            {formatGrouped(setKcal(s.items) ?? 0)}
                            <span className="sr-only"> ккал</span>
                          </b>
                        </Link>
                      </div>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="shrink-0"
                        disabled={busy}
                        aria-label={`Добавить набор: ${s.name}`}
                        onClick={() => void add(s)}
                      >
                        <Plus className="text-accent size-5" aria-hidden="true" />
                      </Button>
                    </div>
                  </SwipeRow>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
      {sets?.length === 0 && (
        <Ways
          title="Наборов пока нет"
          ways={[
            {
              icon: BookOpenText,
              tint: 'dinner',
              title: 'Собрать из записанного приёма',
              note: 'в дневнике нажмите на его название, затем «Сохранить как набор»',
              to: diaryPath(date),
            },
            {
              icon: Layers,
              tint: 'dinner',
              title: 'Новый набор',
              note: 'несколько продуктов, которые записываются одним нажатием',
              to: `/set/new${diaryQuery(date, meal)}`,
            },
          ]}
        />
      )}
      {sets && sets.length > 0 && (
        <WideButton to={`/set/new${diaryQuery(date, meal)}`}>Новый набор</WideButton>
      )}
    </section>
  );
}

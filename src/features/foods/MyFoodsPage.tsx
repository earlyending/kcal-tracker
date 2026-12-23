import { useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import { db } from '../../lib/db/db';
import type { Food } from '../../lib/db/types';
import { searchFoods } from '../../lib/foods/search';
import { ButtonLink, WideButton } from '../../ui/button';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { SearchField } from '../../ui/SearchField';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { FoodRow } from '../search/FoodRows';
import { useFoods } from './useFoods';

export function MyFoodsPage() {
  const { date, meal } = useDiaryParams();
  const foods = useFoods();
  const toast = useToast();

  async function remove(food: Food) {
    await db.foods.delete(food.id);
    toast({
      text: `Удалён: ${food.name}`,
      actionLabel: 'Отменить',
      onAction: () => void db.foods.put(food),
    });
  }
  const [query, setQuery] = useState('');
  const own = useMemo(() => (foods ?? []).filter((f) => f.source === 'custom'), [foods]);
  const list = useMemo(
    () =>
      query.trim()
        ? searchFoods(own, query, 500)
        : [...own].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [own, query],
  );

  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle title="Мои продукты" />
      <WideButton to={`/food/new${diaryQuery(date, meal)}`}>Новый продукт</WideButton>
      {own.length > 5 && (
        <SearchField
          label="Поиск в моих продуктах"
          placeholder="Название или магазин"
          value={query}
          onChange={setQuery}
        />
      )}
      {foods !== undefined && own.length === 0 && (
        <EmptyPanel>
          Пока пусто. Добавьте блюдо из магазина: название вручную, а КБЖУ скриншотом.
        </EmptyPanel>
      )}
      {own.length > 0 && list.length === 0 && (
        <EmptyPanel>Среди своих продуктов такого нет. Попробуйте короче.</EmptyPanel>
      )}
      {list.length > 0 && (
        <Panel>
          <PanelStrip
            title={query.trim() ? `Найдено: ${list.length}` : `Всего: ${list.length}`}
            hint="ккал на 100 г"
          />
          <ul className="divide-border divide-y">
            {list.map((f) => (
              <li key={f.id}>
                <SwipeRow label={f.name} onDelete={() => void remove(f)}>
                  <div className="flex items-center pr-1">
                    <div className="min-w-0 flex-1">
                      <FoodRow
                        food={f}
                        query={diaryQuery(date, meal)}
                        note={f.brand}
                        aside={null}
                      />
                    </div>
                    <ButtonLink
                      to={`/food/${encodeURIComponent(f.id)}/edit`}
                      variant="ghost"
                      size="icon"
                      className="-ml-2 shrink-0"
                      aria-label={`Изменить: ${f.name}`}
                    >
                      <Pencil className="text-axis size-[18px]" aria-hidden="true" />
                    </ButtonLink>
                  </div>
                </SwipeRow>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </section>
  );
}

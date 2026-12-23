import { useMemo, useState } from 'react';
import { PackagePlus, Pencil, ScanBarcode } from 'lucide-react';
import { db } from '../../lib/db/db';
import type { Food } from '../../lib/db/types';
import { nameFromQuery, searchFoods } from '../../lib/foods/search';
import { ButtonLink, WideButton } from '../../ui/button';
import { Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { SearchField } from '../../ui/SearchField';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { Ways } from '../../ui/Ways';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { FoodRow } from '../search/FoodRows';
import { useFoods } from './useFoods';

export function MyFoodsPage() {
  const { date, meal } = useDiaryParams();
  const here = diaryQuery(date, meal);
  const foods = useFoods();
  const toast = useToast();

  async function remove(food: Food) {
    await db.foods.delete(food.id);
    toast({
      done: true,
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
      {own.length > 0 && <WideButton to={`/food/new${here}`}>Новый продукт</WideButton>}
      {own.length > 5 && (
        <SearchField
          label="Поиск в моих продуктах"
          placeholder="Название или магазин"
          value={query}
          onChange={setQuery}
        />
      )}
      {foods !== undefined && own.length === 0 && (
        <Ways
          title="Своих продуктов пока нет"
          ways={[
            {
              icon: PackagePlus,
              tint: 'water',
              title: 'Новый продукт',
              note: 'КБЖУ вручную или по скриншоту из приложения магазина',
              to: `/food/new${here}`,
            },
            {
              icon: ScanBarcode,
              tint: 'accent',
              title: 'Сканировать штрихкод',
              note: 'данные найдутся в Open Food Facts, нужна сеть',
              to: `/scan${here}`,
            },
          ]}
        />
      )}
      {own.length > 0 && list.length === 0 && (
        <Ways
          title="Среди своих такого нет"
          ways={[
            {
              icon: PackagePlus,
              tint: 'water',
              title: 'Создать свой продукт',
              note: 'название уже вписано',
              to: `/food/new${here}`,
              state: { name: nameFromQuery(query) },
            },
          ]}
        />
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
                      <FoodRow food={f} query={here} note={f.brand} aside={null} />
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

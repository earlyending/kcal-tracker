import { useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { formatDayTitle } from '../../lib/date';
import type { Food, Meal } from '../../lib/db/types';
import { favoriteFoods, recentFoods, searchFoods } from '../../lib/foods/search';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, mealTitle, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useFoods } from '../foods/useFoods';

const SOURCE_LABEL: Record<Food['source'], string> = {
  local: 'USDA',
  off: 'Open Food Facts',
  usda: 'USDA',
  custom: 'своё',
  recipe: 'рецепт',
};

function FoodRow({ food, date, meal }: { food: Food; date: string; meal: Meal }) {
  return (
    <li>
      <Link
        to={`/food/${encodeURIComponent(food.id)}${diaryQuery(date, meal)}`}
        className="border-border flex min-h-14 items-center gap-3 border-t py-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate">
            {food.favorite && (
              <span aria-label="в избранном" className="text-accent mr-1">
                ★
              </span>
            )}
            {food.name}
          </span>
          <span className="text-muted block text-xs">
            {food.brand ? `${food.brand} · ` : ''}
            {SOURCE_LABEL[food.source]}
          </span>
        </span>
        <span className="text-muted shrink-0 text-sm tabular-nums">
          {fmtKcal(food.per100g.kcal)} ккал/100 г
        </span>
      </Link>
    </li>
  );
}

function Section({
  title,
  foods,
  date,
  meal,
}: {
  title: string;
  foods: Food[];
  date: string;
  meal: Meal;
}) {
  if (foods.length === 0) return null;
  return (
    <section className="mb-4">
      <h2 className="text-muted mb-1 text-sm font-semibold">{title}</h2>
      <ul>
        {foods.map((f) => (
          <FoodRow key={f.id} food={f} date={date} meal={meal} />
        ))}
      </ul>
    </section>
  );
}

export function SearchPage() {
  const { date, meal, today } = useDiaryParams();
  const foods = useFoods();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);

  const results = useMemo(() => (foods ? searchFoods(foods, deferred) : []), [foods, deferred]);
  const favorites = useMemo(() => (foods ? favoriteFoods(foods) : []), [foods]);
  const recent = useMemo(() => (foods ? recentFoods(foods) : []), [foods]);
  const hasQuery = deferred.trim().length > 0;

  return (
    <section>
      <PageTitle>Добавить</PageTitle>
      <p className="text-muted mb-3 text-sm">
        {mealTitle(meal)} · {formatDayTitle(date, today)}
      </p>
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label="Поиск продукта"
        placeholder="Поиск: гречка, яйцо, молоко…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="bg-surface-2 border-border mb-3 min-h-12 w-full rounded-xl border px-3"
      />
      <Link
        to={`/quick${diaryQuery(date, meal)}`}
        className="text-accent mb-4 inline-block py-1 text-sm"
      >
        + Быстрая запись: только калории
      </Link>

      {foods === undefined && <p className="text-muted">Загрузка…</p>}
      {foods?.length === 0 && (
        <p className="text-muted">База продуктов загружается при первом запуске, подождите…</p>
      )}

      {hasQuery ? (
        results.length > 0 ? (
          <Section title={`Найдено: ${results.length}`} foods={results} date={date} meal={meal} />
        ) : (
          <p className="text-muted">
            Ничего не нашлось. Попробуйте короче («греч») или другое слово. Магазинные товары и
            сканер появятся в следующем обновлении.
          </p>
        )
      ) : (
        <>
          <Section title="Избранное" foods={favorites} date={date} meal={meal} />
          <Section title="Недавние" foods={recent} date={date} meal={meal} />
          {favorites.length === 0 && recent.length === 0 && foods && foods.length > 0 && (
            <p className="text-muted text-sm">
              В базе {foods.length} продуктов. Начните вводить название.
            </p>
          )}
        </>
      )}
    </section>
  );
}

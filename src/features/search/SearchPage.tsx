import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import type { OffProduct } from '../../lib/foods/off';
import { offProductToFood, saveOffFood, searchOffFoods } from '../../lib/foods/offFoods';
import type { CustomFoodPrefill } from '../foods/CustomFoodPage';
import { formatDayTitle } from '../../lib/date';
import type { Food, Meal } from '../../lib/db/types';
import { favoriteFoods, recentFoods, searchFoods } from '../../lib/foods/search';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, mealTitle, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useFoods } from '../foods/useFoods';
import { SetRow } from '../sets/SetsPage';
import { useAddSet, useSets } from '../sets/useAddSet';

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

type OffState =
  | { status: 'idle' }
  | { status: 'loading'; query: string }
  | { status: 'done'; query: string; products: OffProduct[]; total: number }
  | { status: 'error'; query: string; message: string };

function OffResults({ state, date, meal }: { state: OffState; date: string; meal: Meal }) {
  const navigate = useNavigate();
  if (state.status === 'idle') return null;
  if (state.status === 'loading') {
    return (
      <p className="text-muted my-3" role="status">
        Ищу в Open Food Facts…
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <p role="alert" className="text-danger my-3">
        {state.message}
      </p>
    );
  }
  async function open(p: OffProduct) {
    const food = offProductToFood(p);
    if (food) {
      const saved = await saveOffFood(db, food);
      void navigate(`/food/${encodeURIComponent(saved.id)}${diaryQuery(date, meal)}`);
    } else {
      const prefill: CustomFoodPrefill = {
        per100g: p.per100g,
        ...(p.name ? { name: p.name } : {}),
        ...(p.brand ? { brand: p.brand } : {}),
      };
      void navigate(`/food/new${diaryQuery(date, meal)}&barcode=${p.code}`, { state: prefill });
    }
  }
  return (
    <section className="mb-4">
      <h2 className="text-muted mb-1 text-sm font-semibold">
        Open Food Facts:{' '}
        {state.products.length === 0
          ? 'ничего не нашлось'
          : `показано ${state.products.length} из ${state.total}`}
      </h2>
      <ul>
        {state.products.map((p) => (
          <li key={p.code}>
            <button
              type="button"
              onClick={() => void open(p)}
              className="border-border flex min-h-14 w-full items-center gap-3 border-t py-2 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{p.name ?? `Товар ${p.code}`}</span>
                <span className="text-muted block text-xs">
                  {p.brand ? `${p.brand} · ` : ''}Open Food Facts
                </span>
              </span>
              <span className="text-muted shrink-0 text-sm tabular-nums">
                {p.per100g.kcal === undefined
                  ? 'нет калорий'
                  : `${fmtKcal(p.per100g.kcal)} ккал/100 г`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-muted mt-2 text-xs">Данные о продуктах: Open Food Facts (ODbL)</p>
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
  const [off, setOff] = useState<OffState>({ status: 'idle' });
  const sets = useSets();
  const addSet = useAddSet(date, meal);

  async function searchOnline() {
    const q = query.trim();
    if (!q) return;
    setOff({ status: 'loading', query: q });
    const r = await searchOffFoods(q);
    if (r.kind === 'ok') setOff({ status: 'done', query: q, products: r.products, total: r.total });
    else if (r.kind === 'rate_limited')
      setOff({ status: 'error', query: q, message: 'Слишком много запросов. Подождите минуту.' });
    else setOff({ status: 'error', query: q, message: r.message });
  }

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
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Link
          to={`/scan${diaryQuery(date, meal)}`}
          className="bg-accent flex min-h-12 items-center justify-center rounded-xl font-semibold text-white"
        >
          Сканировать
        </Link>
        <Link
          to={`/food/new${diaryQuery(date, meal)}`}
          className="border-border flex min-h-12 items-center justify-center rounded-xl border"
        >
          + Свой продукт
        </Link>
      </div>
      <Link
        to={`/quick${diaryQuery(date, meal)}`}
        className="text-accent mb-4 inline-block py-1 text-sm"
      >
        + Быстрая запись: только калории
      </Link>
      <Link
        to={`/foods${diaryQuery(date, meal)}`}
        className="text-accent mb-4 ml-4 inline-block py-1 text-sm"
      >
        Мои продукты
      </Link>
      <Link
        to={`/recipes${diaryQuery(date, meal)}`}
        className="text-accent mb-4 ml-4 inline-block py-1 text-sm"
      >
        Рецепты
      </Link>
      <Link
        to={`/sets${diaryQuery(date, meal)}`}
        className="text-accent mb-4 ml-4 inline-block py-1 text-sm"
      >
        Наборы
      </Link>

      {foods === undefined && <p className="text-muted">Загрузка…</p>}
      {foods?.length === 0 && (
        <p className="text-muted">База продуктов загружается при первом запуске, подождите…</p>
      )}

      {hasQuery ? (
        <>
          {results.length > 0 ? (
            <Section title={`Найдено: ${results.length}`} foods={results} date={date} meal={meal} />
          ) : (
            <p className="text-muted mb-3">
              На телефоне ничего не нашлось. Попробуйте короче («греч») или поищите в интернете.
            </p>
          )}
          {off.status !== 'idle' && off.query === query.trim() ? (
            <OffResults state={off} date={date} meal={meal} />
          ) : (
            <button
              type="button"
              onClick={() => void searchOnline()}
              className="border-border text-accent mb-4 min-h-12 w-full rounded-xl border"
            >
              Искать «{query.trim()}» в Open Food Facts
            </button>
          )}
        </>
      ) : (
        <>
          {sets && sets.length > 0 && (
            <div className="mb-4">
              <h2 className="text-muted mb-1 text-sm font-semibold">Наборы</h2>
              <ul>
                {sets.slice(0, 3).map((s) => (
                  <li key={s.id} className="border-border border-t">
                    <SetRow
                      set={s}
                      date={date}
                      meal={meal}
                      busy={addSet.busy}
                      onAdd={(x) => void addSet.add(x)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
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

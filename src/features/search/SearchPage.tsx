import { useDeferredValue, useMemo, useState } from 'react';
import {
  ChevronRight,
  CookingPot,
  Globe,
  Leaf,
  Layers,
  Package,
  PencilLine,
  ScanBarcode,
  Search,
  Star,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { ButtonLink } from '../../ui/button';
import { buttonVariants, inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { IconTile } from '../../ui/IconTile';
import type { Tone } from '../../ui/tones';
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
import { UsualFoods } from './UsualFoods';
import { useAddSet, useSets } from '../sets/useAddSet';

const SOURCE_LABEL: Record<Food['source'], string> = {
  local: 'USDA',
  off: 'Open Food Facts',
  usda: 'USDA',
  custom: 'своё',
  recipe: 'рецепт',
};

const SOURCE_ICON: Record<Food['source'], LucideIcon> = {
  local: Leaf,
  usda: Leaf,
  off: ScanBarcode,
  custom: PencilLine,
  recipe: CookingPot,
};

const SOURCE_TONE: Record<Food['source'], Tone> = {
  local: 'emerald',
  usda: 'emerald',
  off: 'sky',
  custom: 'violet',
  recipe: 'orange',
};

function SourceIcon({ source }: { source: Food['source'] }) {
  return <IconTile icon={SOURCE_ICON[source]} tone={SOURCE_TONE[source]} />;
}

function FoodRow({ food, date, meal }: { food: Food; date: string; meal: Meal }) {
  return (
    <li>
      <Link
        to={`/food/${encodeURIComponent(food.id)}${diaryQuery(date, meal)}`}
        className="flex min-h-14 items-center gap-3 border-t border-border py-2 transition-opacity active:opacity-60"
      >
        <SourceIcon source={food.source} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate text-[15px]">
            {food.favorite && (
              <Star
                aria-label="в избранном"
                className="size-3.5 shrink-0 fill-warning text-warning"
              />
            )}
            <span className="truncate">{food.name}</span>
          </span>
          <span className="text-muted block text-xs">
            {food.brand ? `${food.brand} · ` : ''}
            {SOURCE_LABEL[food.source]}
          </span>
        </span>
        <span className="shrink-0 text-right text-sm tabular-nums">
          {fmtKcal(food.per100g.kcal)}
          <span className="text-muted block text-[11px]">ккал/100 г</span>
        </span>
        <ChevronRight className="text-muted/60 size-4 shrink-0" aria-hidden="true" />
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
      <h2 className="text-muted mb-1.5 px-1 text-sm font-medium">{title}</h2>
      <ul className="surface-card overflow-hidden rounded-xl px-4 [&>li:first-child>*]:border-t-0">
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
      <h2 className="text-muted mb-1.5 px-1 text-sm font-medium">
        Open Food Facts:{' '}
        {state.products.length === 0
          ? 'ничего не нашлось'
          : `показано ${state.products.length} из ${state.total}`}
      </h2>
      <ul className="surface-card rounded-xl px-4 [&>li:first-child>*]:border-t-0">
        {state.products.map((p) => (
          <li key={p.code}>
            <button
              type="button"
              onClick={() => void open(p)}
              className="flex min-h-14 w-full items-center gap-3 border-t border-border py-2 text-left"
            >
              <SourceIcon source="off" />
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
      <p className="text-muted -mt-3 mb-3 text-sm">
        {mealTitle(meal)} · {formatDayTitle(date, today)}
      </p>
      <div className="relative mb-3">
        <Search
          className="text-muted pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Поиск продукта"
          placeholder="Поиск: гречка, яйцо, молоко…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(inputClass(), 'pl-11')}
        />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <ButtonLink
          to={`/scan${diaryQuery(date, meal)}`}
          size="lg"
          className="narrow:px-2 narrow:text-sm"
        >
          <ScanBarcode className="size-5" aria-hidden="true" />
          Сканировать
        </ButtonLink>
        <ButtonLink
          to={`/food/new${diaryQuery(date, meal)}`}
          size="lg"
          variant="outline"
          className="narrow:px-2 narrow:text-sm"
        >
          <PencilLine className="size-5" aria-hidden="true" />
          Свой продукт
        </ButtonLink>
      </div>
      <nav aria-label="Ещё способы добавить" className="mb-5 grid grid-cols-2 gap-2">
        {[
          { to: '/quick', label: 'Быстрая запись', icon: Zap, tone: 'amber' },
          { to: '/recipes', label: 'Рецепты', icon: CookingPot, tone: 'orange' },
          { to: '/sets', label: 'Наборы', icon: Layers, tone: 'violet' },
          { to: '/foods', label: 'Мои продукты', icon: Package, tone: 'sky' },
        ].map(({ to, label, icon, tone }) => (
          <Link
            key={to}
            to={`${to}${diaryQuery(date, meal)}`}
            className="surface-card active:bg-surface-2 flex min-h-14 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors"
          >
            <IconTile icon={icon} tone={tone as Tone} size="sm" />
            {label}
          </Link>
        ))}
      </nav>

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
              className={cn(
                buttonVariants({ variant: 'outline', size: 'lg', block: true }),
                'mb-4',
              )}
            >
              <Globe className="size-4" aria-hidden="true" />
              Искать «{query.trim()}» в Open Food Facts
            </button>
          )}
        </>
      ) : (
        <>
          {foods && <UsualFoods foods={foods} date={date} meal={meal} />}
          {sets && sets.length > 0 && (
            <div className="mb-4">
              <h2 className="text-muted mb-1.5 px-1 text-sm font-medium">Наборы</h2>
              <ul className="surface-card rounded-xl px-4 [&>li:first-child]:border-t-0">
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

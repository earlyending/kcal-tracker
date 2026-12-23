import { useDeferredValue, useMemo, useState } from 'react';
import {
  CalendarDays,
  CookingPot,
  History,
  Layers,
  Package,
  ScanBarcode,
  Search,
  Star,
  Zap,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { formatDayTitle, formatLongDate } from '../../lib/date';
import type { Meal } from '../../lib/db/types';
import { searchOffFoods } from '../../lib/foods/offFoods';
import { favoriteFoods, recentFoods, searchFoods } from '../../lib/foods/search';
import { ButtonLink } from '../../ui/button';
import { ChoiceCells } from '../../ui/Cells';
import { Fold } from '../../ui/Fold';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { tintColor } from '../../ui/tint';
import { diaryQuery, mealTitle, useDiaryParams } from '../diary/diaryParams';
import { MEAL_ICONS, MEAL_ORDER } from '../diary/meals';
import { useFoods } from '../foods/useFoods';
import { FoodRows } from './FoodRows';
import { OffResults, type OffState } from './OffResults';
import { UsualPanel } from './UsualPanel';

const MEAL_OPTIONS = MEAL_ORDER.map((value) => ({
  value,
  title: mealTitle(value),
  icon: MEAL_ICONS[value],
  tint: value,
}));

const WAYS = [
  { to: '/quick', label: 'Быстрая запись', icon: Zap, tint: 'breakfast' },
  { to: '/sets', label: 'Наборы', icon: Layers, tint: 'dinner' },
  { to: '/recipes', label: 'Рецепты', icon: CookingPot, tint: 'lunch' },
  { to: '/foods', label: 'Мои продукты', icon: Package, tint: 'water' },
] as const;

/** The calendar button: the date field of the phone lies over it, invisible. */
function DayPicker({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  return (
    <label className="text-muted active:bg-pressed focus-within:ring-accent relative flex size-11 items-center justify-center rounded-full focus-within:ring-2">
      <CalendarDays className="size-[22px]" aria-hidden="true" />
      <input
        type="date"
        aria-label="Записать за другой день"
        value={date}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // the phone opens it by itself
          }
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}

export function SearchPage() {
  const navigate = useNavigate();
  const { date, meal, today } = useDiaryParams();
  const foods = useFoods();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [off, setOff] = useState<OffState>({ status: 'idle' });

  const results = useMemo(() => (foods ? searchFoods(foods, deferred) : []), [foods, deferred]);
  const favorites = useMemo(() => (foods ? favoriteFoods(foods) : []), [foods]);
  const recent = useMemo(() => (foods ? recentFoods(foods) : []), [foods]);
  const hasQuery = deferred.trim().length > 0;
  const here = diaryQuery(date, meal);

  const go = (d: string, m: Meal) => void navigate(`/add${diaryQuery(d, m)}`, { replace: true });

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

  const dayTitle = formatDayTitle(date, today);
  const longDate = formatLongDate(date, today);

  return (
    <section className="flex flex-col gap-2.5">
      <ScreenTitle
        title="Добавить"
        date={
          dayTitle === longDate ? (
            longDate
          ) : (
            <>
              <span className="narrow:hidden">{dayTitle.toLowerCase()}, </span>
              {longDate}
            </>
          )
        }
        aside={<DayPicker date={date} onChange={(d) => go(d, meal)} />}
      />
      <ChoiceCells
        label="Приём пищи"
        value={meal}
        options={MEAL_OPTIONS}
        onChange={(m) => go(date, m)}
      />
      <div className="border-edge bg-surface focus-within:border-accent flex h-12 items-center gap-2.5 rounded-full border pr-0.5 pl-4">
        <Search className="text-muted size-5 shrink-0" aria-hidden="true" />
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Поиск продукта"
          placeholder="Гречка, яйцо, молоко"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="placeholder:text-muted h-full min-w-0 flex-1 bg-transparent text-base outline-none!"
        />
        <ButtonLink
          to={`/scan${here}`}
          variant="ghost"
          size="icon"
          aria-label="Сканировать штрихкод"
        >
          <ScanBarcode className="text-accent size-[22px]" aria-hidden="true" />
        </ButtonLink>
      </div>

      {foods === undefined && <p className="text-muted text-body px-1">Загрузка…</p>}
      {foods?.length === 0 && (
        <p className="text-muted text-body px-1">
          База продуктов загружается при первом запуске, подождите…
        </p>
      )}

      {hasQuery ? (
        <>
          {results.length > 0 ? (
            <Panel>
              <PanelStrip title={`Найдено: ${results.length}`} hint="ккал на 100 г" />
              <FoodRows foods={results} date={date} meal={meal} />
            </Panel>
          ) : (
            <EmptyPanel>
              На телефоне ничего не нашлось. Попробуйте короче («греч») или поищите в интернете.
            </EmptyPanel>
          )}
          {off.status !== 'idle' && off.query === query.trim() ? (
            <OffResults state={off} date={date} meal={meal} />
          ) : (
            <Pill
              onClick={() => void searchOnline()}
              label={`Искать «${query.trim()}» в Open Food Facts`}
            >
              Искать в Open Food Facts
            </Pill>
          )}
          <Pill to={`/food/new${here}`}>Создать свой продукт</Pill>
        </>
      ) : (
        <>
          {foods && (
            <UsualPanel
              key={`${date}-${meal}`}
              foods={foods}
              date={date}
              meal={meal}
              today={today}
            />
          )}
          <nav
            aria-label="Ещё способы добавить"
            className="panel surface-card bg-border grid grid-cols-2 gap-px overflow-clip rounded-xl"
          >
            {WAYS.map(({ to, label, icon: Icon, tint }) => (
              <Link
                key={to}
                to={`${to}${here}`}
                className="bg-surface active:bg-pressed text-body narrow:gap-2 narrow:px-2.5 narrow:text-sm flex min-h-[46px] items-center gap-3 px-3.5 font-medium whitespace-nowrap transition-colors duration-150"
              >
                <Icon
                  className="size-5 shrink-0"
                  style={{ color: tintColor(tint) }}
                  aria-hidden="true"
                />
                {label}
              </Link>
            ))}
          </nav>
          {(favorites.length > 0 || recent.length > 0) && (
            <Panel lines>
              {favorites.length > 0 && (
                <Fold icon={Star} title="Избранное" hint={String(favorites.length)}>
                  <div className="-mx-3.5 -mt-2.5 -mb-3">
                    <FoodRows foods={favorites} date={date} meal={meal} />
                  </div>
                </Fold>
              )}
              {recent.length > 0 && (
                <Fold icon={History} title="Недавние" hint={String(recent.length)}>
                  <div className="-mx-3.5 -mt-2.5 -mb-3">
                    <FoodRows foods={recent} date={date} meal={meal} />
                  </div>
                </Fold>
              )}
            </Panel>
          )}
          {favorites.length === 0 && recent.length === 0 && foods && foods.length > 0 && (
            <p className="text-muted px-1 text-sm">
              В базе {foods.length} продуктов. Начните вводить название.
            </p>
          )}
        </>
      )}
    </section>
  );
}

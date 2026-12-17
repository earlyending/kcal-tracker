import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import type { Food } from '../../lib/db/types';
import { searchFoods } from '../../lib/foods/search';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useFoods } from './useFoods';

export function MyFoodsPage() {
  const navigate = useNavigate();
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
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <PageTitle>Мои продукты</PageTitle>
      <Link
        to={`/food/new${diaryQuery(date, meal)}`}
        className="bg-accent mb-3 flex min-h-12 items-center justify-center rounded-xl font-semibold text-white"
      >
        + Новый продукт
      </Link>
      {own.length > 5 && (
        <input
          type="search"
          aria-label="Поиск в моих продуктах"
          placeholder="Поиск: название или магазин"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="bg-surface-2 border-border mb-3 min-h-12 w-full rounded-xl border px-3"
        />
      )}
      {foods !== undefined && own.length === 0 && (
        <p className="text-muted text-sm">
          Пока пусто. Добавьте блюдо из магазина: название вручную, а КБЖУ — скриншотом.
        </p>
      )}
      <ul>
        {list.map((f) => (
          <li key={f.id} className="border-border border-t">
            <SwipeRow label={f.name} background="bg-bg" onDelete={() => void remove(f)}>
              <div className="flex min-h-14 items-center gap-2">
                <Link
                  to={`/food/${encodeURIComponent(f.id)}${diaryQuery(date, meal)}`}
                  className="min-w-0 flex-1 py-2"
                >
                  <span className="block truncate">{f.name}</span>
                  <span className="text-muted block text-xs">
                    {f.brand ? `${f.brand} · ` : ''}
                    {fmtKcal(f.per100g.kcal)} ккал/100 г
                  </span>
                </Link>
                <Link
                  to={`/food/${encodeURIComponent(f.id)}/edit`}
                  className="text-accent flex min-h-11 items-center px-2 text-sm"
                  aria-label={`Изменить: ${f.name}`}
                >
                  Изменить
                </Link>
              </div>
            </SwipeRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

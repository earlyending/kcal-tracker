import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '../../ui/button';
import { buttonVariants, inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { db } from '../../lib/db/db';
import type { Food } from '../../lib/db/types';
import { searchFoods } from '../../lib/foods/search';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useFoods } from './useFoods';
import { BackButton } from '../../ui/BackButton';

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
    <div>
      <BackButton />
      <PageTitle>Мои продукты</PageTitle>
      <ButtonLink to={`/food/new${diaryQuery(date, meal)}`} size="lg" block className="mb-3">
        <Plus aria-hidden="true" />
        Новый продукт
      </ButtonLink>
      {own.length > 5 && (
        <input
          type="search"
          aria-label="Поиск в моих продуктах"
          placeholder="Поиск: название или магазин"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(inputClass(), 'mb-3')}
        />
      )}
      {foods !== undefined && own.length === 0 && (
        <p className="text-muted text-sm">
          Пока пусто. Добавьте блюдо из магазина: название вручную, а КБЖУ — скриншотом.
        </p>
      )}
      <ul className="bg-surface border-border overflow-hidden rounded-xl border [&>li:first-child]:border-t-0">
        {list.map((f) => (
          <li key={f.id} className="border-border border-t">
            <SwipeRow label={f.name} onDelete={() => void remove(f)}>
              <div className="flex min-h-14 items-center gap-2 pr-2 pl-4">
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
                  className={buttonVariants({ variant: 'ghost', size: 'icon' })}
                  aria-label={`Изменить: ${f.name}`}
                >
                  <Pencil className="text-muted" aria-hidden="true" />
                </Link>
              </div>
            </SwipeRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

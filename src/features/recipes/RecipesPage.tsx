import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '../../ui/button';
import { db } from '../../lib/db/db';
import { deleteRecipe, restoreRecipe } from '../../lib/db/recipeRepo';
import type { Food } from '../../lib/db/types';
import { isBuiltInRecipeFood } from '../../lib/foods/builtinRecipes';
import { PageTitle } from '../../ui/Placeholder';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal } from '../diary/fmt';
import { useFoods } from '../foods/useFoods';
import { BackButton } from '../../ui/BackButton';

export function RecipesPage() {
  const toast = useToast();
  const { date, meal } = useDiaryParams();
  const foods = useFoods();
  const byName = (a: Food, b: Food) => a.name.localeCompare(b.name, 'ru');
  const recipes = useMemo(() => (foods ?? []).filter((f) => f.source === 'recipe'), [foods]);
  const own = recipes.filter((f) => !isBuiltInRecipeFood(f)).sort(byName);
  const builtIn = recipes.filter(isBuiltInRecipeFood).sort(byName);

  async function remove(food: Food) {
    if (!food.sourceId) return;
    const removed = await deleteRecipe(db, food.sourceId);
    if (removed) {
      toast({
        text: `Удалён рецепт: ${food.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreRecipe(db, removed),
      });
    }
  }

  const row = (f: Food) => (
    <Link
      to={`/food/${encodeURIComponent(f.id)}${diaryQuery(date, meal)}`}
      className="flex min-h-14 flex-col justify-center px-4 py-2"
    >
      <span className="block truncate">{f.name}</span>
      <span className="text-muted block text-xs">{fmtKcal(f.per100g.kcal)} ккал/100 г</span>
    </Link>
  );

  return (
    <div>
      <BackButton />
      <PageTitle>Рецепты</PageTitle>
      <ButtonLink to={`/recipe/new${diaryQuery(date, meal)}`} size="lg" block className="mb-5">
        <Plus aria-hidden="true" />
        Новый рецепт
      </ButtonLink>

      <h2 className="text-muted mb-1.5 px-1 text-xs font-medium tracking-wide uppercase">
        Мои рецепты
      </h2>
      {foods !== undefined && own.length === 0 && (
        <p className="text-muted mb-4 text-sm">
          Пока нет. Соберите блюдо из продуктов — КБЖУ посчитаются сами.
        </p>
      )}
      <ul className="bg-surface border-border mb-6 overflow-hidden rounded-xl border empty:hidden [&>li:first-child]:border-t-0">
        {own.map((f) => (
          <li key={f.id} className="border-border border-t">
            <SwipeRow label={f.name} onDelete={() => void remove(f)}>
              {row(f)}
            </SwipeRow>
          </li>
        ))}
      </ul>

      <h2 className="text-muted mb-1.5 px-1 text-xs font-medium tracking-wide uppercase">
        Готовые (усреднённые)
      </h2>
      <ul className="bg-surface border-border overflow-hidden rounded-xl border [&>li:first-child]:border-t-0">
        {builtIn.map((f) => (
          <li key={f.id} className="border-border border-t">
            {row(f)}
          </li>
        ))}
      </ul>
      <p className="text-muted mt-2 text-xs">
        Готовые рецепты посчитаны по данным USDA для типового состава. Ваш вариант может отличаться
        — сделайте свою копию и поправьте граммы.
      </p>
    </div>
  );
}

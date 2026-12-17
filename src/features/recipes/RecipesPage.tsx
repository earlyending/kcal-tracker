import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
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

export function RecipesPage() {
  const navigate = useNavigate();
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
      className="flex min-h-14 flex-col justify-center py-2"
    >
      <span className="block truncate">{f.name}</span>
      <span className="text-muted block text-xs">{fmtKcal(f.per100g.kcal)} ккал/100 г</span>
    </Link>
  );

  return (
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <PageTitle>Рецепты</PageTitle>
      <Link
        to={`/recipe/new${diaryQuery(date, meal)}`}
        className="bg-accent mb-4 flex min-h-12 items-center justify-center rounded-xl font-semibold text-white"
      >
        + Новый рецепт
      </Link>

      <h2 className="text-muted mb-1 text-sm font-semibold">Мои рецепты</h2>
      {foods !== undefined && own.length === 0 && (
        <p className="text-muted mb-4 text-sm">
          Пока нет. Соберите блюдо из продуктов — КБЖУ посчитаются сами.
        </p>
      )}
      <ul className="mb-6">
        {own.map((f) => (
          <li key={f.id} className="border-border border-t">
            <SwipeRow label={f.name} background="bg-bg" onDelete={() => void remove(f)}>
              {row(f)}
            </SwipeRow>
          </li>
        ))}
      </ul>

      <h2 className="text-muted mb-1 text-sm font-semibold">Готовые (усреднённые)</h2>
      <ul>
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

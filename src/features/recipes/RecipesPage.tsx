import { CookingPot } from 'lucide-react';
import { useMemo } from 'react';
import { db } from '../../lib/db/db';
import { deleteRecipe, restoreRecipe } from '../../lib/db/recipeRepo';
import type { Food } from '../../lib/db/types';
import { isBuiltInRecipeFood } from '../../lib/foods/builtinRecipes';
import { WideButton } from '../../ui/button';
import { Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { Ways } from '../../ui/Ways';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { useFoods } from '../foods/useFoods';
import { FoodRow } from '../search/FoodRows';

export function RecipesPage() {
  const toast = useToast();
  const { date, meal } = useDiaryParams();
  const foods = useFoods();
  const here = diaryQuery(date, meal);
  const byName = (a: Food, b: Food) => a.name.localeCompare(b.name, 'ru');
  const recipes = useMemo(() => (foods ?? []).filter((f) => f.source === 'recipe'), [foods]);
  const own = recipes.filter((f) => !isBuiltInRecipeFood(f)).sort(byName);
  const builtIn = recipes.filter(isBuiltInRecipeFood).sort(byName);

  async function remove(food: Food) {
    if (!food.sourceId) return;
    const removed = await deleteRecipe(db, food.sourceId);
    if (removed) {
      toast({
        done: true,
        text: `Удалён рецепт: ${food.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreRecipe(db, removed),
      });
    }
  }

  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle title="Рецепты" />
      {own.length > 0 && <WideButton to={`/recipe/new${here}`}>Новый рецепт</WideButton>}
      {foods !== undefined && own.length === 0 && (
        <Ways
          title="Своих рецептов пока нет"
          ways={[
            {
              icon: CookingPot,
              tint: 'lunch',
              title: 'Новый рецепт',
              note: 'соберите блюдо из продуктов, КБЖУ посчитаются сами',
              to: `/recipe/new${here}`,
            },
          ]}
        />
      )}
      {own.length > 0 && (
        <Panel>
          <PanelStrip title="Мои рецепты" hint="ккал на 100 г" />
          <ul className="divide-border divide-y">
            {own.map((f) => (
              <li key={f.id}>
                <SwipeRow label={f.name} onDelete={() => void remove(f)}>
                  <FoodRow food={f} query={here} />
                </SwipeRow>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {builtIn.length > 0 && (
        <>
          <Panel>
            <PanelStrip title="Готовые" note="усреднённые" hint="ккал на 100 г" />
            <ul className="divide-border divide-y">
              {builtIn.map((f) => (
                <li key={f.id}>
                  <FoodRow food={f} query={here} />
                </li>
              ))}
            </ul>
          </Panel>
          <p className="text-muted text-note px-1 text-pretty">
            Готовые рецепты посчитаны по данным USDA для типового состава. Ваш вариант может
            отличаться: сделайте свою копию и поправьте граммы.
          </p>
        </>
      )}
    </section>
  );
}

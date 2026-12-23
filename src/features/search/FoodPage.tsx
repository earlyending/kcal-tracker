import { useLiveQuery } from 'dexie-react-hooks';
import { CopyPlus, Pencil, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { db } from '../../lib/db/db';
import { addFoodEntry, entriesForDay, setFavorite } from '../../lib/db/diaryRepo';
import { deleteRecipe, restoreRecipe } from '../../lib/db/recipeRepo';
import type { Food } from '../../lib/db/types';
import { isBuiltInRecipeFood } from '../../lib/foods/builtinRecipes';
import { formatNum, parseDecimal } from '../../lib/format';
import {
  gramsFromMl,
  gramsFromServings,
  qualityFlag,
  scaleNutrients,
  sumEntries,
} from '../../lib/nutrition/entries';
import { Button, WideButton } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { Segmented, Warning } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { FormFoot } from '../../ui/FormFoot';
import { LowLine } from '../../ui/Line';
import { Menu, MenuItem, MenuLink, MenuSeparator } from '../../ui/menu';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { useToast } from '../../ui/Toast';
import { revealFirstError } from '../../ui/scroll';
import { useOnce } from '../../ui/useOnce';
import { AmountRow, MacroTrio, type AmountUnit } from '../diary/amountParts';
import { AfterThis } from '../diary/AfterThis';
import { DayNote } from '../diary/DayNote';
import { diaryPath, diaryQuery, useDiaryParams, writeLabel } from '../diary/diaryParams';
import { MealChoice } from '../diary/MealChoice';
import { NutrientRow } from '../diary/nutrientsView';
import { useFood } from '../foods/useFoods';
import { useDayNorms } from '../health/useDayNorms';

type Unit = 'g' | 'serving' | 'ml';

export function FoodPage() {
  const { id } = useParams();
  const food = useFood(id);
  if (food === undefined) return null;
  if (food === null) {
    return (
      <>
        <InnerTitle from="Добавить" to="/add" title="Продукт" />
        <EmptyPanel>Продукт не найден. Возможно, он удалён.</EmptyPanel>
      </>
    );
  }
  return <FoodCard food={food} />;
}

const MICRO_LABELS: [string, string, string][] = [
  ['potassium_mg', 'Калий', 'мг'],
  ['calcium_mg', 'Кальций', 'мг'],
  ['magnesium_mg', 'Магний', 'мг'],
  ['iron_mg', 'Железо', 'мг'],
  ['zinc_mg', 'Цинк', 'мг'],
  ['vitA_ug', 'Витамин A', 'мкг'],
  ['vitC_mg', 'Витамин C', 'мг'],
  ['vitD_ug', 'Витамин D', 'мкг'],
  ['vitB12_ug', 'Витамин B12', 'мкг'],
];

const UNITS: Record<Unit, AmountUnit & { label: string }> = {
  g: { label: 'Сколько граммов', suffix: 'г', step: 10, stepName: '10 г' },
  ml: { label: 'Сколько мл', suffix: 'мл', step: 50, stepName: '50 мл' },
  serving: { label: 'Сколько порций', suffix: '', step: 1, stepName: '1 порцию' },
};

/** Amount input → grams + display label. Exported for tests. */
// eslint-disable-next-line react-refresh/only-export-components
export function resolveAmount(
  food: Pick<Food, 'servings' | 'densityGPerMl'>,
  unit: Unit,
  text: string,
  servingIndex: number,
): { grams: number; label?: string } {
  const value = parseDecimal(text);
  if (value === undefined || value <= 0) return { grams: 0 };
  if (unit === 'serving') {
    const s = food.servings[servingIndex];
    if (!s) return { grams: 0 };
    return {
      grams: gramsFromServings(value, s.grams),
      label: `${formatNum(value, 2)} × ${s.label}`,
    };
  }
  if (unit === 'ml')
    return { grams: gramsFromMl(value, food.densityGPerMl), label: `${formatNum(value, 0)} мл` };
  return { grams: value };
}

function FoodCard({ food }: { food: Food }) {
  const navigate = useNavigate();
  const toast = useToast();
  async function removeFood() {
    if (food.source === 'recipe' && food.sourceId) {
      const removed = await deleteRecipe(db, food.sourceId);
      void navigate(-1);
      if (removed) {
        toast({
          done: true,
          text: `Удалён рецепт: ${food.name}`,
          actionLabel: 'Отменить',
          onAction: () => void restoreRecipe(db, removed),
        });
      }
      return;
    }
    await db.foods.delete(food.id);
    void navigate(-1);
    toast({
      done: true,
      text: `Удалён: ${food.name}`,
      actionLabel: 'Отменить',
      onAction: () => void db.foods.put(food),
    });
  }
  const params = useDiaryParams();
  const [meal, setMeal] = useState(params.meal);
  const [unit, setUnit] = useState<Unit>('g');
  const [search] = useSearchParams();
  // the amount typed in «Обычно» comes along
  const brought = parseDecimal(search.get('grams') ?? '');
  const [amount, setAmount] = useState(brought && brought > 0 ? formatNum(brought) : '100');
  const [servingIndex, setServingIndex] = useState(0);
  const [error, setError] = useState<string>();

  const { grams, label } = resolveAmount(food, unit, amount, servingIndex);
  const portion = scaleNutrients(food.per100g, grams);
  const per100 = food.per100g;
  const suspicious = food.source !== 'local' && qualityFlag(per100) === 'suspicious';

  const unitOptions: { value: Unit; title: string }[] = [{ value: 'g', title: 'Граммы' }];
  if (food.servings.length > 0) unitOptions.push({ value: 'serving', title: 'Порции' });
  if (food.densityGPerMl !== undefined) unitOptions.push({ value: 'ml', title: 'мл' });

  function changeUnit(next: Unit) {
    setUnit(next);
    setAmount(next === 'serving' ? '1' : next === 'ml' ? '250' : '100');
  }

  const [busy, once] = useOnce();

  async function add() {
    if (grams <= 0) {
      setError('Укажите количество больше нуля');
      revealFirstError();
      return;
    }
    await addFoodEntry(db, {
      food,
      date: params.date,
      meal,
      grams,
      ...(label ? { amountLabel: label } : {}),
    });
    void navigate(diaryPath(params.date));
  }

  const query = diaryQuery(params.date, meal);
  const norms = useDayNorms(params.date, params.today);
  const day = useLiveQuery(async () => {
    const entries = await entriesForDay(db, params.date);
    return {
      eaten: sumEntries(entries.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams })))
        .values.kcal,
    };
  }, [params.date]);
  // together with the norms, so that nothing jumps under the finger
  if (!day || norms.status !== 'ready') return null;
  return (
    <section className="flex flex-col gap-2.5">
      <div>
        <InnerTitle
          title={food.name}
          aside={
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label={food.favorite ? 'Убрать из избранного' : 'В избранное'}
                aria-pressed={Boolean(food.favorite)}
                onClick={() => void setFavorite(db, food.id, !food.favorite)}
              >
                <Star
                  aria-hidden="true"
                  className={cn(
                    'size-5',
                    food.favorite ? 'fill-warning text-warning' : 'text-muted',
                  )}
                />
              </Button>
              <Menu label="Действия с продуктом">
                <FoodMenuItems food={food} query={query} onDelete={() => void removeFood()} />
              </Menu>
            </>
          }
        />
        {(food.brand || food.barcode) && (
          <p className="text-muted -mt-2 text-sm">
            {[food.brand, food.barcode ? `штрихкод ${food.barcode}` : undefined]
              .filter(Boolean)
              .join(', ')}
          </p>
        )}
      </div>

      {suspicious && (
        <Warning className="mb-0">
          Данные могут быть неточными: калории не сходятся с белками, жирами и углеводами.
        </Warning>
      )}

      <Panel>
        <div className="grid gap-3 px-3.5 py-3">
          {unitOptions.length > 1 && (
            <Segmented label="Единицы" value={unit} options={unitOptions} onChange={changeUnit} />
          )}
          {unit === 'serving' && (
            <select
              aria-label="Порция"
              value={servingIndex}
              onChange={(e) => setServingIndex(Number(e.target.value))}
              className={inputClass()}
            >
              {food.servings.map((s, i) => (
                <option key={s.label} value={i}>
                  {s.label} ≈ {formatNum(s.grams, 1)} г
                </option>
              ))}
            </select>
          )}
          <AmountRow
            label={UNITS[unit].label}
            unit={UNITS[unit]}
            text={amount}
            onChange={(text) => {
              setAmount(text);
              setError(undefined);
            }}
            invalid={Boolean(error)}
            kcal={portion.kcal}
          />
          {error && (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          )}
          {unit !== 'g' && grams > 0 && (
            <p className="text-muted text-sm">≈ {formatNum(grams, 0)} г</p>
          )}
          <MacroTrio n={portion} />
        </div>
        {norms.result?.ok && (
          <div className="px-3.5 pt-2.5 pb-3">
            <AfterThis
              eaten={day.eaten}
              adding={portion.kcal}
              target={norms.result.norms.values.kcal}
              meal={meal}
            />
          </div>
        )}
      </Panel>

      <MealChoice value={meal} onChange={setMeal} />

      <Panel>
        <div className="px-3.5 pt-2.5 pb-1.5">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted text-note">
                <th className="text-text pb-1.5 text-left text-sm font-semibold">
                  Пищевая ценность
                </th>
                <th className="pb-1.5 text-right font-normal">на 100 г</th>
                <th className="pb-1.5 text-right font-normal">на {formatNum(grams, 0)} г</th>
              </tr>
            </thead>
            <tbody>
              <NutrientRow
                label="Калории"
                per100={per100.kcal}
                portion={portion.kcal}
                unit="ккал"
                digits={0}
              />
              <NutrientRow
                label="Белки"
                per100={per100.protein}
                portion={portion.protein}
                unit="г"
              />
              <NutrientRow label="Жиры" per100={per100.fat} portion={portion.fat} unit="г" />
              <NutrientRow
                label="Углеводы"
                per100={per100.carbs}
                portion={portion.carbs}
                unit="г"
              />
              <NutrientRow
                label="Клетчатка"
                per100={per100.fiber}
                portion={portion.fiber}
                unit="г"
              />
              <NutrientRow label="Сахар" per100={per100.sugar} portion={portion.sugar} unit="г" />
              <NutrientRow
                label="Насыщ. жиры"
                per100={per100.satFat}
                portion={portion.satFat}
                unit="г"
              />
              <NutrientRow
                label="Соль"
                per100={per100.salt}
                portion={portion.salt}
                unit="г"
                digits={2}
              />
              {per100.alcohol !== undefined && per100.alcohol > 0 && (
                <NutrientRow
                  label="Алкоголь"
                  per100={per100.alcohol}
                  portion={portion.alcohol}
                  unit="г"
                />
              )}
            </tbody>
          </table>
        </div>
        {per100.micro && (
          <Fold title="Витамины и минералы">
            <table className="w-full text-sm">
              <tbody>
                {MICRO_LABELS.filter(([key]) => per100.micro?.[key] !== undefined).map(
                  ([key, title, u]) => (
                    <NutrientRow
                      key={key}
                      label={title}
                      per100={per100.micro?.[key]}
                      portion={portion.micro?.[key]}
                      unit={u}
                    />
                  ),
                )}
              </tbody>
            </table>
          </Fold>
        )}
        {food.source === 'recipe' && <RecipeComposition food={food} />}
      </Panel>

      <Panel lines>
        <FoodAction food={food} query={query} />
      </Panel>
      {food.source !== 'recipe' && (
        <p className="text-muted text-note px-1 text-pretty">
          {food.source === 'custom'
            ? 'Свой продукт.'
            : food.source === 'off'
              ? 'Данные о продуктах: Open Food Facts (ODbL). Их вносят пользователи, сверяйте с упаковкой.'
              : `Данные: USDA FoodData Central${food.sourceId ? `, fdcId ${food.sourceId}` : ''}.`}
        </p>
      )}

      <FormFoot>
        <DayNote date={params.date} today={params.today} className="" />
        <WideButton onClick={() => void once(add)} disabled={busy}>
          {writeLabel(meal, grams > 0 ? portion.kcal : undefined)}
        </WideButton>
      </FormFoot>
    </section>
  );
}

/** The one thing to do with the food itself: change an own one, or make a copy that can be changed. */
function FoodAction({ food, query }: { food: Food; query: string }) {
  const id = encodeURIComponent(food.source === 'recipe' ? (food.sourceId ?? '') : food.id);
  if (food.source === 'recipe' && food.sourceId) {
    return isBuiltInRecipeFood(food) ? (
      <LowLine
        icon={CopyPlus}
        title="Сделать своим рецептом"
        to={`/recipe/new${query}&from=${id}`}
      />
    ) : (
      <LowLine icon={Pencil} title="Изменить рецепт" to={`/recipe/${id}/edit`} />
    );
  }
  if (food.source === 'custom') {
    return <LowLine icon={Pencil} title="Изменить продукт" to={`/food/${id}/edit`} />;
  }
  return <LowLine icon={CopyPlus} title="Сделать свою копию" to={`/food/new${query}&from=${id}`} />;
}

/** Ingredients of a recipe, shown on its card. */
function RecipeComposition({ food }: { food: Food }) {
  const recipe = useLiveQuery(
    () => (food.sourceId ? db.recipes.get(food.sourceId) : undefined),
    [food.sourceId],
  );
  if (!recipe) return null;
  return (
    <Fold title={`Состав (${recipe.ingredients.length})`}>
      <ul className="divide-border mb-2.5 divide-y text-sm">
        {recipe.ingredients.map((i) => (
          <li key={i.foodId} className="flex justify-between gap-3 py-1.5">
            <span>{i.name}</span>
            <span className="text-muted shrink-0">{formatNum(i.grams, 0)} г</span>
          </li>
        ))}
      </ul>
      <TrayText>
        {recipe.cookedWeightG
          ? `Вес готового блюда: ${formatNum(recipe.cookedWeightG, 0)} г.`
          : 'Вес готового блюда не указан: считается по сумме сырых весов.'}
        {recipe.servingsCount ? ` Порций: ${recipe.servingsCount}.` : ''}
        {recipe.builtIn
          ? ' Усреднённый рецепт: значения рассчитаны по данным USDA FoodData Central для состава выше, ваш вариант может отличаться.'
          : ''}
      </TrayText>
    </Fold>
  );
}

/** Every action with the food, in the «⋯» menu; deleting is only here. */
function FoodMenuItems({
  food,
  query,
  onDelete,
}: {
  food: Food;
  query: string;
  onDelete: () => void;
}) {
  if (food.source === 'recipe' && food.sourceId) {
    const id = encodeURIComponent(food.sourceId);
    if (isBuiltInRecipeFood(food)) {
      return (
        <MenuLink icon={<CopyPlus />} to={`/recipe/new${query}&from=${id}`}>
          Сделать своим рецептом (копия для правки)
        </MenuLink>
      );
    }
    return (
      <>
        <MenuLink icon={<Pencil />} to={`/recipe/${id}/edit`}>
          Изменить рецепт
        </MenuLink>
        <MenuSeparator />
        <MenuItem icon={<Trash2 />} destructive onSelect={onDelete}>
          Удалить рецепт
        </MenuItem>
      </>
    );
  }
  if (food.source === 'custom') {
    return (
      <>
        <MenuLink icon={<Pencil />} to={`/food/${encodeURIComponent(food.id)}/edit`}>
          Изменить продукт
        </MenuLink>
        <MenuSeparator />
        <MenuItem icon={<Trash2 />} destructive onSelect={onDelete}>
          Удалить продукт
        </MenuItem>
      </>
    );
  }
  return (
    <MenuLink icon={<CopyPlus />} to={`/food/new${query}&from=${encodeURIComponent(food.id)}`}>
      Сделать своим (копия для правки)
    </MenuLink>
  );
}

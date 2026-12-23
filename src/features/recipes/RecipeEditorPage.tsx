import { useLiveQuery } from 'dexie-react-hooks';
import { Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { db } from '../../lib/db/db';
import { saveRecipe } from '../../lib/db/recipeRepo';
import type { Food, Recipe, RecipeIngredient } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import { computeRecipe } from '../../lib/nutrition/recipes';
import { WideButton } from '../../ui/button';
import { FieldError, FieldLabel, TextInput } from '../../ui/controls';
import { Fold } from '../../ui/Fold';
import { FootNote, FootSum, FormFoot } from '../../ui/FormFoot';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { revealFirstError } from '../../ui/scroll';
import { useOnce } from '../../ui/useOnce';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal, fmtMacro } from '../diary/fmt';
import { useFoods } from '../foods/useFoods';
import { FoodPicker, IngredientRow } from '../search/ingredients';

type Row = RecipeIngredient & { gramsText: string };

const toRows = (r: Recipe): Row[] =>
  r.ingredients.map((i) => ({ ...i, gramsText: formatNum(i.grams, 1) }));

/** /recipe/new (optionally ?from=<recipeId> to copy) */
export function RecipeNewPage() {
  const [params] = useSearchParams();
  const fromId = params.get('from');
  const from = useLiveQuery(
    async () => (fromId ? ((await db.recipes.get(fromId)) ?? null) : null),
    [fromId],
  );
  if (from === undefined) return null;
  return (
    <RecipeForm
      title={from ? 'Свой рецепт (копия)' : 'Новый рецепт'}
      initial={
        from
          ? {
              name: `${from.name} (мой)`,
              rows: toRows(from),
              cooked: from.cookedWeightG ? formatNum(from.cookedWeightG, 0) : '',
              servings: from.servingsCount ? String(from.servingsCount) : '',
            }
          : { name: '', rows: [], cooked: '', servings: '' }
      }
    />
  );
}

/** /recipe/:id/edit */
export function RecipeEditPage() {
  const { id } = useParams();
  const recipe = useLiveQuery(async () => (id ? ((await db.recipes.get(id)) ?? null) : null), [id]);
  if (recipe === undefined) return null;
  if (recipe === null || recipe.builtIn) {
    return (
      <>
        <InnerTitle title="Рецепт" />
        <EmptyPanel>Этот рецепт нельзя изменить. Сделайте свою копию.</EmptyPanel>
      </>
    );
  }
  return (
    <RecipeForm
      key={recipe.id}
      title="Изменить рецепт"
      existingId={recipe.id}
      initial={{
        name: recipe.name,
        rows: toRows(recipe),
        cooked: recipe.cookedWeightG ? formatNum(recipe.cookedWeightG, 0) : '',
        servings: recipe.servingsCount ? String(recipe.servingsCount) : '',
      }}
    />
  );
}

type Initial = { name: string; rows: Row[]; cooked: string; servings: string };

function RecipeForm({
  title,
  initial,
  existingId,
}: {
  title: string;
  initial: Initial;
  existingId?: string;
}) {
  const navigate = useNavigate();
  const { date, meal } = useDiaryParams();
  const foods = useFoods();
  const [name, setName] = useState(initial.name);
  const [rows, setRows] = useState<Row[]>(initial.rows);
  const [cooked, setCooked] = useState(initial.cooked);
  const [servings, setServings] = useState(initial.servings);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, once] = useOnce();

  const ownFoodId = existingId ? `recipe-${existingId}` : undefined;
  // without calories it would spoil the sum, and a recipe cannot hold itself
  const pickable = useMemo(
    () => foods?.filter((f) => f.per100g.kcal !== undefined && f.id !== ownFoodId),
    [foods, ownFoodId],
  );

  // Validation
  const rowGrams = rows.map((r) => parseDecimal(r.gramsText));
  const cookedG = cooked.trim() ? parseDecimal(cooked) : undefined;
  const servingsN = servings.trim() ? parseDecimal(servings) : undefined;
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = 'Укажите название';
  if (rows.length === 0) errors.rows = 'Добавьте продукты';
  rowGrams.forEach((g, i) => {
    if (g === undefined || g <= 0 || g > 20_000) errors[`row${i}`] = 'Вес больше 0';
  });
  if (cooked.trim() && (cookedG === undefined || cookedG <= 0 || cookedG > 50_000)) {
    errors.cooked = 'Введите вес больше 0';
  }
  if (
    servings.trim() &&
    (servingsN === undefined || !Number.isInteger(servingsN) || servingsN < 1 || servingsN > 100)
  ) {
    errors.servings = 'Целое число от 1 до 100';
  }
  const ingredients: RecipeIngredient[] = rows.map((r, i) => ({
    foodId: r.foodId,
    name: r.name,
    per100g: r.per100g,
    grams: rowGrams[i] ?? 0,
  }));
  const result = computeRecipe(ingredients, cookedG, servingsN);
  const shown = showErrors ? errors : {};
  // the first wrong field from the top; it is said in the foot, next to the button
  const badRow = rows.findIndex((_, i) => errors[`row${i}`]);
  const firstError =
    errors.name ??
    errors.rows ??
    (badRow >= 0 ? `${rows[badRow]?.name}: вес больше 0` : undefined) ??
    (errors.cooked && 'Вес готового блюда: больше 0') ??
    (errors.servings && 'Порций: целое число от 1 до 100') ??
    (result.ok ? undefined : result.error);

  function addFood(food: Food) {
    setRows((rs) => [
      ...rs,
      { foodId: food.id, name: food.name, per100g: food.per100g, grams: 100, gramsText: '100' },
    ]);
  }

  async function save() {
    if (Object.keys(errors).length > 0 || !result.ok) {
      setShowErrors(true);
      revealFirstError();
      return;
    }
    const food = await saveRecipe(
      db,
      {
        name,
        ingredients,
        ...(cookedG ? { cookedWeightG: cookedG } : {}),
        ...(servingsN ? { servingsCount: servingsN } : {}),
      },
      existingId,
    );
    void navigate(`/food/${encodeURIComponent(food.id)}${diaryQuery(date, meal)}`, {
      replace: true,
    });
  }

  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle title={title} />
      <div>
        <label htmlFor="rc-name" className="sr-only">
          Название
        </label>
        <TextInput
          id="rc-name"
          value={name}
          onChange={setName}
          placeholder="Название рецепта"
          invalid={Boolean(shown.name)}
        />
        <FieldError>{shown.name}</FieldError>
      </div>

      <Panel>
        <PanelStrip title="Состав" note="вес сырой, как кладёте" />
        {rows.length > 0 && (
          <ul className="divide-border divide-y">
            {rows.map((r, i) => (
              <IngredientRow
                key={`${r.foodId}-${i}`}
                id={`rc-g-${i}`}
                name={r.name}
                kcal={
                  rowGrams[i] !== undefined && r.per100g.kcal !== undefined
                    ? (r.per100g.kcal * rowGrams[i]) / 100
                    : undefined
                }
                gramsText={r.gramsText}
                onGrams={(v) =>
                  setRows((rs) => rs.map((x, j) => (j === i ? { ...x, gramsText: v } : x)))
                }
                invalid={Boolean(shown[`row${i}`])}
                onRemove={() => setRows((rs) => rs.filter((_, j) => j !== i))}
              />
            ))}
          </ul>
        )}
        <FoodPicker label="Добавить продукт в рецепт" foods={pickable} onAdd={addFood} />
        {shown.rows && (
          <div className="px-3.5 pb-3">
            <FieldError>{shown.rows}</FieldError>
          </div>
        )}
      </Panel>

      <Panel>
        <div className="px-3.5 pt-2.5 pb-3.5">
          <div className="narrow:grid-cols-[1.4fr_1fr] grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="rc-cooked">Вес готового блюда</FieldLabel>
              <TextInput
                id="rc-cooked"
                inputMode="decimal"
                suffix="г"
                value={cooked}
                onChange={setCooked}
                invalid={Boolean(shown.cooked)}
              />
              <FieldError>{shown.cooked}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="rc-servings">Порций</FieldLabel>
              <TextInput
                id="rc-servings"
                inputMode="numeric"
                value={servings}
                onChange={setServings}
                invalid={Boolean(shown.servings)}
              />
              <FieldError>{shown.servings}</FieldError>
            </div>
          </div>
          <p className="text-muted text-note mt-2 text-pretty">
            Вес готового необязателен, но с ним точнее: взвесьте кастрюлю с едой и вычтите вес
            пустой. Без него считаем по сумме сырых весов
            {result.ok ? ` (${formatNum(result.rawWeightG, 0)}\u00a0г)` : ''}.
          </p>
        </div>
      </Panel>

      {result.ok && (
        <Panel>
          <Fold title="Итого" hint="на 100 г и всё блюдо">
            <table className="narrow:text-note w-full text-sm">
              <thead>
                <tr className="text-muted text-xs">
                  <th className="text-left font-normal" />
                  <th className="pl-2 text-right font-normal">ккал</th>
                  <th className="pl-2 text-right font-normal">Б</th>
                  <th className="pl-2 text-right font-normal">Ж</th>
                  <th className="pl-2 text-right font-normal">У</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-border border-t">
                  <td className="py-2">На 100 г</td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtKcal(result.per100g.kcal)}
                  </td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtMacro(result.per100g.protein)}
                  </td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtMacro(result.per100g.fat)}
                  </td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtMacro(result.per100g.carbs)}
                  </td>
                </tr>
                {result.perServing && (
                  <tr className="border-border border-t">
                    <td className="py-2">Порция ≈ {formatNum(result.servingG ?? 0, 0)} г</td>
                    <td className="pl-2 text-right whitespace-nowrap">
                      {fmtKcal(result.perServing.kcal)}
                    </td>
                    <td className="pl-2 text-right whitespace-nowrap">
                      {fmtMacro(result.perServing.protein)}
                    </td>
                    <td className="pl-2 text-right whitespace-nowrap">
                      {fmtMacro(result.perServing.fat)}
                    </td>
                    <td className="pl-2 text-right whitespace-nowrap">
                      {fmtMacro(result.perServing.carbs)}
                    </td>
                  </tr>
                )}
                <tr className="border-border border-t">
                  <td className="py-2">Всё блюдо, {formatNum(result.finalWeightG, 0)} г</td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtKcal(result.totals.values.kcal)}
                  </td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtMacro(
                      result.totals.missing.protein ? undefined : result.totals.values.protein,
                    )}
                  </td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtMacro(result.totals.missing.fat ? undefined : result.totals.values.fat)}
                  </td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {fmtMacro(result.totals.missing.carbs ? undefined : result.totals.values.carbs)}
                  </td>
                </tr>
              </tbody>
            </table>
          </Fold>
        </Panel>
      )}

      <FormFoot
        line={
          showErrors && firstError ? (
            <FootNote error>{firstError}</FootNote>
          ) : result.ok ? (
            <FootSum
              label={
                result.perServing
                  ? `Порция, ${formatNum(result.servingG ?? 0, 0)}\u00a0г`
                  : 'На 100\u00a0г'
              }
              n={result.perServing ?? result.per100g}
            />
          ) : (
            <FootNote>
              {rows.length === 0 ? 'Добавьте продукты, калории посчитаются сами' : result.error}
            </FootNote>
          )
        }
      >
        <WideButton icon={Check} onClick={() => void once(save)} disabled={busy}>
          Сохранить рецепт
        </WideButton>
      </FormFoot>
    </section>
  );
}

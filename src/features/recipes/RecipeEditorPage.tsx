import { useLiveQuery } from 'dexie-react-hooks';
import { useDeferredValue, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { db } from '../../lib/db/db';
import { saveRecipe } from '../../lib/db/recipeRepo';
import type { Food, Recipe, RecipeIngredient } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import { searchFoods } from '../../lib/foods/search';
import { computeRecipe } from '../../lib/nutrition/recipes';
import { Card, FieldError, FieldLabel, PrimaryButton, TextInput } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useOnce } from '../../ui/useOnce';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { fmtKcal, fmtMacro } from '../diary/fmt';
import { useFoods } from '../foods/useFoods';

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
    return <p className="text-muted">Этот рецепт нельзя изменить. Сделайте свою копию.</p>;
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
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, once] = useOnce();

  const ownFoodId = existingId ? `recipe-${existingId}` : undefined;
  const results = useMemo(
    () =>
      foods && deferred.trim()
        ? searchFoods(
            foods.filter((f) => f.per100g.kcal !== undefined && f.id !== ownFoodId),
            deferred,
            8,
          )
        : [],
    [foods, deferred, ownFoodId],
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

  function addFood(food: Food) {
    setRows((rs) => [
      ...rs,
      { foodId: food.id, name: food.name, per100g: food.per100g, grams: 100, gramsText: '100' },
    ]);
    setQuery('');
  }

  async function save() {
    if (Object.keys(errors).length > 0 || !result.ok) {
      setShowErrors(true);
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
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <PageTitle>{title}</PageTitle>
      <Card>
        <FieldLabel htmlFor="rc-name">Название</FieldLabel>
        <TextInput
          id="rc-name"
          value={name}
          onChange={setName}
          placeholder="Суп мамин"
          invalid={Boolean(shown.name)}
        />
        <FieldError>{shown.name}</FieldError>
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">Продукты</h2>
        {rows.length === 0 && (
          <p className="text-muted mb-2 text-sm">
            Найдите и добавьте продукты ниже. Вес — сырой, как кладёте.
          </p>
        )}
        <ul>
          {rows.map((r, i) => {
            const g = rowGrams[i];
            const kcal =
              g !== undefined && r.per100g.kcal !== undefined
                ? (r.per100g.kcal * g) / 100
                : undefined;
            return (
              <li
                key={`${r.foodId}-${i}`}
                className="border-border flex items-center gap-2 border-t py-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{r.name}</span>
                  <span className="text-muted text-xs tabular-nums">{fmtKcal(kcal)} ккал</span>
                </span>
                <label className="sr-only" htmlFor={`rc-g-${i}`}>
                  Граммы: {r.name}
                </label>
                <input
                  id={`rc-g-${i}`}
                  inputMode="decimal"
                  autoComplete="off"
                  value={r.gramsText}
                  onChange={(e) => {
                    const v = e.target.value;
                    setRows((rs) => rs.map((x, j) => (j === i ? { ...x, gramsText: v } : x)));
                  }}
                  onFocus={(e) => e.target.select()}
                  className={`bg-surface-2 min-h-11 w-20 rounded-lg border px-2 text-right ${shown[`row${i}`] ? 'border-danger' : 'border-border'}`}
                />
                <span className="text-muted text-sm">г</span>
                <button
                  type="button"
                  aria-label={`Убрать: ${r.name}`}
                  onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                  className="text-muted min-h-11 min-w-9 text-xl"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
        <FieldError>{shown.rows}</FieldError>
        <input
          type="search"
          aria-label="Добавить продукт в рецепт"
          placeholder="+ Добавить продукт: картофель, фарш…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="bg-surface-2 border-border mt-2 min-h-12 w-full rounded-xl border px-3"
        />
        {results.length > 0 && (
          <ul className="mt-1">
            {results.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => addFood(f)}
                  className="border-border flex min-h-11 w-full items-center gap-2 border-t py-1 text-left text-sm"
                >
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="text-muted tabular-nums">
                    {fmtKcal(f.per100g.kcal)} ккал/100 г
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="grid grid-cols-2 gap-3">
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
        <p className="text-muted mt-2 text-xs">
          Вес готового блюда — необязательно, но точнее: взвесьте кастрюлю с едой и вычтите вес
          пустой кастрюли. Без него считаем по сумме сырых весов
          {result.ok ? ` (${formatNum(result.rawWeightG, 0)} г)` : ''}.
        </p>
      </Card>

      {result.ok && (
        <Card>
          <h2 className="mb-2 font-semibold">Итого</h2>
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-muted text-xs">
                <th className="text-left font-normal" />
                <th className="text-right font-normal">ккал</th>
                <th className="text-right font-normal">Б</th>
                <th className="text-right font-normal">Ж</th>
                <th className="text-right font-normal">У</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-border border-t">
                <td className="py-1">На 100 г</td>
                <td className="text-right">{fmtKcal(result.per100g.kcal)}</td>
                <td className="text-right">{fmtMacro(result.per100g.protein)}</td>
                <td className="text-right">{fmtMacro(result.per100g.fat)}</td>
                <td className="text-right">{fmtMacro(result.per100g.carbs)}</td>
              </tr>
              {result.perServing && (
                <tr className="border-border border-t">
                  <td className="py-1">Порция ≈ {formatNum(result.servingG ?? 0, 0)} г</td>
                  <td className="text-right">{fmtKcal(result.perServing.kcal)}</td>
                  <td className="text-right">{fmtMacro(result.perServing.protein)}</td>
                  <td className="text-right">{fmtMacro(result.perServing.fat)}</td>
                  <td className="text-right">{fmtMacro(result.perServing.carbs)}</td>
                </tr>
              )}
              <tr className="border-border border-t">
                <td className="py-1">Всё блюдо, {formatNum(result.finalWeightG, 0)} г</td>
                <td className="text-right">{fmtKcal(result.totals.values.kcal)}</td>
                <td className="text-right">
                  {fmtMacro(
                    result.totals.missing.protein ? undefined : result.totals.values.protein,
                  )}
                </td>
                <td className="text-right">
                  {fmtMacro(result.totals.missing.fat ? undefined : result.totals.values.fat)}
                </td>
                <td className="text-right">
                  {fmtMacro(result.totals.missing.carbs ? undefined : result.totals.values.carbs)}
                </td>
              </tr>
            </tbody>
          </table>
        </Card>
      )}

      <PrimaryButton onClick={() => void once(save)} disabled={busy}>
        Сохранить рецепт
      </PrimaryButton>
    </div>
  );
}

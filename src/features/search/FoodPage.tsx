import { useState } from 'react';
import { useOnce } from '../../ui/useOnce';
import { Link, useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import { MEALS, addFoodEntry, setFavorite } from '../../lib/db/diaryRepo';
import type { Food } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import {
  gramsFromMl,
  gramsFromServings,
  qualityFlag,
  scaleNutrients,
} from '../../lib/nutrition/entries';
import { Card, FieldLabel, PrimaryButton, Segmented, Warning } from '../../ui/controls';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { NutrientRow } from '../diary/nutrientsView';
import { useFood } from '../foods/useFoods';
import { useToast } from '../../ui/Toast';

type Unit = 'g' | 'serving' | 'ml';

export function FoodPage() {
  const { id } = useParams();
  const food = useFood(id);
  if (food === undefined) return null;
  if (food === null) {
    return (
      <div>
        <p className="text-muted mb-4">Продукт не найден.</p>
        <Link to="/add" className="text-accent">
          ‹ К поиску
        </Link>
      </div>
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
  const [menu, setMenu] = useState(false);

  async function removeFood() {
    setMenu(false);
    await db.foods.delete(food.id);
    void navigate(-1);
    toast({
      text: `Удалён: ${food.name}`,
      actionLabel: 'Отменить',
      onAction: () => void db.foods.put(food),
    });
  }
  const params = useDiaryParams();
  const [meal, setMeal] = useState(params.meal);
  const [unit, setUnit] = useState<Unit>('g');
  const [amount, setAmount] = useState('100');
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
      return;
    }
    await addFoodEntry(db, {
      food,
      date: params.date,
      meal,
      grams,
      ...(label ? { amountLabel: label } : {}),
    });
    void navigate(`/${diaryQuery(params.date)}`);
  }

  return (
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <div className="mb-4 flex items-start gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-bold">{food.name}</h1>
          {(food.brand || food.barcode) && (
            <p className="text-muted text-sm">
              {[food.brand, food.barcode ? `штрихкод ${food.barcode}` : undefined]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label={food.favorite ? 'Убрать из избранного' : 'В избранное'}
          aria-pressed={Boolean(food.favorite)}
          onClick={() => void setFavorite(db, food.id, !food.favorite)}
          className={`min-h-11 min-w-11 text-2xl ${food.favorite ? 'text-accent' : 'text-muted'}`}
        >
          {food.favorite ? '★' : '☆'}
        </button>
        <button
          type="button"
          aria-label="Действия с продуктом"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
          className="text-muted min-h-11 min-w-11 text-2xl"
        >
          ⋯
        </button>
      </div>
      {menu && (
        <Card>
          <div className="flex flex-col items-start">
            {food.source === 'custom' ? (
              <>
                <Link
                  to={`/food/${encodeURIComponent(food.id)}/edit`}
                  className="text-accent flex min-h-11 items-center"
                >
                  Изменить
                </Link>
                <button
                  type="button"
                  className="text-danger min-h-11"
                  onClick={() => void removeFood()}
                >
                  Удалить продукт
                </button>
              </>
            ) : (
              <Link
                to={`/food/new${diaryQuery(params.date, meal)}&from=${encodeURIComponent(food.id)}`}
                className="text-accent flex min-h-11 items-center"
              >
                Сделать своим (копия для правки)
              </Link>
            )}
          </div>
        </Card>
      )}

      {suspicious && (
        <Warning>
          Данные могут быть неточными: калории не сходятся с белками, жирами и углеводами.
        </Warning>
      )}

      <Card>
        {unitOptions.length > 1 && (
          <div className="mb-3">
            <Segmented label="Единицы" value={unit} options={unitOptions} onChange={changeUnit} />
          </div>
        )}
        {unit === 'serving' && (
          <div className="mb-3">
            <FieldLabel htmlFor="serving">Порция</FieldLabel>
            <select
              id="serving"
              value={servingIndex}
              onChange={(e) => setServingIndex(Number(e.target.value))}
              className="bg-surface-2 border-border min-h-12 w-full rounded-xl border px-3"
            >
              {food.servings.map((s, i) => (
                <option key={s.label} value={i}>
                  {s.label} ≈ {formatNum(s.grams, 1)} г
                </option>
              ))}
            </select>
          </div>
        )}
        <FieldLabel htmlFor="amount">
          {unit === 'g' ? 'Сколько граммов' : unit === 'ml' ? 'Сколько мл' : 'Сколько порций'}
        </FieldLabel>
        <input
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setError(undefined);
          }}
          onFocus={(e) => e.target.select()}
          className="bg-surface-2 border-border min-h-12 w-full rounded-xl border px-3 text-lg"
        />
        {unit !== 'g' && grams > 0 && (
          <p className="text-muted mt-1 text-sm">≈ {formatNum(grams, 0)} г</p>
        )}
        {error && <p className="text-danger mt-1 text-sm">{error}</p>}

        <div className="mt-4">
          <FieldLabel>Приём пищи</FieldLabel>
          <Segmented label="Приём пищи" value={meal} options={MEALS} onChange={setMeal} />
        </div>
      </Card>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted text-xs">
              <th className="pb-1 text-left font-normal" />
              <th className="pb-1 text-right font-normal">на 100 г</th>
              <th className="pb-1 text-right font-normal">на {formatNum(grams, 0)} г</th>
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
            <NutrientRow label="Белки" per100={per100.protein} portion={portion.protein} unit="г" />
            <NutrientRow label="Жиры" per100={per100.fat} portion={portion.fat} unit="г" />
            <NutrientRow label="Углеводы" per100={per100.carbs} portion={portion.carbs} unit="г" />
            <NutrientRow label="Клетчатка" per100={per100.fiber} portion={portion.fiber} unit="г" />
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
        {per100.micro && (
          <details className="mt-2">
            <summary className="text-accent cursor-pointer py-2 text-sm">Микронутриенты</summary>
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
          </details>
        )}
        {food.source === 'local' && (
          <p className="text-muted mt-3 text-xs">
            Данные: USDA FoodData Central{food.sourceId ? `, fdcId ${food.sourceId}` : ''}.
          </p>
        )}
        {food.source === 'off' && (
          <p className="text-muted mt-3 text-xs">
            Данные о продуктах: Open Food Facts (ODbL). Их вносят пользователи — сверяйте с
            упаковкой.
          </p>
        )}
        {food.source === 'custom' && <p className="text-muted mt-3 text-xs">Свой продукт.</p>}
        <p className="mt-3">
          {food.source === 'custom' ? (
            <Link to={`/food/${encodeURIComponent(food.id)}/edit`} className="text-accent text-sm">
              Изменить продукт
            </Link>
          ) : (
            <Link
              to={`/food/new${diaryQuery(params.date, meal)}&from=${encodeURIComponent(food.id)}`}
              className="text-accent text-sm"
            >
              Сделать своим (копия для правки)
            </Link>
          )}
        </p>
      </Card>

      <PrimaryButton onClick={() => void once(add)} disabled={busy}>
        Добавить в дневник
      </PrimaryButton>
    </div>
  );
}

import { useState } from 'react';
import { useOnce } from '../../ui/useOnce';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { db } from '../../lib/db/db';
import { newId } from '../../lib/db/diaryRepo';
import type { Nutrients } from '../../lib/db/types';
import {
  customFoodFrom,
  draftFromNutrients,
  emptyCustomDraft,
  validateCustomFood,
  type CustomFoodDraft,
  type CustomNutrientField,
} from '../../lib/foods/customFood';
import { qualityFlag } from '../../lib/nutrition/entries';
import { Card, FieldError, FieldLabel, PrimaryButton, TextInput, Warning } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';

/** Router state for prefilling from partial data (e.g. an OFF product without energy). */
export type CustomFoodPrefill = { name?: string; brand?: string; per100g?: Nutrients };

const FIELDS: { key: CustomNutrientField; label: string; suffix: string }[] = [
  { key: 'kcal', label: 'Калории', suffix: 'ккал' },
  { key: 'protein', label: 'Белки', suffix: 'г' },
  { key: 'fat', label: 'Жиры', suffix: 'г' },
  { key: 'carbs', label: 'Углеводы', suffix: 'г' },
  { key: 'fiber', label: 'Клетчатка', suffix: 'г' },
  { key: 'sugar', label: 'Сахар', suffix: 'г' },
  { key: 'salt', label: 'Соль', suffix: 'г' },
];

export function CustomFoodPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { date, meal } = useDiaryParams();
  const [draft, setDraft] = useState<CustomFoodDraft>(() => {
    const base = emptyCustomDraft(params.get('barcode') ?? '');
    const prefill = location.state as CustomFoodPrefill | null;
    return prefill
      ? draftFromNutrients(base, prefill.per100g ?? {}, prefill.name, prefill.brand)
      : base;
  });
  const [showErrors, setShowErrors] = useState(false);

  const result = validateCustomFood(draft);
  const errors = showErrors && !result.ok ? result.errors : {};
  const suspicious = result.ok && qualityFlag(result.per100g) === 'suspicious';

  const [busy, once] = useOnce();

  async function save() {
    if (!result.ok) {
      setShowErrors(true);
      return;
    }
    const food = customFoodFrom(result, `custom-${newId()}`);
    await db.foods.add(food);
    void navigate(`/food/${encodeURIComponent(food.id)}${diaryQuery(date, meal)}`, {
      replace: true,
    });
  }

  const set = (patch: Partial<CustomFoodDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <PageTitle>Новый продукт</PageTitle>
      <Card>
        <div className="space-y-3">
          <div>
            <FieldLabel htmlFor="cf-name">Название</FieldLabel>
            <TextInput
              id="cf-name"
              value={draft.name}
              onChange={(name) => set({ name })}
              placeholder="Йогурт клубничный"
              invalid={Boolean(errors.name)}
            />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="cf-brand">Марка (необязательно)</FieldLabel>
            <TextInput id="cf-brand" value={draft.brand} onChange={(brand) => set({ brand })} />
          </div>
          <div>
            <FieldLabel htmlFor="cf-barcode">Штрихкод (необязательно)</FieldLabel>
            <TextInput
              id="cf-barcode"
              inputMode="numeric"
              value={draft.barcode}
              onChange={(barcode) => set({ barcode })}
              invalid={Boolean(errors.barcode)}
            />
            <FieldError>{errors.barcode}</FieldError>
          </div>
        </div>
      </Card>
      <Card>
        <p className="text-muted mb-3 text-sm">
          Значения на 100 г — как на упаковке. Пустое поле = «нет данных».
        </p>
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map((f) => (
            <div key={f.key} className={f.key === 'kcal' ? 'col-span-2' : ''}>
              <FieldLabel htmlFor={`cf-${f.key}`}>{f.label}</FieldLabel>
              <TextInput
                id={`cf-${f.key}`}
                inputMode="decimal"
                suffix={f.suffix}
                value={draft.values[f.key]}
                onChange={(v) => set({ values: { ...draft.values, [f.key]: v } })}
                invalid={Boolean(errors[f.key])}
              />
              <FieldError>{errors[f.key]}</FieldError>
            </div>
          ))}
        </div>
      </Card>
      {suspicious && (
        <Warning>
          Калории не сходятся с белками, жирами и углеводами больше чем на 20%. Проверьте цифры —
          возможно, на упаковке значения на порцию, а не на 100 г.
        </Warning>
      )}
      <PrimaryButton onClick={() => void once(save)} disabled={busy}>
        Сохранить продукт
      </PrimaryButton>
    </div>
  );
}

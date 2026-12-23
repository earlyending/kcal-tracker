import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { formatLongDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { addQuickEntry } from '../../lib/db/diaryRepo';
import { parseDecimal } from '../../lib/format';
import { WideButton } from '../../ui/button';
import { FieldError, FieldLabel, TextInput } from '../../ui/controls';
import { Panel } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { useOnce } from '../../ui/useOnce';
import { DayNote } from './DayNote';
import { diaryPath, mealTitle, useDiaryParams } from './diaryParams';
import { MealChoice } from './MealChoice';

type Field = 'kcal' | 'protein' | 'fat' | 'carbs';

/** Only calories, for food nobody can weigh; the rest is up to the owner. */
export function QuickAddPage() {
  const navigate = useNavigate();
  const params = useDiaryParams();
  const [meal, setMeal] = useState(params.meal);
  // the word that the search did not find comes along
  const [name, setName] = useState((useLocation().state as { name?: string } | null)?.name ?? '');
  const [texts, setTexts] = useState<Record<Field, string>>({
    kcal: '',
    protein: '',
    fat: '',
    carbs: '',
  });
  const [showErrors, setShowErrors] = useState(false);

  const parse = (f: Field) => (texts[f].trim() === '' ? undefined : parseDecimal(texts[f]));
  const kcal = parse('kcal');
  const errors: Partial<Record<Field, string>> = {};
  if (kcal === undefined || kcal < 0) errors.kcal = 'Укажите калории';
  for (const f of ['protein', 'fat', 'carbs'] as const) {
    const v = parse(f);
    if (texts[f].trim() !== '' && (v === undefined || v < 0)) errors[f] = 'Число не меньше 0';
  }

  const [busy, once] = useOnce();

  async function save() {
    if (Object.keys(errors).length > 0 || kcal === undefined) {
      setShowErrors(true);
      return;
    }
    const protein = parse('protein');
    const fat = parse('fat');
    const carbs = parse('carbs');
    await addQuickEntry(db, {
      date: params.date,
      meal,
      name,
      kcal,
      ...(protein !== undefined ? { protein } : {}),
      ...(fat !== undefined ? { fat } : {}),
      ...(carbs !== undefined ? { carbs } : {}),
    });
    void navigate(diaryPath(params.date));
  }

  const input = (f: Field, label: string, suffix: string) => (
    <div>
      <FieldLabel htmlFor={`quick-${f}`}>{label}</FieldLabel>
      <TextInput
        id={`quick-${f}`}
        inputMode="decimal"
        suffix={suffix}
        value={texts[f]}
        onChange={(v) => setTexts((t) => ({ ...t, [f]: v }))}
        invalid={showErrors && Boolean(errors[f])}
      />
      <FieldError>{showErrors ? errors[f] : undefined}</FieldError>
    </div>
  );

  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle title="Быстрая запись" date={formatLongDate(params.date, params.today)} />
      <MealChoice value={meal} onChange={setMeal} />
      <Panel>
        <div className="grid gap-3 px-3.5 pt-2.5 pb-3.5">
          {input('kcal', 'Калории', 'ккал')}
          <div>
            <FieldLabel htmlFor="quick-name">Что это (необязательно)</FieldLabel>
            <TextInput id="quick-name" value={name} onChange={setName} placeholder="Обед в кафе" />
          </div>
        </div>
        <div className="px-3.5 pt-2.5 pb-3.5">
          <div className="grid grid-cols-3 gap-2">
            {input('protein', 'Белки', 'г')}
            {input('fat', 'Жиры', 'г')}
            {input('carbs', 'Углеводы', 'г')}
          </div>
          <p className="text-muted text-note mt-2">
            Необязательно. Без них сумма БЖУ за день будет неполной.
          </p>
        </div>
      </Panel>
      <DayNote date={params.date} today={params.today} />
      <WideButton onClick={() => void once(save)} disabled={busy}>
        Записать в {mealTitle(meal).toLowerCase()}
      </WideButton>
    </section>
  );
}

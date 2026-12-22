import { useState } from 'react';
import { useOnce } from '../../ui/useOnce';
import { useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import { MEALS, addQuickEntry } from '../../lib/db/diaryRepo';
import { parseDecimal } from '../../lib/format';
import {
  Card,
  FieldError,
  FieldLabel,
  PrimaryButton,
  Segmented,
  TextInput,
} from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { DayNote } from './DayNote';
import { diaryPath, useDiaryParams } from './diaryParams';
import { BackButton } from '../../ui/BackButton';

type Field = 'kcal' | 'protein' | 'fat' | 'carbs';

export function QuickAddPage() {
  const navigate = useNavigate();
  const params = useDiaryParams();
  const [meal, setMeal] = useState(params.meal);
  const [name, setName] = useState('');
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
    <div>
      <BackButton />
      <PageTitle>Быстрая запись</PageTitle>
      <Card>
        <p className="text-muted mb-3 text-sm">
          Например: «кафе, примерно 600 ккал». БЖУ — по желанию.
        </p>
        <div className="space-y-3">
          <div>
            <FieldLabel htmlFor="quick-name">Что это (необязательно)</FieldLabel>
            <TextInput id="quick-name" value={name} onChange={setName} placeholder="Обед в кафе" />
          </div>
          {input('kcal', 'Калории', 'ккал')}
          <div className="grid grid-cols-3 gap-2">
            {input('protein', 'Белки', 'г')}
            {input('fat', 'Жиры', 'г')}
            {input('carbs', 'Углеводы', 'г')}
          </div>
          <div>
            <FieldLabel>Приём пищи</FieldLabel>
            <Segmented label="Приём пищи" value={meal} options={MEALS} onChange={setMeal} />
          </div>
        </div>
      </Card>
      <DayNote date={params.date} today={params.today} />
      <PrimaryButton onClick={() => void once(save)} disabled={busy}>
        Добавить
      </PrimaryButton>
    </div>
  );
}

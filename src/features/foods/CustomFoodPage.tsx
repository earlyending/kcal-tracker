import { useState } from 'react';
import { ScanText } from 'lucide-react';
import { buttonVariants } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { db } from '../../lib/db/db';
import { newId } from '../../lib/db/diaryRepo';
import type { Food, Nutrients } from '../../lib/db/types';
import {
  CUSTOM_NUTRIENT_FIELDS,
  applyLabel,
  customFoodFrom,
  draftFromFood,
  draftFromNutrients,
  emptyCustomDraft,
  hasHiddenNutrients,
  isSameFood,
  validateCustomFood,
  type CustomFoodDraft,
  type CustomNutrientField,
} from '../../lib/foods/customFood';
import { parseLabelText, type LabelParse } from '../../lib/foods/labelParse';
import { qualityFlag } from '../../lib/nutrition/entries';
import {
  Card,
  FieldError,
  FieldLabel,
  PrimaryButton,
  Segmented,
  TextInput,
  Warning,
} from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { useFood } from './useFoods';
import { BackButton } from '../../ui/BackButton';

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
const FIELD_TITLE = Object.fromEntries(FIELDS.map((f) => [f.key, f.label.toLowerCase()]));

/** /food/new — new product (optionally ?barcode=, router state prefill, or ?from=<id> to copy) */
export function CustomFoodPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const from = useFood(params.get('from') ?? undefined);
  if (params.get('from') && from === undefined) return null;
  let initial = emptyCustomDraft(params.get('barcode') ?? '');
  if (from) initial = draftFromFood(from, true);
  const prefill = location.state as CustomFoodPrefill | null;
  if (!from && prefill) {
    initial = draftFromNutrients(initial, prefill.per100g ?? {}, prefill.name, prefill.brand);
  }
  return (
    <CustomFoodForm
      initial={initial}
      {...(from ? { original: from } : {})}
      title={from ? 'Своя копия' : 'Новый продукт'}
    />
  );
}

/** /food/:id/edit — edit an own product */
export function CustomFoodEditPage() {
  const { id } = useParams();
  const food = useFood(id);
  if (food === undefined) return null;
  if (food === null || food.source !== 'custom') {
    return <p className="text-muted">Изменять можно только свои продукты.</p>;
  }
  return (
    <CustomFoodForm
      key={food.id}
      initial={draftFromFood(food)}
      previous={food}
      title="Изменить продукт"
    />
  );
}

type RecognizeState =
  | { status: 'idle' }
  | { status: 'working'; progress: number }
  | { status: 'done'; found: CustomNutrientField[] }
  | { status: 'error'; message: string };

function CustomFoodForm({
  initial,
  previous,
  original = previous,
  title,
}: {
  initial: CustomFoodDraft;
  /** The own product being edited */
  previous?: Food;
  /** The product this one is copied from */
  original?: Food;
  title: string;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { date, meal } = useDiaryParams();
  const [draft, setDraft] = useState(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [recognize, setRecognize] = useState<RecognizeState>({ status: 'idle' });
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [busy, once] = useOnce();

  const result = validateCustomFood(draft);
  const errors = showErrors && !result.ok ? result.errors : {};
  const suspicious = result.ok && qualityFlag(result.per100g) === 'suspicious';
  const losesHidden =
    result.ok &&
    original !== undefined &&
    hasHiddenNutrients(original.per100g) &&
    !isSameFood(original.per100g, result.per100g);
  const found = recognize.status === 'done' ? recognize.found : [];
  const set = (patch: Partial<CustomFoodDraft>) => setDraft((d) => ({ ...d, ...patch }));

  function apply(label: LabelParse) {
    const keys = CUSTOM_NUTRIENT_FIELDS.filter((f) => label.values[f] !== undefined);
    if (keys.length === 0) {
      setRecognize({
        status: 'error',
        message:
          'Не нашёл чисел КБЖУ. Нужен кадр, где видны «белки, жиры, углеводы, ккал» с цифрами.',
      });
      return;
    }
    setDraft((d) => applyLabel(d, label));
    setRecognize({ status: 'done', found: keys });
  }

  async function readImage(file: File | undefined) {
    if (!file) return;
    setRecognize({ status: 'working', progress: 0 });
    try {
      const { recognizeImage } = await import('./ocr');
      const text = await recognizeImage(file, (progress) =>
        setRecognize({ status: 'working', progress }),
      );
      apply(parseLabelText(text));
    } catch {
      setRecognize({
        status: 'error',
        message: navigator.onLine
          ? 'Не удалось распознать картинку. Попробуйте другой скриншот или введите цифры.'
          : 'Для первого распознавания нужен интернет (загрузка ≈7 МБ), дальше работает без него.',
      });
    }
  }

  async function save() {
    if (!result.ok) {
      setShowErrors(true);
      return;
    }
    const id = previous?.id ?? `custom-${newId()}`;
    const food = customFoodFrom(result, id, Date.now(), previous, original);
    await db.foods.put(food);
    void navigate(`/food/${encodeURIComponent(food.id)}${diaryQuery(date, meal)}`, {
      replace: true,
    });
  }

  async function remove() {
    if (!previous) return;
    await db.foods.delete(previous.id);
    void navigate('/foods', { replace: true });
    toast({
      text: `Удалён: ${previous.name}`,
      actionLabel: 'Отменить',
      onAction: () => void db.foods.put(previous),
    });
  }

  return (
    <div>
      <BackButton />
      <PageTitle>{title}</PageTitle>
      <Card>
        <div className="space-y-3">
          <div>
            <FieldLabel htmlFor="cf-name">Название</FieldLabel>
            <TextInput
              id="cf-name"
              value={draft.name}
              onChange={(name) => set({ name })}
              placeholder="Паста с курицей"
              invalid={Boolean(errors.name)}
            />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="cf-brand">Магазин или марка (необязательно)</FieldLabel>
            <TextInput
              id="cf-brand"
              value={draft.brand}
              onChange={(brand) => set({ brand })}
              placeholder="ВкусВилл"
            />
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
        <h2 className="mb-1 font-semibold">Заполнить автоматически</h2>
        <p className="text-muted mb-3 text-sm">
          Скриншот из приложения магазина или фото этикетки, где видны ккал и Б/Ж/У. Цифры потом
          проверьте.
        </p>
        <label
          className={cn(
            buttonVariants({ variant: 'secondary', size: 'lg', block: true }),
            'cursor-pointer',
          )}
        >
          <ScanText aria-hidden="true" />
          Распознать скриншот или фото
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              void readImage(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        <button
          type="button"
          className="text-accent mt-2 min-h-11 text-sm"
          aria-expanded={pasteOpen}
          onClick={() => setPasteOpen(!pasteOpen)}
        >
          Вставить текст…
        </button>
        {pasteOpen && (
          <div className="mt-1">
            <label htmlFor="cf-paste" className="sr-only">
              Текст с КБЖУ
            </label>
            <textarea
              id="cf-paste"
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Пищевая ценность на 100 г: белки 9 г, жиры 7 г, углеводы 18 г, 175 ккал"
              className="bg-surface-2 border-border w-full rounded-lg border p-3.5"
            />
            <PrimaryButton onClick={() => apply(parseLabelText(pasteText))}>
              Заполнить из текста
            </PrimaryButton>
          </div>
        )}
        {recognize.status === 'working' && (
          <p className="text-muted mt-2 text-sm" role="status">
            Распознаю… {Math.round(recognize.progress * 100)}%
          </p>
        )}
        {recognize.status === 'done' && (
          <p className="text-ok mt-2 text-sm" role="status">
            Заполнено: {recognize.found.map((f) => FIELD_TITLE[f]).join(', ')}. Проверьте цифры
            ниже.
          </p>
        )}
        {recognize.status === 'error' && (
          <p className="text-danger mt-2 text-sm" role="alert">
            {recognize.message}
          </p>
        )}
      </Card>

      <Card>
        <div className="mb-3">
          <Segmented
            label="Значения указаны"
            value={draft.basis}
            options={[
              { value: '100g', title: 'На 100 г' },
              { value: 'portion', title: 'На порцию' },
            ]}
            onChange={(basis) => set({ basis })}
          />
        </div>
        {draft.basis === 'portion' && (
          <div className="mb-3">
            <FieldLabel htmlFor="cf-portion">Вес порции</FieldLabel>
            <TextInput
              id="cf-portion"
              inputMode="decimal"
              suffix="г"
              value={draft.portionGrams}
              onChange={(portionGrams) => set({ portionGrams })}
              invalid={Boolean(errors.portionGrams)}
            />
            <FieldError>{errors.portionGrams}</FieldError>
          </div>
        )}
        <p className="text-muted mb-3 text-sm">
          {draft.basis === 'portion'
            ? 'Введите значения на порцию — я пересчитаю на 100 г.'
            : 'Значения на 100 г, как на упаковке.'}{' '}
          Пустое поле = «нет данных».
        </p>
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map((f) => (
            <div
              key={f.key}
              className={`${f.key === 'kcal' ? 'col-span-2' : ''} ${found.includes(f.key) ? 'rounded-lg ring-2 ring-ok/60' : ''}`}
            >
              <FieldLabel htmlFor={`cf-${f.key}`}>{f.label}</FieldLabel>
              <TextInput
                id={`cf-${f.key}`}
                inputMode="decimal"
                suffix={f.suffix}
                value={draft.values[f.key]}
                onChange={(v) => setDraft((d) => ({ ...d, values: { ...d.values, [f.key]: v } }))}
                invalid={Boolean(errors[f.key])}
              />
              <FieldError>{errors[f.key]}</FieldError>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <FieldLabel htmlFor="cf-package">Вес упаковки (необязательно)</FieldLabel>
          <TextInput
            id="cf-package"
            inputMode="decimal"
            suffix="г"
            value={draft.packageGrams}
            onChange={(packageGrams) => set({ packageGrams })}
            invalid={Boolean(errors.packageGrams)}
          />
          <FieldError>{errors.packageGrams}</FieldError>
          <p className="text-muted mt-1 text-xs">
            Тогда в дневник можно добавить «1 упаковка» одним выбором.
          </p>
        </div>
      </Card>

      {suspicious && (
        <Warning>
          Калории не сходятся с белками, жирами и углеводами больше чем на 20%. Проверьте цифры.
        </Warning>
      )}
      {losesHidden && (
        <p className="text-muted mb-3 px-1 text-sm" data-testid="hidden-lost">
          Калории или БЖУ сильно отличаются от исходного продукта, поэтому его витамины и минералы
          не сохранятся: они были бы неверными.
        </p>
      )}
      <div className="space-y-2">
        <PrimaryButton onClick={() => void once(save)} disabled={busy}>
          Сохранить продукт
        </PrimaryButton>
        {previous && (
          <button
            type="button"
            onClick={() => void remove()}
            className={buttonVariants({ variant: 'destructive', size: 'lg', block: true })}
          >
            Удалить продукт
          </button>
        )}
        {previous && (
          <p className="text-muted text-center text-xs">
            Записи в дневнике не изменятся: они хранят свои цифры.{' '}
            <Link to="/foods" className="underline">
              Мои продукты
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

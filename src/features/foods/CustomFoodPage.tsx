import { useState } from 'react';
import { Check, ScanText, Trash2 } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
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
  type CustomFoodErrors,
  type CustomFoodResult,
  type CustomNutrientField,
} from '../../lib/foods/customFood';
import { parseLabelText, type LabelParse } from '../../lib/foods/labelParse';
import { qualityFlag } from '../../lib/nutrition/entries';
import { WideButton } from '../../ui/button';
import { FieldError, FieldLabel, Segmented, TextInput, Warning } from '../../ui/controls';
import { FileButton } from '../../ui/FileButton';
import { Fold } from '../../ui/Fold';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';
import { revealFirstError } from '../../ui/scroll';
import { FootNote, FootSum, FormFoot } from '../../ui/FormFoot';
import { Menu, MenuItem, MenuNote } from '../../ui/menu';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { useFood } from './useFoods';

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
    return (
      <>
        <InnerTitle title="Продукт" />
        <EmptyPanel action={<Pill to="/foods">Мои продукты</Pill>}>
          Изменять можно только свои продукты.
        </EmptyPanel>
      </>
    );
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

/** The line of the foot while the form cannot be saved yet. */
function stillToDo(errors: CustomFoodErrors, draft: CustomFoodDraft): string {
  const empty = [!draft.name.trim() && 'название', !draft.values.kcal.trim() && 'калории'].filter(
    Boolean,
  );
  const wrong = Object.keys(errors).length > empty.length;
  return empty.length > 0 && !wrong
    ? `Осталось вписать ${empty.join(' и ')}`
    : 'Проверьте цифры, отмеченные красным';
}

const foodOf = (
  result: Extract<CustomFoodResult, { ok: true }>,
  previous?: Food,
  original?: Food,
) => customFoodFrom(result, previous?.id ?? `custom-${newId()}`, Date.now(), previous, original);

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
      revealFirstError();
      return;
    }
    const food = foodOf(result, previous, original);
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
      done: true,
      text: `Удалён: ${previous.name}`,
      actionLabel: 'Отменить',
      onAction: () => void db.foods.put(previous),
    });
  }

  return (
    <section className="flex flex-col gap-2.5">
      <InnerTitle
        title={title}
        aside={
          previous && (
            <Menu label="Действия с продуктом">
              <MenuNote>Записи в дневнике не изменятся: они хранят свои цифры.</MenuNote>
              <MenuItem icon={<Trash2 />} destructive onSelect={() => void remove()}>
                Удалить продукт
              </MenuItem>
            </Menu>
          )
        }
      />
      <Panel>
        <div className="grid gap-3 px-3.5 pt-2.5 pb-3.5">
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
      </Panel>

      <Panel>
        <PanelStrip icon={ScanText} title="Заполнить автоматически" />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 px-3.5 pt-2.5 pb-3.5">
          <p className="text-muted text-sm text-pretty">
            Скриншот из приложения магазина или фото этикетки, где видны ккал и Б/Ж/У. Цифры потом
            проверьте.
          </p>
          <FileButton icon={ScanText} accept="image/*" onPick={(file) => void readImage(file)}>
            Распознать скриншот или фото
          </FileButton>
          {recognize.status === 'working' && (
            <p className="text-muted text-sm" role="status">
              Распознаю… {Math.round(recognize.progress * 100)}%
            </p>
          )}
          {recognize.status === 'done' && (
            <p className="text-ok text-sm" role="status">
              Заполнено: {recognize.found.map((f) => FIELD_TITLE[f]).join(', ')}. Проверьте цифры
              ниже.
            </p>
          )}
          {recognize.status === 'error' && (
            <p className="text-danger text-sm" role="alert">
              {recognize.message}
            </p>
          )}
        </div>
        <Fold title="Вставить текст">
          <div className="grid gap-2.5">
            <textarea
              aria-label="Текст с КБЖУ"
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Пищевая ценность на 100 г: белки 9 г, жиры 7 г, углеводы 18 г, 175 ккал"
              className="bg-bg border-edge placeholder:text-axis focus:border-ring focus:ring-ring w-full rounded-2xl border p-3.5 outline-none focus:ring-1"
            />
            <Pill onClick={() => apply(parseLabelText(pasteText))}>Заполнить из текста</Pill>
          </div>
        </Fold>
      </Panel>

      <Panel>
        <div className="grid gap-3 px-3.5 py-3.5">
          <Segmented
            label="Значения указаны"
            value={draft.basis}
            options={[
              { value: '100g', title: 'На 100 г' },
              { value: 'portion', title: 'На порцию' },
            ]}
            onChange={(basis) => set({ basis })}
          />
          {draft.basis === 'portion' && (
            <div>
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
          <p className="text-muted text-sm text-pretty">
            {draft.basis === 'portion'
              ? 'Введите значения на порцию, на 100 г они пересчитаются сами.'
              : 'Значения на 100 г, как на упаковке.'}{' '}
            Пустое поле значит «нет данных».
          </p>
          <div className="grid grid-cols-2 gap-3">
            {FIELDS.map((f) => (
              <div
                key={f.key}
                className={`${f.key === 'kcal' ? 'col-span-2' : ''} ${found.includes(f.key) ? 'rounded-2xl ring-ok/60 ring-2 ring-offset-4 ring-offset-surface' : ''}`}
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
        </div>
        <div className="px-3.5 pt-2.5 pb-3.5">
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
          <p className="text-muted text-note mt-1.5">
            Тогда в дневник можно записать «1 упаковка» одним выбором.
          </p>
        </div>
      </Panel>

      {suspicious && (
        <Warning className="mb-0">
          Калории не сходятся с белками, жирами и углеводами больше чем на 20 %. Проверьте цифры.
        </Warning>
      )}
      {losesHidden && (
        <p className="text-muted px-1 text-sm text-pretty" data-testid="hidden-lost">
          Калории или БЖУ сильно отличаются от исходного продукта, поэтому его витамины и минералы
          не сохранятся: они были бы неверными.
        </p>
      )}
      <FormFoot
        line={
          result.ok ? (
            // typed for a portion, kept for 100 g: here is what comes out
            <FootSum
              label={suspicious ? 'Проверьте калории' : 'На 100\u00a0г'}
              warn={suspicious}
              n={result.per100g}
            />
          ) : (
            <FootNote error={showErrors}>{stillToDo(result.errors, draft)}</FootNote>
          )
        }
      >
        <WideButton icon={Check} onClick={() => void once(save)} disabled={busy}>
          Сохранить продукт
        </WideButton>
      </FormFoot>
    </section>
  );
}

import { Undo2 } from 'lucide-react';
import { useId, useState } from 'react';
import { db } from '../../lib/db/db';
import { updatePortion } from '../../lib/db/profileRepo';
import { formatGrouped, parseDecimal } from '../../lib/format';
import { computeNorms } from '../../lib/nutrition/norms';
import {
  mealPortion,
  readPortion,
  type PortionKey,
  type PortionSettings,
} from '../../lib/nutrition/portion';
import type { Profile } from '../../lib/nutrition/types';
import { ButtonLink } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { FieldError, Segmented, Switch } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';
import { Key, Segments } from '../../ui/Segments';
import { useToday } from '../../ui/useToday';
import { useProfileData } from './useProfileData';

const ROWS: { key: PortionKey; title: string }[] = [
  { key: 'protein', title: 'Белки' },
  { key: 'fat', title: 'Жиры' },
  { key: 'carbs', title: 'Углеводы' },
];
const MEALS = (['1', '2', '3'] as const).map((value) => ({ value, title: value }));
const MOST_G = 500;

const grams = (v: number) => `${formatGrouped(v)}\u00a0г`;
const save = (patch: Partial<PortionSettings>) => void updatePortion(db, patch);

/** «Порция за один раз» (NUTRITION_MATH §15): the norm of the day divided into meals. Applies at once. */
export function PortionPage() {
  const data = useProfileData();
  if (data.status === 'loading' || !data.profile) return null;
  return (
    <section>
      <InnerTitle from="Профиль" to="/profile" title="Порция за один раз" />
      <Portion profile={data.profile} weightKg={data.weightKg} />
    </section>
  );
}

function Portion({ profile, weightKg }: { profile: Profile; weightKg: number | undefined }) {
  const today = useToday();
  const snackId = useId();
  const portion = mealPortion(profile, weightKg, today);
  // without the activity of the day, as the portion itself
  const result = computeNorms(profile, weightKg, today);
  if (!portion || !result.ok) {
    return (
      <EmptyPanel
        action={
          <ButtonLink to="/profile/edit" size="sm" variant="secondary">
            Изменить данные
          </ButtonLink>
        }
      >
        Порция считается от нормы на день, а для неё не хватает данных.
      </EmptyPanel>
    );
  }
  const { main, snack, range, own } = portion;
  const { values } = result.norms;
  const settings = readPortion(profile.portion);

  return (
    <div className="space-y-2.5">
      <Panel label="Порция">
        <ul className="grid gap-4 px-3.5 pt-3 pb-3.5">
          {ROWS.map(({ key, title }) => (
            <li key={key}>
              <p className="text-body narrow:gap-1.5 flex items-baseline gap-2 leading-5 whitespace-nowrap">
                <span className="font-medium">
                  <Key tint={key} className="narrow:hidden mr-[7px]" />
                  {title}
                </span>
                <small className="narrow:text-note text-muted text-sm">
                  из {grams(values[key])} за день
                </small>
                <b
                  className="ml-auto text-[22px] leading-5 font-medium tracking-[-0.01em]"
                  data-testid={`portion-${key}`}
                >
                  {grams(main[key] ?? 0)}
                </b>
              </p>
              <Segments
                parts={[{ tint: key, value: main[key] ?? 0 }]}
                goal={values[key]}
                excess="fine"
                className="mt-[5px]"
              />
              {key === 'protein' && range && (
                <p className="text-muted mt-2 text-sm text-pretty">
                  Обычно хватает {range.from}–{range.to} г, больше тоже усвоится
                </p>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel lines label="Как делить">
        <div className="flex min-h-[46px] items-center justify-between gap-3 px-3.5">
          <span className="text-body narrow:text-sm font-medium">Приёмов в день</span>
          <div className="-mr-1.5 w-[136px]">
            <Segmented
              label="Приёмов в день"
              size="sm"
              value={String(settings.meals) as '1' | '2' | '3'}
              options={MEALS}
              onChange={(v) => save({ meals: Number(v) as PortionSettings['meals'] })}
            />
          </div>
        </div>
        <div className="flex min-h-[52px] items-center gap-3 px-3.5 py-1">
          <label htmlFor={snackId} className="min-w-0 flex-1">
            <span className="text-body narrow:text-sm block font-medium">Перекусываю</span>
            <span className="text-note text-muted block text-pretty" data-testid="portion-snack">
              {snack
                ? `половина приёма: Б\u00a0${snack.protein ?? 0}, Ж\u00a0${snack.fat ?? 0}, У\u00a0${snack.carbs ?? 0}\u00a0г`
                : 'всё делится на основные приёмы'}
            </span>
          </label>
          <Switch id={snackId} checked={settings.snack} onChange={(v) => save({ snack: v })} />
        </div>
        <Fold title="Своя порция" hint={own.length > 0 ? 'задана' : 'по расчёту'}>
          <OwnPortion settings={settings} calculated={main} />
        </Fold>
        <Fold title="Как посчитано">
          <TrayText>
            Норма за день разделена поровну между приёмами. Предела, после которого еда «не
            усваивается», исследования не нашли, а белок за весь день важнее порции.
            {profile.watch?.enabled &&
              ' Активность с Apple Watch порцию не меняет: здесь норма без неё.'}
          </TrayText>
        </Fold>
      </Panel>

      <p className="text-note text-muted px-0.5 text-pretty">
        Это не медицинский совет: при болезни почек или диабете порцию определяет врач.
      </p>
    </div>
  );
}

type Texts = Record<PortionKey, string>;

/** Whole grams from 1 to 500; an empty or wrong field means the calculation. */
const parsed = (text: string) => {
  const g = Math.round(parseDecimal(text) ?? 0);
  return g >= 1 && g <= MOST_G ? g : undefined;
};

function OwnPortion({
  settings,
  calculated,
}: {
  settings: PortionSettings;
  calculated: Partial<Record<PortionKey, number>>;
}) {
  const id = useId();
  const [texts, setTexts] = useState<Texts>(() => ({
    protein: String(settings.protein ?? ''),
    fat: String(settings.fat ?? ''),
    carbs: String(settings.carbs ?? ''),
  }));
  const wrong = (key: PortionKey) => texts[key].trim() !== '' && parsed(texts[key]) === undefined;
  const written = ROWS.some(({ key }) => texts[key].trim() !== '');

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {ROWS.map(({ key, title }) => (
          <div key={key} className="min-w-0">
            <label
              htmlFor={id + key}
              className="text-note text-muted mb-1.5 block whitespace-nowrap"
            >
              {title}, г
            </label>
            <input
              id={id + key}
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              value={texts[key]}
              placeholder={calculated[key] === undefined ? '' : String(calculated[key])}
              aria-invalid={wrong(key) || undefined}
              onChange={(e) => {
                const text = e.target.value;
                setTexts((t) => ({ ...t, [key]: text }));
                save({ [key]: parsed(text) });
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className={cn(inputClass(wrong(key)), 'narrow:px-3 font-semibold')}
            />
          </div>
        ))}
      </div>
      <FieldError>
        {ROWS.some(({ key }) => wrong(key))
          ? `Введите от 1 до ${MOST_G} г, пока действует расчёт`
          : undefined}
      </FieldError>
      {written && (
        <div className="mt-2.5">
          <Pill
            onClick={() => {
              setTexts({ protein: '', fat: '', carbs: '' });
              save({ protein: undefined, fat: undefined, carbs: undefined });
            }}
          >
            <Undo2 className="size-[18px]" aria-hidden="true" />
            Вернуть расчёт
          </Pill>
        </div>
      )}
    </>
  );
}

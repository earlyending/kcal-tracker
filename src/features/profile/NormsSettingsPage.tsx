import { useState } from 'react';
import { useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import { updateProfile } from '../../lib/db/profileRepo';
import { localDateString } from '../../lib/date';
import { formatGrouped, formatNum, parseDecimal } from '../../lib/format';
import {
  FAT,
  PROTEIN_G_PER_KG,
  WATER_DEFAULT_ML,
  WATER_LIMITS,
} from '../../lib/nutrition/constants';
import { defaultProteinGPerKg } from '../../lib/nutrition/macros';
import { computeNorms, type NormKey } from '../../lib/nutrition/norms';
import type { NormOverrides, Profile } from '../../lib/nutrition/types';
import { FieldError, FieldLabel, PrimaryButton, TextInput } from '../../ui/controls';
import { Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { useProfileData } from './useProfileData';

const FIELDS: { key: NormKey; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Калории', unit: 'ккал' },
  { key: 'protein', label: 'Белки', unit: 'г' },
  { key: 'fat', label: 'Жиры', unit: 'г' },
  { key: 'carbs', label: 'Углеводы', unit: 'г' },
  { key: 'fiber', label: 'Клетчатка', unit: 'г' },
];

export function NormsSettingsPage() {
  const data = useProfileData();
  if (data.status === 'loading' || !data.profile) return null;
  return <NormsForm profile={data.profile} weightKg={data.weightKg} />;
}

/** Beside the name of a field; it reaches up into the free space above, not over the field. */
function BackToDefault({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="text-accent -mt-[19px] -mr-2 min-h-11 rounded-full px-2 pt-3 text-sm font-medium"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

type Texts = Record<NormKey, string>;

function NormsForm({ profile, weightKg }: { profile: Profile; weightKg: number | undefined }) {
  const navigate = useNavigate();
  const [texts, setTexts] = useState<Texts>(() => {
    const o = profile.overrides ?? {};
    const t = (v: number | undefined) => (v === undefined ? '' : String(v));
    return {
      kcal: t(o.kcal),
      protein: t(o.protein),
      fat: t(o.fat),
      carbs: t(o.carbs),
      fiber: t(o.fiber),
    };
  });
  const [proteinGPerKg, setProteinGPerKg] = useState(
    profile.proteinGPerKg ?? defaultProteinGPerKg(profile.goal),
  );
  const [fatPercent, setFatPercent] = useState(profile.fatPercent ?? FAT.percentDefault);
  const [waterText, setWaterText] = useState(
    profile.waterGoalMl === undefined ? '' : String(profile.waterGoalMl),
  );
  const waterParsed = waterText.trim() === '' ? undefined : parseDecimal(waterText);
  const waterError =
    waterText.trim() !== '' &&
    (waterParsed === undefined ||
      waterParsed < WATER_LIMITS.goal.min ||
      waterParsed > WATER_LIMITS.goal.max)
      ? `Введите от ${WATER_LIMITS.goal.min} до ${WATER_LIMITS.goal.max} мл`
      : undefined;

  const overrides: NormOverrides = {};
  const errors: Partial<Record<NormKey, string>> = {};
  for (const { key } of FIELDS) {
    if (texts[key].trim() === '') continue;
    const n = parseDecimal(texts[key]);
    if (n === undefined || n < 0) errors[key] = 'Введите число не меньше 0';
    else overrides[key] = Math.round(n);
  }
  const hasErrors = Object.keys(errors).length > 0 || waterError !== undefined;

  // Live preview of what will be saved
  const preview = computeNorms(
    { ...profile, proteinGPerKg, fatPercent, overrides },
    weightKg,
    localDateString(),
  );
  const calculated = computeNorms(
    { ...profile, proteinGPerKg, fatPercent, overrides: {} },
    weightKg,
    localDateString(),
  );

  async function save() {
    if (hasErrors) return;
    // Store fine-tuning only when it differs from the default, so the default can follow the goal.
    await updateProfile(db, {
      overrides,
      proteinGPerKg:
        proteinGPerKg === defaultProteinGPerKg(profile.goal) ? undefined : proteinGPerKg,
      fatPercent: fatPercent === FAT.percentDefault ? undefined : fatPercent,
      waterGoalMl: waterParsed === undefined ? undefined : Math.round(waterParsed),
    });
    void navigate('/profile');
  }

  return (
    <div>
      <InnerTitle from="Профиль" to="/profile" title="Норма вручную" />
      <div className="mb-3 space-y-2.5">
        <Panel label="Калории и БЖУ">
          <div className="p-3.5">
            <p className="text-muted mb-4 text-sm">
              Пустое поле — значение по расчёту (серым). Впишите своё число, чтобы задать его
              вручную. Если задать только калории, белки, жиры и углеводы пересчитаются от них.
              {profile.watch?.enabled &&
                ' Калории, заданные вручную, главнее Apple Watch: активность с часов перестанет менять норму.'}
            </p>
            <div className="space-y-3">
              {FIELDS.map(({ key, label, unit }) => (
                <div key={key}>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor={`norm-${key}`}>{label}</FieldLabel>
                    {texts[key] !== '' && (
                      <BackToDefault onClick={() => setTexts((t) => ({ ...t, [key]: '' }))}>
                        вернуть расчёт
                      </BackToDefault>
                    )}
                  </div>
                  <TextInput
                    id={`norm-${key}`}
                    inputMode="numeric"
                    suffix={unit}
                    value={texts[key]}
                    placeholder={preview.ok ? formatNum(preview.norms.values[key], 0) : ''}
                    onChange={(v) => setTexts((t) => ({ ...t, [key]: v }))}
                    invalid={Boolean(errors[key])}
                  />
                  <FieldError>{errors[key]}</FieldError>
                </div>
              ))}
            </div>
            {calculated.ok && (
              <p className="text-note text-muted mt-3">
                По расчёту {formatGrouped(calculated.norms.values.kcal)} ккал, белки{' '}
                {calculated.norms.values.protein}, жиры {calculated.norms.values.fat}, углеводы{' '}
                {calculated.norms.values.carbs} г
              </p>
            )}
          </div>
        </Panel>

        <Panel label="Вода">
          <div className="p-3.5">
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="norm-water">Вода в день</FieldLabel>
              {waterText !== '' && (
                <BackToDefault onClick={() => setWaterText('')}>по умолчанию</BackToDefault>
              )}
            </div>
            <TextInput
              id="norm-water"
              inputMode="numeric"
              suffix="мл"
              value={waterText}
              placeholder={String(WATER_DEFAULT_ML[profile.sex])}
              onChange={setWaterText}
              invalid={Boolean(waterError)}
            />
            <FieldError>{waterError}</FieldError>
            <p className="text-note text-muted mt-1.5">
              По умолчанию {WATER_DEFAULT_ML[profile.sex]} мл: около 80 % рекомендации EFSA,
              остальное приходит с едой.
            </p>
          </div>
        </Panel>

        <Panel>
          <PanelStrip title="Тонкая настройка расчёта" />
          <div className="p-3.5">
            <FieldLabel htmlFor="protein-per-kg">
              Белок:{' '}
              <span className="text-text font-semibold">
                {formatNum(proteinGPerKg)} г на кг веса
              </span>
            </FieldLabel>
            <input
              id="protein-per-kg"
              type="range"
              min={PROTEIN_G_PER_KG.min}
              max={PROTEIN_G_PER_KG.max}
              step={PROTEIN_G_PER_KG.step}
              value={proteinGPerKg}
              onChange={(e) => setProteinGPerKg(Number(e.target.value))}
              className="accent-accent mb-3 h-11 w-full"
            />
            <FieldLabel htmlFor="fat-percent">
              Жиры: <span className="text-text font-semibold">{fatPercent}% калорий</span>
            </FieldLabel>
            <input
              id="fat-percent"
              type="range"
              min={FAT.percentMin}
              max={FAT.percentMax}
              step={1}
              value={fatPercent}
              onChange={(e) => setFatPercent(Number(e.target.value))}
              className="accent-accent h-11 w-full"
            />
            <p className="text-note text-muted">
              По умолчанию: белок {formatNum(defaultProteinGPerKg(profile.goal))} г/кг, жиры{' '}
              {FAT.percentDefault}% (но не меньше {formatNum(FAT.minGPerKg)} г/кг).
            </p>
          </div>
        </Panel>
      </div>
      <PrimaryButton onClick={() => void save()} disabled={hasErrors}>
        Сохранить
      </PrimaryButton>
    </div>
  );
}

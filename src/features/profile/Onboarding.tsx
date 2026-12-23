import { useState } from 'react';
import { db } from '../../lib/db/db';
import { saveProfileWithWeight } from '../../lib/db/profileRepo';
import { useToday } from '../../ui/useToday';
import { isStandalone, requestPersistentStorage } from '../../lib/platform';
import { PrimaryButton, SecondaryButton, Warning } from '../../ui/controls';
import { Panel } from '../../ui/Panel';
import { AboutFields, ActivityField, GoalField } from './ProfileFields';
import {
  EMPTY_DRAFT,
  parsedNumbers,
  profileFromDraft,
  validateDraft,
  type DraftErrors,
  type ProfileDraft,
} from './profileDraft';

const STEPS = [
  { title: 'О себе', keys: ['sex', 'birthDate', 'heightCm', 'weightKg'] },
  { title: 'Активность', keys: ['activity'] },
  { title: 'Цель', keys: ['goal'] },
] as const satisfies { title: string; keys: (keyof DraftErrors)[] }[];

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  const today = useToday();
  const errors = validateDraft(draft, today);
  const current = STEPS[step] ?? STEPS[0];
  const stepHasErrors = current.keys.some((k) => errors[k]);
  const onChange = (patch: Partial<ProfileDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const fieldProps = { draft, onChange, errors, showErrors };

  async function next() {
    if (stepHasErrors) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    const { weightKg } = parsedNumbers(draft);
    if (weightKg === undefined) return;
    setSaving(true);
    try {
      await saveProfileWithWeight(db, profileFromDraft(draft), weightKg, today);
      void requestPersistentStorage();
    } catch (e) {
      setSaveError(`Не удалось сохранить: ${e instanceof Error ? e.message : String(e)}`);
      setSaving(false);
    }
  }

  return (
    <div
      className="mx-auto flex min-h-full max-w-md flex-col px-4"
      style={{
        paddingTop: 'max(env(safe-area-inset-top), 1rem)',
        paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)',
      }}
    >
      {!isStandalone() && (
        <Warning>
          Данные приложения хранятся отдельно от Safari. Добавьте Tracker на экран «Домой»
          («Поделиться» → «На экран Домой») и пользуйтесь им оттуда.
        </Warning>
      )}
      <p className="text-muted text-sm">
        Шаг {step + 1} из {STEPS.length}
      </p>
      <h1 className="text-title mb-1 font-semibold tracking-[-0.01em]">{current.title}</h1>
      {step === 0 && (
        <p className="text-muted mb-4 text-sm">
          Нужно для расчёта нормы калорий. Всё хранится только на этом телефоне.
        </p>
      )}
      <div className="mb-6 mt-2 flex-1">
        <Panel label={current.title}>
          <div className="p-3.5">
            {step === 0 && <AboutFields {...fieldProps} />}
            {step === 1 && <ActivityField {...fieldProps} />}
            {step === 2 && <GoalField {...fieldProps} />}
          </div>
        </Panel>
      </div>
      {saveError && <p className="text-danger mb-3 text-sm">{saveError}</p>}
      <div className="space-y-2">
        <PrimaryButton onClick={() => void next()} disabled={saving}>
          {step < STEPS.length - 1 ? 'Дальше' : 'Рассчитать норму'}
        </PrimaryButton>
        {step > 0 && <SecondaryButton onClick={() => setStep(step - 1)}>Назад</SecondaryButton>}
      </div>
    </div>
  );
}

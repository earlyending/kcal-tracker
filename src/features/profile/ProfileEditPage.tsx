import { useState } from 'react';
import { useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import { saveProfileWithWeight } from '../../lib/db/profileRepo';
import type { Profile } from '../../lib/nutrition/types';
import { PrimaryButton } from '../../ui/controls';
import { Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { useToday } from '../../ui/useToday';
import { AboutFields, ActivityField, GoalField } from './ProfileFields';
import {
  draftFromProfile,
  parsedNumbers,
  profileFromDraft,
  validateDraft,
  type ProfileDraft,
} from './profileDraft';
import { useProfileData } from './useProfileData';

export function ProfileEditPage() {
  const data = useProfileData();
  if (data.status === 'loading' || !data.profile) return null;
  return <EditForm profile={data.profile} weightKg={data.weightKg} />;
}

function EditForm({ profile, weightKg }: { profile: Profile; weightKg: number | undefined }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile, weightKg));
  const [showErrors, setShowErrors] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const today = useToday();
  const errors = validateDraft(draft, today);
  const fieldProps = {
    draft,
    onChange: (patch: Partial<ProfileDraft>) => setDraft((d) => ({ ...d, ...patch })),
    errors,
    showErrors,
  };

  async function save() {
    const weight = parsedNumbers(draft).weightKg;
    if (Object.keys(errors).length > 0 || weight === undefined) {
      setShowErrors(true);
      return;
    }
    try {
      await saveProfileWithWeight(db, profileFromDraft(draft, profile), weight, today);
      void navigate('/profile');
    } catch (e) {
      setSaveError(`Не удалось сохранить: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <div>
      <InnerTitle from="Профиль" to="/profile" title="Изменить данные" />
      <div className="mb-3 space-y-2.5">
        <Panel label="О себе">
          <div className="p-3.5">
            <AboutFields {...fieldProps} />
            <p className="text-note text-muted mt-3">
              Новый вес запишется как вес на сегодня. Норма пересчитается сама.
            </p>
          </div>
        </Panel>
        <Panel>
          <PanelStrip title="Активность" />
          <div className="p-3.5">
            <ActivityField {...fieldProps} />
          </div>
        </Panel>
        <Panel>
          <PanelStrip title="Цель" />
          <div className="p-3.5">
            <GoalField {...fieldProps} />
          </div>
        </Panel>
      </div>
      {saveError && <p className="text-danger mb-3 text-sm">{saveError}</p>}
      {showErrors && Object.keys(errors).length > 0 && (
        <p className="text-danger mb-3 text-sm">Проверьте поля, отмеченные красным.</p>
      )}
      <PrimaryButton onClick={() => void save()}>Сохранить</PrimaryButton>
    </div>
  );
}

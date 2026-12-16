import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import { saveProfileWithWeight } from '../../lib/db/profileRepo';
import { localDateString } from '../../lib/date';
import type { Profile } from '../../lib/nutrition/types';
import { Card, PrimaryButton } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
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
  const today = localDateString();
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
      <Link to="/profile" className="text-accent mb-2 inline-block py-2">
        ‹ Профиль
      </Link>
      <PageTitle>Изменить данные</PageTitle>
      <Card>
        <AboutFields {...fieldProps} />
        <p className="text-muted mt-3 text-xs">
          Новый вес запишется как вес на сегодня. Норма пересчитается сама.
        </p>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Активность</h2>
        <ActivityField {...fieldProps} />
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Цель</h2>
        <GoalField {...fieldProps} />
      </Card>
      {saveError && <p className="text-danger mb-3 text-sm">{saveError}</p>}
      {showErrors && Object.keys(errors).length > 0 && (
        <p className="text-danger mb-3 text-sm">Проверьте поля, отмеченные красным.</p>
      )}
      <PrimaryButton onClick={() => void save()}>Сохранить</PrimaryButton>
    </div>
  );
}

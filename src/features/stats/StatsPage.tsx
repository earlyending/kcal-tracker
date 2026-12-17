import { localDateString } from '../../lib/date';
import { PageTitle } from '../../ui/Placeholder';
import { useProfileData } from '../profile/useProfileData';
import { WeightSection } from './WeightSection';

export function StatsPage() {
  const data = useProfileData();
  const today = localDateString();
  if (data.status === 'loading') return null;
  return (
    <section>
      <PageTitle>Вес</PageTitle>
      {data.profile ? (
        <WeightSection profile={data.profile} today={today} />
      ) : (
        <p className="text-muted">Сначала заполните профиль.</p>
      )}
    </section>
  );
}

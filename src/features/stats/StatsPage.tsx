import { useSearchParams } from 'react-router';
import { computeNorms } from '../../lib/nutrition/norms';
import { Segmented } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useToday } from '../../ui/useToday';
import { useProfileData } from '../profile/useProfileData';
import { ActualTdeeCard } from './ActualTdeeCard';
import { NutritionSection } from './NutritionSection';
import { WeekSection } from './WeekSection';
import { WeightSection } from './WeightSection';

type Tab = 'food' | 'weight' | 'week';
const TABS: { value: Tab; title: string }[] = [
  { value: 'food', title: 'Питание' },
  { value: 'weight', title: 'Вес' },
  { value: 'week', title: 'Итоги' },
];

export function StatsPage() {
  const data = useProfileData();
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'food';
  const today = useToday();
  if (data.status === 'loading') return null;
  if (!data.profile) {
    return (
      <section>
        <PageTitle>Статистика</PageTitle>
        <p className="text-muted">Сначала заполните профиль.</p>
      </section>
    );
  }
  const norms = computeNorms(data.profile, data.weightKg, today);
  return (
    <section>
      <PageTitle>Статистика</PageTitle>
      <div className="mb-4">
        <Segmented
          label="Раздел"
          value={tab}
          options={TABS}
          onChange={(t) => setParams(t === 'food' ? {} : { tab: t }, { replace: true })}
        />
      </div>
      {tab === 'weight' ? (
        <WeightSection profile={data.profile} today={today} />
      ) : norms.ok && tab === 'week' ? (
        <WeekSection
          target={norms.norms.values.kcal}
          today={today}
          profile={data.profile}
          weightKg={data.weightKg}
        />
      ) : norms.ok ? (
        <>
          <NutritionSection
            target={norms.norms.values.kcal}
            today={today}
            profile={data.profile}
            weightKg={data.weightKg}
          />
          <ActualTdeeCard profile={data.profile} norms={norms.norms} today={today} />
        </>
      ) : (
        <p className="text-muted">Норма не посчитана: проверьте профиль.</p>
      )}
    </section>
  );
}

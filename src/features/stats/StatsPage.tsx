import { CalendarDays, Scale, Utensils } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { computeNorms } from '../../lib/nutrition/norms';
import { HeadTabs } from '../../ui/HeadTabs';
import { EmptyPanel } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { useToday } from '../../ui/useToday';
import { useProfileData } from '../profile/useProfileData';
import { NutritionSection } from './NutritionSection';
import { WeekSection } from './WeekSection';
import { WeightSection } from './WeightSection';

type Tab = 'food' | 'weight' | 'week';
const TABS = [
  { value: 'food', title: 'Питание', icon: Utensils },
  { value: 'weight', title: 'Вес', icon: Scale },
  { value: 'week', title: 'Итоги', icon: CalendarDays },
] as const;

export function StatsPage() {
  const data = useProfileData();
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'food';
  const today = useToday();
  // «Питание» and «Итоги» show the same week. undefined = the current one, also after a night with the app left open
  const [anchor, setAnchor] = useState<string>();
  if (data.status === 'loading') return null;
  if (!data.profile) {
    return (
      <section>
        <ScreenTitle title="Статистика" />
        <EmptyPanel>Сначала заполните профиль.</EmptyPanel>
      </section>
    );
  }
  const norms = computeNorms(data.profile, data.weightKg, today);
  const shared = { profile: data.profile, weightKg: data.weightKg, today, anchor, setAnchor };
  return (
    <section>
      <HeadTabs
        label="Раздел"
        value={tab}
        options={TABS}
        onChange={(t) => setParams(t === 'food' ? {} : { tab: t }, { replace: true })}
      />
      {tab === 'weight' ? (
        <WeightSection
          profile={data.profile}
          norms={norms.ok ? norms.norms : undefined}
          today={today}
        />
      ) : !norms.ok ? (
        <EmptyPanel>Норма не посчитана: проверьте профиль.</EmptyPanel>
      ) : tab === 'week' ? (
        <WeekSection {...shared} target={norms.norms.values.kcal} />
      ) : (
        <NutritionSection {...shared} norm={norms.norms.values} />
      )}
    </section>
  );
}

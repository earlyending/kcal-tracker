import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { localDateString } from '../../lib/date';
import { formatNum } from '../../lib/format';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, MIN_SAFE_KCAL } from '../../lib/nutrition/constants';
import { computeNorms, type NormKey, type Norms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import { Card, Warning } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useProfileData } from './useProfileData';

const NORM_ROWS: { key: NormKey; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Калории', unit: 'ккал' },
  { key: 'protein', label: 'Белки', unit: 'г' },
  { key: 'fat', label: 'Жиры', unit: 'г' },
  { key: 'carbs', label: 'Углеводы', unit: 'г' },
  { key: 'fiber', label: 'Клетчатка', unit: 'г' },
];

function Explained({
  label,
  value,
  line,
  manual,
}: {
  label: string;
  value: string;
  line: string;
  manual?: boolean;
}) {
  return (
    <div className="border-border border-t py-3 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-2">
        <span>
          {label}
          {manual && (
            <span className="bg-primary/30 text-accent ml-2 rounded-md px-1.5 py-0.5 text-xs font-medium">
              вручную
            </span>
          )}
        </span>
        <span className="text-lg font-semibold tabular-nums">{value}</span>
      </div>
      <p className="text-muted mt-0.5 text-xs">{line}</p>
    </div>
  );
}

function NormWarnings({ norms, profile }: { norms: Norms; profile: Profile }) {
  const items: string[] = [];
  if (norms.warnings.includes('below_safe_minimum')) {
    items.push(
      `Цель ниже ${MIN_SAFE_KCAL[profile.sex]} ккал — это мало для ${
        profile.sex === 'male' ? 'мужчин' : 'женщин'
      }. Так худеть тяжело и небезопасно надолго.`,
    );
  }
  if (norms.warnings.includes('below_bmr')) {
    items.push(
      `Цель ниже базового обмена (${formatNum(norms.bmr, 0)} ккал) — энергии, которую тело тратит в покое.`,
    );
  }
  if (norms.adjustments.includes('fat_lowered')) {
    items.push('Жиры снижены до минимума, чтобы хватило калорий на углеводы.');
  }
  if (norms.adjustments.includes('carbs_zero')) {
    items.push('На углеводы калорий не остаётся: белки и жиры уже занимают всю норму.');
  }
  if (norms.rateCapped) {
    items.push(
      `Темп ограничен до ${formatNum(norms.rateKgPerWeek, 2)} кг/нед — безопасный максимум для вашего веса.`,
    );
  }
  if (items.length === 0) return null;
  return (
    <Warning>
      <ul className="space-y-1">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </Warning>
  );
}

function NavRow({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="bg-surface border-border active:bg-surface-2 mb-2 flex min-h-12 items-center justify-between rounded-xl border px-4"
    >
      <span>{children}</span>
      <ChevronRight aria-hidden="true" className="text-muted size-4" />
    </Link>
  );
}

export function ProfilePage() {
  const data = useProfileData();
  if (data.status === 'loading' || !data.profile) return null;
  const { profile, weightKg } = data;
  const result = computeNorms(profile, weightKg, localDateString());

  const goalTitle = GOAL_OPTIONS.find((g) => g.value === profile.goal)?.title ?? '';
  const activityTitle = ACTIVITY_OPTIONS.find((a) => a.value === profile.activity)?.title ?? '';

  return (
    <section>
      <PageTitle>Профиль</PageTitle>

      {result.ok ? (
        <>
          <NormWarnings norms={result.norms} profile={profile} />
          <Card>
            <h2 className="mb-3 font-semibold">Норма на день</h2>
            {NORM_ROWS.map((row) => (
              <Explained
                key={row.key}
                label={row.label}
                value={`${formatNum(result.norms.values[row.key], 0)} ${row.unit}`}
                line={result.norms.explanations[row.key]}
                manual={result.norms.overridden[row.key]}
              />
            ))}
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Как считали калории</h2>
            <Explained
              label="Базовый обмен (BMR)"
              value={`${formatNum(result.norms.bmr, 0)} ккал`}
              line={`Миффлин — Сан Жеор: ${result.norms.explanations.bmr}`}
            />
            <Explained
              label="Расход за день (TDEE)"
              value={`${formatNum(result.norms.tdee, 0)} ккал`}
              line={result.norms.explanations.tdee}
            />
          </Card>
        </>
      ) : (
        <Warning>Не хватает данных для расчёта. Откройте «Изменить данные».</Warning>
      )}

      <Card>
        <h2 className="mb-2 font-semibold">Ваши данные</h2>
        <p className="text-muted text-sm">
          {profile.sex === 'male' ? 'Мужчина' : 'Женщина'}
          {result.ok ? `, ${result.norms.ageYears} лет` : ''}, {profile.heightCm} см,{' '}
          {weightKg === undefined ? 'вес не указан' : `${formatNum(weightKg)} кг`}
        </p>
        <p className="text-muted text-sm">
          Активность: {activityTitle.toLowerCase()}. Цель: {goalTitle.toLowerCase()}
          {profile.goal !== 'maintain' && result.ok
            ? `, ${formatNum(result.norms.rateKgPerWeek, 2)} кг/нед`
            : ''}
          .
        </p>
      </Card>

      <NavRow to="/profile/edit">Изменить данные</NavRow>
      <NavRow to="/profile/norms">Настроить норму вручную</NavRow>
      <NavRow to="/profile/data">Данные и резервная копия</NavRow>
      <p className="text-muted mt-6 text-center text-xs">Версия {__APP_VERSION__}</p>
    </section>
  );
}

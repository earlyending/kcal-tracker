import { Link } from 'react-router';
import {
  ChevronRight,
  DatabaseBackup,
  Info,
  SlidersHorizontal,
  UserPen,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { localDateString } from '../../lib/date';
import { formatNum } from '../../lib/format';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, MIN_SAFE_KCAL } from '../../lib/nutrition/constants';
import { computeNorms, type NormKey, type Norms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import { Card, Warning } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useProfileData } from './useProfileData';

const NORM_ROWS: { key: NormKey; label: string; unit: string; dot: string }[] = [
  { key: 'kcal', label: 'Калории', unit: 'ккал', dot: 'bg-accent' },
  { key: 'protein', label: 'Белки', unit: 'г', dot: 'bg-protein' },
  { key: 'fat', label: 'Жиры', unit: 'г', dot: 'bg-fat' },
  { key: 'carbs', label: 'Углеводы', unit: 'г', dot: 'bg-carbs' },
  { key: 'fiber', label: 'Клетчатка', unit: 'г', dot: 'bg-muted' },
];

function Explained({
  label,
  value,
  line,
  manual,
  dot,
}: {
  label: string;
  value: string;
  line: string;
  manual?: boolean;
  dot?: string;
}) {
  return (
    <div className="border-t border-white/[0.06] py-3 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-2">
          {dot && <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />}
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

const NAV: { to: string; label: string; icon: LucideIcon; tint: string }[] = [
  { to: '/profile/edit', label: 'Изменить данные', icon: UserPen, tint: 'bg-sky-500' },
  {
    to: '/profile/norms',
    label: 'Настроить норму вручную',
    icon: SlidersHorizontal,
    tint: 'bg-amber-500',
  },
  {
    to: '/profile/data',
    label: 'Данные и резервная копия',
    icon: DatabaseBackup,
    tint: 'bg-emerald-600',
  },
  { to: '/profile/about', label: 'О приложении', icon: Info, tint: 'bg-zinc-500' },
];

/** iOS-settings-like group of links with coloured icon squares. */
function NavGroup() {
  return (
    <nav
      aria-label="Настройки"
      className="surface-card overflow-hidden rounded-2xl [&>a:last-child>span:last-child]:border-b-0"
    >
      {NAV.map(({ to, label, icon: Icon, tint }) => (
        <Link
          key={to}
          to={to}
          className="flex min-h-[52px] items-center gap-3 pl-3 transition-colors active:bg-white/[0.05]"
        >
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white ${tint}`}
          >
            <Icon className="size-[18px]" style={{ strokeWidth: 2 }} aria-hidden="true" />
          </span>
          <span className="flex min-h-[52px] flex-1 items-center justify-between border-b border-white/[0.06] pr-3">
            {label}
            <ChevronRight aria-hidden="true" className="text-muted/70 size-4" />
          </span>
        </Link>
      ))}
    </nav>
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
      <Card className="from-primary/25 via-surface to-surface flex items-center gap-4 bg-gradient-to-br">
        <span className="from-primary-hover to-primary flex size-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-[0_6px_18px_-6px_rgb(43_74_168/0.9)]">
          <UserRound className="duotone size-7" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold">
            {profile.sex === 'male' ? 'Мужчина' : 'Женщина'}
            {result.ok ? `, ${result.norms.ageYears} лет` : ''}
          </h2>
          <p className="text-muted text-sm">
            {profile.heightCm} см ·{' '}
            {weightKg === undefined ? 'вес не указан' : `${formatNum(weightKg)} кг`}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-white/[0.07] px-2 py-0.5">{activityTitle}</span>
            <span className="bg-primary/25 text-accent rounded-full px-2 py-0.5">
              {goalTitle}
              {profile.goal !== 'maintain' && result.ok
                ? `, ${formatNum(result.norms.rateKgPerWeek, 2)} кг/нед`
                : ''}
            </span>
          </div>
        </div>
      </Card>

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
                dot={row.dot}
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

      <NavGroup />
      <p className="text-muted mt-6 text-center text-xs">Версия {__APP_VERSION__}</p>
    </section>
  );
}

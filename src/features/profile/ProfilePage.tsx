import { Link } from 'react-router';
import {
  ChevronRight,
  DatabaseBackup,
  Info,
  Pill,
  SlidersHorizontal,
  UserPen,
  UserRound,
  Watch,
  type LucideIcon,
} from 'lucide-react';
import { formatNum } from '../../lib/format';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, MIN_SAFE_KCAL } from '../../lib/nutrition/constants';
import type { NormKey, Norms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import { Card, Warning } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import type { Tone } from '../../ui/tones';
import { PageTitle } from '../../ui/Placeholder';
import { useToday } from '../../ui/useToday';
import { useDayNorms } from '../health/useDayNorms';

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
    <div className="border-t border-border py-3 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-2">
          {dot && <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />}
          {label}
          {manual && (
            <span className="border-input text-muted ml-2 rounded-full border px-2 py-0.5 text-xs font-medium">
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

type NavItem = { to: string; label: string; icon: LucideIcon; tone: Tone };

const NAV: NavItem[] = [
  { to: '/profile/edit', label: 'Изменить данные', icon: UserPen, tone: 'blue' },
  { to: '/profile/watch', label: 'Apple Watch и Здоровье', icon: Watch, tone: 'rose' },
  {
    to: '/profile/norms',
    label: 'Настроить норму вручную',
    icon: SlidersHorizontal,
    tone: 'amber',
  },
  { to: '/profile/data', label: 'Данные и резервная копия', icon: DatabaseBackup, tone: 'emerald' },
  { to: '/profile/about', label: 'О приложении', icon: Info, tone: 'violet' },
];

/** Kept, but not finished in the new design; the owner agreed to move it out of the diary (docs/REDESIGN.md). */
const IN_PROGRESS: NavItem[] = [
  { to: '/micros', label: 'Витамины и минералы', icon: Pill, tone: 'emerald' },
];

/** iOS-settings-like group of links, each with its own colour (DESIGN.md «Icon tile»). */
function NavGroup({ label, items }: { label: string; items: NavItem[] }) {
  return (
    <nav
      aria-label={label}
      className="surface-card overflow-hidden rounded-xl [&>a:last-child>span:last-child]:border-b-0"
    >
      {items.map(({ to, label, icon, tone }) => (
        <Link
          key={to}
          to={to}
          className="flex min-h-[52px] items-center gap-3 pl-4 transition-colors active:bg-surface-2"
        >
          <IconTile icon={icon} tone={tone} size="sm" />
          <span className="flex min-h-[52px] flex-1 items-center justify-between border-b border-border pr-3">
            {label}
            <ChevronRight aria-hidden="true" className="text-muted/70 size-4" />
          </span>
        </Link>
      ))}
    </nav>
  );
}

export function ProfilePage() {
  // today's norm: with today's Apple Watch activity when it is on (NUTRITION_MATH §13)
  const today = useToday();
  const day = useDayNorms(today, today);
  if (day.status === 'loading' || !day.profile || !day.result) return null;
  const { profile, weightKg } = day;
  const result = day.result;

  const goalTitle = GOAL_OPTIONS.find((g) => g.value === profile.goal)?.title ?? '';
  const activityTitle = ACTIVITY_OPTIONS.find((a) => a.value === profile.activity)?.title ?? '';

  return (
    <section>
      <PageTitle>Профиль</PageTitle>
      <Card className="flex items-center gap-4">
        <IconTile icon={UserRound} tone="blue" size="lg" className="rounded-full" />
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
            <span className="border-input rounded-full border px-2.5 py-0.5">{activityTitle}</span>
            {profile.watch?.enabled && (
              <span className="rounded-full bg-rose-400/15 px-2.5 py-0.5 text-rose-300">
                Apple Watch
              </span>
            )}
            <span className="bg-accent/15 text-accent rounded-full px-2.5 py-0.5">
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

      <NavGroup label="Настройки" items={NAV} />
      <h2 className="text-muted mt-5 mb-1.5 px-1 text-sm font-medium">В разработке</h2>
      <NavGroup label="В разработке" items={IN_PROGRESS} />
      <p className="text-muted mt-6 text-center text-xs">Версия {__APP_VERSION__}</p>
    </section>
  );
}

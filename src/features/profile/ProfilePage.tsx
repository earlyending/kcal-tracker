import {
  Calculator,
  DatabaseBackup,
  FlaskConical,
  Info,
  MoonStar,
  Pill,
  SlidersHorizontal,
  UserRound,
  Utensils,
  Watch,
} from 'lucide-react';
import { DAY_ENDS, dayEndText, readDayEnd } from '../../lib/day';
import { db } from '../../lib/db/db';
import { updateProfile } from '../../lib/db/profileRepo';
import { formatGrouped, formatNum } from '../../lib/format';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, MIN_SAFE_KCAL } from '../../lib/nutrition/constants';
import type { NormKey, Norms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import { plural } from '../../lib/plural';
import { Answer } from '../../ui/Answer';
import { ButtonLink } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { Cell, Cells } from '../../ui/Cells';
import { Warning } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { LowLine } from '../../ui/Line';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import type { Tint } from '../../ui/tint';
import { useToday } from '../../ui/useToday';
import { useDayNorms } from '../health/useDayNorms';

const MACROS: { key: Exclude<NormKey, 'kcal'>; label: string; tint: Tint }[] = [
  { key: 'protein', label: 'Белки', tint: 'protein' },
  { key: 'fat', label: 'Жиры', tint: 'fat' },
  { key: 'carbs', label: 'Углеводы', tint: 'carbs' },
  { key: 'fiber', label: 'Клетчатка', tint: 'muted' },
];

const kcalText = (v: number) => `${formatGrouped(v)}\u00a0ккал`;
const gramsText = (v: number) => `${formatGrouped(v)}\u00a0г`;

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
    <Warning className="mb-2.5">
      <ul className="space-y-1">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </Warning>
  );
}

/** The line says «задано вручную» itself. */
function Explained({ label, value, line }: { label: string; value: string; line: string }) {
  return (
    <li className="px-3.5 py-[9px]">
      <p className="text-body flex items-baseline justify-between gap-2">
        <span className="min-w-0">{label}</span>
        <b className="shrink-0 font-semibold">{value}</b>
      </p>
      <p className="text-note text-muted text-pretty wrap-anywhere">{line}</p>
    </li>
  );
}

/** What the norm is made of: the data of the owner, then every number with its line. */
function HowCounted({ norms, profile }: { norms: Norms; profile: Profile }) {
  const activity = ACTIVITY_OPTIONS.find((a) => a.value === profile.activity)?.title ?? '';
  const goal = GOAL_OPTIONS.find((g) => g.value === profile.goal)?.title ?? '';
  const { values, explanations } = norms;
  return (
    <>
      <TrayText>
        {profile.sex === 'male' ? 'Мужчина' : 'Женщина'}, активность: {activity.toLowerCase()},
        цель: {goal.toLowerCase()}
        {profile.goal !== 'maintain' && `, ${formatNum(norms.rateKgPerWeek, 2)}\u00a0кг/нед`}
        {profile.watch?.enabled && '. Apple Watch включены'}
      </TrayText>
      <ul className="divide-border border-border -mx-3.5 -mb-3 divide-y border-t">
        <Explained
          label="Базовый обмен (BMR)"
          value={kcalText(norms.bmr)}
          line={`Миффлин — Сан Жеор: ${explanations.bmr}`}
        />
        <Explained
          label="Расход за день (TDEE)"
          value={kcalText(norms.tdee)}
          line={explanations.tdee}
        />
        <Explained label="Калории" value={kcalText(values.kcal)} line={explanations.kcal} />
        {MACROS.map(({ key, label }) => (
          <Explained
            key={key}
            label={label}
            value={gramsText(values[key])}
            line={explanations[key]}
          />
        ))}
      </ul>
    </>
  );
}

/** When a day of the diary ends: who goes to bed at four writes the late snack to the evening before. */
function DayEnd({ hour }: { hour: number }) {
  return (
    <Fold icon={MoonStar} tint="water" title="День заканчивается" hint={dayEndText(hour)}>
      <div className="grid gap-2.5">
        <select
          aria-label="День заканчивается"
          value={hour}
          onChange={(e) => void updateProfile(db, { dayEndHour: Number(e.target.value) })}
          className={inputClass()}
        >
          {DAY_ENDS.map((h) => (
            <option key={h} value={h}>
              {dayEndText(h)}
            </option>
          ))}
        </select>
        <TrayText>
          Еда, вода и вес, записанные ночью до этого часа, попадают на прошлый день. В «Деньгах»
          день обычный, как в банке.
        </TrayText>
      </div>
    </Fold>
  );
}

export function ProfilePage() {
  // today's norm: with today's Apple Watch activity when it is on (NUTRITION_MATH §13)
  const today = useToday();
  const day = useDayNorms(today, today);
  if (day.status === 'loading' || !day.profile || !day.result) return null;
  const { profile, weightKg } = day;
  const norms = day.result.ok ? day.result.norms : undefined;

  return (
    <section>
      <ScreenTitle title="Профиль" />
      <div className="space-y-2.5">
        {norms ? (
          <>
            <Answer
              label="Норма на день, ккал"
              side={norms.overridden.kcal ? 'задана вручную' : undefined}
              value={formatGrouped(norms.values.kcal)}
              testId="norm-kcal"
              cells={
                <Cells named>
                  {MACROS.map(({ key, label, tint }) => (
                    <Cell key={key} tint={tint} value={gramsText(norms.values[key])} name={label} />
                  ))}
                </Cells>
              }
            />
            <NormWarnings norms={norms} profile={profile} />
          </>
        ) : (
          <EmptyPanel
            action={
              <ButtonLink to="/profile/edit" size="sm" variant="secondary">
                Изменить данные
              </ButtonLink>
            }
          >
            Нормы пока нет: не хватает данных для расчёта.
          </EmptyPanel>
        )}

        <Panel lines label="Норма">
          <LowLine
            to="/profile/edit"
            icon={UserRound}
            tint="accent"
            title="Обо мне"
            hint={
              <>
                {norms && (
                  <span className="narrow:hidden">
                    {norms.ageYears} {plural(norms.ageYears, 'год', 'года', 'лет')},{' '}
                  </span>
                )}
                {profile.heightCm} см,{' '}
                {weightKg === undefined ? 'вес не указан' : `${formatNum(weightKg)} кг`}
              </>
            }
          />
          <LowLine
            to="/profile/norms"
            icon={SlidersHorizontal}
            tint="breakfast"
            title="Настроить норму вручную"
          />
          <LowLine
            to="/profile/portion"
            icon={Utensils}
            tint="protein"
            title="Порция за один раз"
          />
          {norms && (
            <Fold icon={Calculator} title="Как посчитана норма">
              <HowCounted norms={norms} profile={profile} />
            </Fold>
          )}
        </Panel>

        <nav aria-label="Настройки">
          <Panel lines>
            <LowLine to="/profile/watch" icon={Watch} tint="move" title="Apple Watch и Здоровье" />
            <DayEnd hour={readDayEnd(profile.dayEndHour)} />
            <LowLine
              to="/profile/data"
              icon={DatabaseBackup}
              tint="ok"
              title="Данные и резервная копия"
            />
            <LowLine
              to="/profile/about"
              icon={Info}
              tint="dinner"
              title="О приложении"
              // the owner checks the version here after every update
              hint={`версия ${__APP_VERSION__}`}
            />
          </Panel>
        </nav>

        {/* kept, but not finished in the new design (docs/REDESIGN.md) */}
        <nav aria-label="В разработке">
          <Panel lines>
            <PanelStrip icon={FlaskConical} title="В разработке" />
            <LowLine to="/micros" icon={Pill} tint="vitamin" title="Витамины и минералы" />
          </Panel>
        </nav>
      </div>
    </section>
  );
}

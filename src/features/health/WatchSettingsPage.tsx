import { useLiveQuery } from 'dexie-react-hooks';
import { Watch } from 'lucide-react';
import { activityBetween } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import { updateProfile } from '../../lib/db/profileRepo';
import { addDays, formatShortDate, localDateString } from '../../lib/date';
import { formatNum } from '../../lib/format';
import { clampTrust, dayActivity } from '../../lib/health/activity';
import { ACTIVITY_DAYS, SHORTCUT_NAME } from '../../lib/health/activityText';
import { WATCH_TRUST } from '../../lib/nutrition/constants';
import { computeNorms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import { BackButton } from '../../ui/BackButton';
import { Card, Segmented, Warning } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { PageTitle } from '../../ui/Placeholder';
import { useToday } from '../../ui/useToday';
import { useProfileData } from '../profile/useProfileData';
import { ActivitySyncControls } from './ActivitySyncControls';
import { ShortcutGuide } from './ShortcutGuide';
import { MANUAL_KCAL_HINT } from './watchTexts';

const TRUST_OPTIONS = Array.from(
  { length: (WATCH_TRUST.max - WATCH_TRUST.min) / WATCH_TRUST.step + 1 },
  (_, i) => {
    const v = WATCH_TRUST.max - i * WATCH_TRUST.step;
    return { value: String(v), title: `${v}%` };
  },
);

function updatedLabel(at: number, today: string): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const day = localDateString(d);
  return day === today ? `сегодня в ${time}` : `${formatShortDate(day)} в ${time}`;
}

export function WatchSettingsPage() {
  const data = useProfileData();
  if (data.status === 'loading') return null;
  if (!data.profile) {
    return (
      <section>
        <BackButton to="/profile" label="Профиль" />
        <PageTitle>Apple Watch и Здоровье</PageTitle>
        <p className="text-muted">Сначала заполните профиль.</p>
      </section>
    );
  }
  return <WatchSettings profile={data.profile} weightKg={data.weightKg} />;
}

function WatchSettings({ profile, weightKg }: { profile: Profile; weightKg: number | undefined }) {
  const today = useToday();
  const first = addDays(today, -(ACTIVITY_DAYS - 1));
  const days = useLiveQuery(() => activityBetween(db, first, today), [first, today]);
  const enabled = profile.watch?.enabled === true;
  const trust = clampTrust(profile.watch?.trustPercent);
  const save = (patch: Partial<NonNullable<Profile['watch']>>) =>
    void updateProfile(db, { watch: { enabled, trustPercent: trust, ...patch } });
  // a manual kcal norm wins over the watch (§13): say so instead of silently ignoring the data
  const today0 = computeNorms(profile, weightKg, today);
  const manualKcal =
    today0.ok && today0.norms.overridden.kcal ? today0.norms.values.kcal : undefined;

  return (
    <section>
      <BackButton to="/profile" label="Профиль" />
      <PageTitle>Apple Watch и Здоровье</PageTitle>
      {manualKcal !== undefined && (
        <Warning>
          Норма калорий задана вручную ({formatNum(manualKcal, 0)} ккал), поэтому активность с часов
          на неё сейчас не влияет. {MANUAL_KCAL_HINT}
        </Warning>
      )}

      <Card>
        <div className="mb-3 flex items-center gap-3">
          <IconTile icon={Watch} tone="rose" />
          <p className="text-muted text-sm">
            Норма дня считается от вашей настоящей нагрузки: базовый обмен + «Активная энергия» с
            часов − дефицит для цели. Без данных часов — по уровню активности из профиля.
          </p>
        </div>
        <Segmented
          label="Учитывать активность с часов"
          value={enabled ? 'on' : 'off'}
          options={[
            { value: 'on', title: 'Учитывать' },
            { value: 'off', title: 'Не учитывать' },
          ]}
          onChange={(v) => save({ enabled: v === 'on' })}
        />
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">Доверие к часам</h2>
        <p className="text-muted mb-3 text-sm">
          Какую часть активной энергии считать. Часы нередко завышают расход: если вес стоит при
          соблюдении нормы, уменьшите. Сверяйтесь с «Фактическим расходом» в статистике.
        </p>
        <Segmented
          size="sm"
          label="Доверие к часам"
          value={String(trust)}
          options={TRUST_OPTIONS}
          onChange={(v) => save({ trustPercent: Number(v) })}
        />
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">Обновить из «Здоровья»</h2>
        <p className="text-muted text-sm">
          «Обновить» запускает команду «{SHORTCUT_NAME}» — она копирует активность за 7 дней.
          Вернитесь в Tracker и нажмите «Вставить». Повторная отправка не создаёт дублей.
        </p>
        <ActivitySyncControls compact />
        <details className="mt-3">
          <summary className="text-accent min-h-11 cursor-pointer py-2.5 text-sm font-medium">
            Как собрать команду
          </summary>
          <ShortcutGuide />
        </details>
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">Последние 7 дней</h2>
        {days && days.length > 0 && (
          <p className="text-muted mb-2 text-sm" data-testid="activity-updated">
            Обновлено {updatedLabel(Math.max(...days.map((d) => d.updatedAt)), today)}
          </p>
        )}
        {days && days.length > 0 ? (
          <ul className="grid gap-1.5 text-sm tabular-nums" data-testid="activity-days">
            {[...days].reverse().map((d) => {
              const act = dayActivity(
                { ...profile, watch: { enabled: true, trustPercent: trust } },
                d,
              );
              const r = act ? computeNorms(profile, weightKg, today, act) : undefined;
              return (
                <li key={d.date} className="flex items-baseline justify-between gap-3">
                  <span className="text-muted">
                    {d.date === today ? 'Сегодня' : formatShortDate(d.date)}
                  </span>
                  <span>
                    {formatNum(d.activeKcal, 0)} ккал
                    {r?.ok && manualKcal === undefined && (
                      <span className="text-muted">
                        {' '}
                        → норма {formatNum(r.norms.values.kcal, 0)}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted text-sm">Данных пока нет. Нажмите «Обновить».</p>
        )}
      </Card>
    </section>
  );
}

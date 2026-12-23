import { useLiveQuery } from 'dexie-react-hooks';
import { Watch, Wrench } from 'lucide-react';
import { useId } from 'react';
import { activityBetween } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import { updateProfile } from '../../lib/db/profileRepo';
import { addDays, formatShortDate, localDateString } from '../../lib/date';
import { formatNum } from '../../lib/format';
import { clampTrust, dayActivity } from '../../lib/health/activity';
import { ACTIVITY_DAYS } from '../../lib/health/activityText';
import { WATCH_TRUST } from '../../lib/nutrition/constants';
import { computeNorms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import { Segmented, Switch, Warning } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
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
  return (
    <section>
      <InnerTitle from="Профиль" to="/profile" title="Apple Watch и Здоровье" />
      {data.profile ? (
        <WatchSettings profile={data.profile} weightKg={data.weightKg} />
      ) : (
        <EmptyPanel>Сначала заполните профиль.</EmptyPanel>
      )}
    </section>
  );
}

function WatchSettings({ profile, weightKg }: { profile: Profile; weightKg: number | undefined }) {
  const today = useToday();
  const switchId = useId();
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
    <div className="space-y-2.5">
      {manualKcal !== undefined && (
        <Warning className="mb-2.5">
          Норма калорий задана вручную ({formatNum(manualKcal, 0)} ккал), поэтому активность с часов
          на неё сейчас не влияет. {MANUAL_KCAL_HINT}
        </Warning>
      )}

      <Panel>
        <PanelStrip icon={Watch} tint="move" title="Обновить из «Здоровья»" />
        <ActivitySyncControls />
        <Fold icon={Wrench} title="Как собрать команду">
          <ShortcutGuide />
        </Fold>
      </Panel>

      <Panel>
        <PanelStrip
          title="Последние 7 дней"
          hint={
            days &&
            days.length > 0 && (
              <span data-testid="activity-updated">
                <span className="narrow:hidden">Обновлено </span>
                {updatedLabel(Math.max(...days.map((d) => d.updatedAt)), today)}
              </span>
            )
          }
        />
        {days && days.length > 0 ? (
          <ul className="divide-border divide-y" data-testid="activity-days">
            {[...days].reverse().map((d) => {
              const act = dayActivity(
                { ...profile, watch: { enabled: true, trustPercent: trust } },
                d,
              );
              const r = act ? computeNorms(profile, weightKg, today, act) : undefined;
              return (
                <li
                  key={d.date}
                  className="text-body narrow:text-sm flex min-h-11 items-center justify-between gap-3 px-3.5"
                >
                  <span className="text-muted shrink-0">
                    {d.date === today ? 'Сегодня' : formatShortDate(d.date)}
                  </span>
                  <span className="text-right font-semibold">
                    {formatNum(d.activeKcal, 0)} ккал
                    {r?.ok && manualKcal === undefined && (
                      <span className="text-muted font-normal">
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
          <p className="text-muted p-3.5 text-sm">Данных пока нет. Нажмите «Обновить».</p>
        )}
      </Panel>

      <Panel lines label="Как считать">
        <div className="flex min-h-[46px] items-center gap-3 px-3.5">
          <label
            htmlFor={switchId}
            className="text-body narrow:text-sm min-w-0 flex-1 py-1.5 font-medium text-balance"
          >
            Учитывать активность с часов
          </label>
          <Switch id={switchId} checked={enabled} onChange={(on) => save({ enabled: on })} />
        </div>
        <Fold title="Доверие к часам" answer={`${trust}%`}>
          <TrayText>
            Какую часть активной энергии считать. Часы нередко завышают расход: если вес стоит при
            соблюдении нормы, уменьшите. Сверяйтесь со строкой «Настоящий расход» в «Статистике».
          </TrayText>
          <div className="-mx-2.5">
            <Segmented
              size="sm"
              label="Доверие к часам"
              value={String(trust)}
              options={TRUST_OPTIONS}
              onChange={(v) => save({ trustPercent: Number(v) })}
            />
          </div>
        </Fold>
        <Fold title="Как считается норма дня">
          <TrayText>
            Норма дня считается от вашей настоящей нагрузки: базовый обмен + «Активная энергия» с
            часов − дефицит для цели. Без данных часов — по уровню активности из профиля.
          </TrayText>
        </Fold>
      </Panel>
    </div>
  );
}

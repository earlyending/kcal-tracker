import { Flame } from 'lucide-react';
import type { ActivityRecord } from '../../lib/db/types';
import { formatShortDate, localDateString } from '../../lib/date';
import { formatNum } from '../../lib/format';
import type { Norms } from '../../lib/nutrition/norms';
import { Card } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import { ActivitySyncControls } from './ActivitySyncControls';
import { MANUAL_KCAL_HINT } from './watchTexts';

function updatedLabel(at: number, today: string): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const day = localDateString(d);
  return day === today ? `сегодня в ${time}` : `${formatShortDate(day)} в ${time}`;
}

/** Diary: Apple Watch Active Energy of the day and how it changed the norm (NUTRITION_MATH §13). */
export function ActivityCard({
  date,
  today,
  record,
  norms,
}: {
  date: string;
  today: string;
  record: ActivityRecord | undefined;
  norms: Norms | undefined;
}) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        <IconTile icon={Flame} tone="rose" />
        <div className="min-w-0 flex-1">
          <h2 className="leading-tight font-semibold">Активность</h2>
          <p className="text-muted text-xs tabular-nums" data-testid="activity-total">
            {record ? (
              <>
                <span className="text-text font-medium">{formatNum(record.activeKcal, 0)}</span>{' '}
                ккал с Apple Watch · обновлено {updatedLabel(record.updatedAt, today)}
              </>
            ) : (
              'нет данных за этот день'
            )}
          </p>
        </div>
      </div>
      <p className="text-muted mt-3 text-xs" data-testid="activity-explain">
        {norms?.overridden.kcal
          ? `Норма калорий задана вручную (${formatNum(norms.values.kcal, 0)} ккал), активность с часов на неё не влияет. ${MANUAL_KCAL_HINT}`
          : norms?.activitySource === 'watch'
            ? `Расход: ${norms.explanations.tdee}. Норма дня — от этого расхода.`
            : 'Без данных часов норма считается по уровню активности из профиля.'}
        {date === today &&
          !norms?.overridden.kcal &&
          ' Сегодня активность растёт — обновите после тренировки или вечером.'}
      </p>
      <ActivitySyncControls compact />
    </Card>
  );
}

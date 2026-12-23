import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatLongDate } from '../../lib/date';
import { activityBetween } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import { formatGrouped } from '../../lib/format';
import { periodStats, recentDates, totalsByDate, type DayStat } from '../../lib/nutrition/stats';
import type { Profile } from '../../lib/nutrition/types';
import { dayTargets } from '../../lib/nutrition/week';
import { plural } from '../../lib/plural';
import { cn } from '../../ui/cn';
import { LowLine } from '../../ui/Line';
import { Panel, PanelStrip } from '../../ui/Panel';
import { diaryPath } from '../diary/diaryParams';
import { dayLabel, dayWord, goesOn, weekday } from './words';

const DAYS = 45;

type Look = 'over' | 'under' | 'none' | 'ok';
/** Only a day that is not as usual has a colour; a day without records is as dark as a track. */
const BARS: Record<Look, string> = {
  ok: 'bg-spent',
  over: 'bg-danger',
  under: 'bg-warning',
  none: 'bg-segment',
};
const LEGEND: { look: Look; word: string }[] = [
  { look: 'over', word: 'перебор' },
  { look: 'under', word: 'недобор' },
  { look: 'none', word: 'нет записей' },
];

/** «Последние 45 дней»: a narrow bar for a day. A finger slides along them, the line below names the day and opens it. */
export function LastDays({
  target,
  today,
  profile,
  weightKg,
}: {
  target: number;
  today: string;
  profile: Profile;
  weightKg: number | undefined;
}) {
  const [chosen, setChosen] = useState<string>();
  const raw = useLiveQuery(async () => {
    const first = await db.log.orderBy('date').first();
    const dates = recentDates(first?.date, today, DAYS);
    const from = dates[0];
    if (!from) return { dates, entries: [], activity: [] };
    const [entries, activity] = await Promise.all([
      db.log.where('date').between(from, today, true, true).toArray(),
      activityBetween(db, from, today),
    ]);
    return { dates, entries, activity };
  }, [today]);
  // one day is no row yet
  if (!raw || raw.dates.length < 2) return null;

  const targets = dayTargets(profile, weightKg, today, raw.activity);
  const { days, counts } = periodStats(
    raw.dates,
    totalsByDate(raw.entries),
    (d) => targets.get(d) ?? target,
    today,
  );
  const last = days.length - 1;
  // today is not over: too little or nothing yet is no news
  const isOpen = (d: DayStat) => goesOn(d, today) || (d.date === today && d.status === 'none');
  const count = (look: Look) => days.filter((d) => d.status === look && !isOpen(d)).length;

  const found = days.findIndex((d) => d.date === chosen);
  const at = found < 0 ? last : found;
  const day = days[at] as DayStat;
  const kcal = day.kcal === undefined ? undefined : formatGrouped(day.kcal);

  const choose = (i: number) => setChosen(days[Math.min(last, Math.max(0, i))]?.date);
  function pick(e: PointerEvent<HTMLDivElement>) {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    if (width > 0) choose(Math.floor(((e.clientX - left) / width) * days.length));
  }
  function onKey(e: KeyboardEvent) {
    const step: Record<string, number> = {
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      PageDown: at - 7,
      PageUp: at + 7,
      Home: 0,
      End: last,
    };
    const to = step[e.key];
    if (to === undefined) return;
    e.preventDefault();
    choose(to);
  }

  return (
    <Panel>
      <PanelStrip
        title={`${plural(days.length, 'Последний', 'Последние', 'Последние')} ${days.length} ${plural(days.length, 'день', 'дня', 'дней')}`}
        answer={counts.ok}
        unit="в норме"
      />
      <div className="px-3.5 pb-2.5">
        <div
          role="slider"
          tabIndex={0}
          aria-label="День"
          aria-valuemin={1}
          aria-valuemax={days.length}
          aria-valuenow={at + 1}
          aria-valuetext={dayLabel(day, today, kcal ?? '')}
          onKeyDown={onKey}
          onPointerDown={pick}
          onPointerMove={(e) => {
            if (e.buttons > 0) pick(e);
          }}
          className="flex h-[52px] touch-pan-y items-stretch rounded-md pt-3 pb-1 select-none"
          data-testid="last-days"
        >
          {days.map((d, i) => (
            <span key={d.date} className="relative flex-1 px-px" data-look={d.status}>
              <span
                className={cn(
                  'block h-full rounded-[2px]',
                  d.date === today
                    ? cn('border-[1.5px]', d.status === 'over' ? 'border-danger' : 'border-axis')
                    : BARS[d.status],
                )}
              />
              {i === found && (
                <span className="bg-text absolute -top-2 left-1/2 size-1.5 -translate-x-1/2 rounded-full" />
              )}
            </span>
          ))}
        </div>
        <p className="text-axis flex justify-between text-xs" aria-hidden="true">
          <span>{formatLongDate(raw.dates[0] as string, today)}</span>
          <span>сегодня</span>
        </p>
        <p className="text-muted narrow:gap-x-2.5 mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {LEGEND.map(({ look, word }) => (
            <span key={look} className="flex items-center gap-1.5 whitespace-nowrap">
              <i aria-hidden="true" className={cn('size-2 rounded-full', BARS[look])} />
              {word} <b className="text-text font-semibold">{count(look)}</b>
            </span>
          ))}
        </p>
      </div>
      <LowLine
        to={diaryPath(day.date)}
        title={
          day.date === today ? (
            'Сегодня'
          ) : (
            <>
              {/* at 320 px the word «перебор» needs the room more */}
              <span className="narrow:hidden">{weekday(day.date)}, </span>
              {formatLongDate(day.date, today)}
            </>
          )
        }
        {...(kcal === undefined
          ? { hint: 'нет записей' }
          : { hint: dayWord(day, today) || undefined, answer: kcal, unit: 'ккал' })}
      />
    </Panel>
  );
}

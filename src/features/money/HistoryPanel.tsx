import { TrendingDown, TrendingUp } from 'lucide-react';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { nearestIndex, niceTicks, scaleLinear } from '../../lib/chart';
import { daysBetween } from '../../lib/date';
import type { CapitalPoint } from '../../lib/finance/capital';
import type { ViewCurrency } from '../../lib/finance/convert';
import { addMonths } from '../../lib/finance/recurring';
import { formatNum } from '../../lib/format';
import { Panel, PanelStrip } from '../../ui/Panel';
import { useCalendarToday } from '../../ui/useToday';
import { useWidth } from '../stats/useWidth';
import { axisUnit } from './axisUnit';
import { monthOf, monthShort, moneyText, shortDate } from './words';

const H = 194;
const PAD = { top: 16, right: 20, bottom: 32, left: 64 };
/** «авг» needs so much place on the axis */
const LABEL_WIDTH = 36;

/** Months under the line; a short history has only its first and last day. */
function axisMarks(first: string, last: string, x: (date: string) => number) {
  const marks: { at: number; text: string; end?: boolean }[] = [];
  let month = `${first.slice(0, 7)}-01`;
  if (month < first) month = addMonths(month, 1);
  for (; month <= last; month = addMonths(month, 1)) {
    const at = x(month);
    if (marks.length === 0 || at - (marks.at(-1)?.at ?? 0) >= LABEL_WIDTH) {
      const january = month.slice(5, 7) === '01';
      marks.push({ at, text: january ? month.slice(0, 4) : monthShort(month) });
    }
  }
  return marks;
}

/** «История»: one line over time. A tap or a drag reads a day, the last day brings the growth back. */
export function HistoryPanel({
  points,
  currency,
}: {
  points: CapitalPoint[];
  currency: ViewCurrency;
}) {
  const today = useCalendarToday();
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number>();
  const first = points[0] as CapitalPoint;
  const last = points.at(-1) as CapitalPoint;
  const values = points.map((p) => p.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  // a flat line stays flat: small changes are not blown up to the full height
  const room = Math.max(0, (high * 0.1 - (high - low)) / 2);
  const ticks = niceTicks(Math.max(Math.min(0, low), low - room), high + room, 3);
  const top = ticks.at(-1) ?? high;
  const unit = axisUnit(top);
  const y = scaleLinear(ticks[0] ?? 0, top, H - PAD.bottom, PAD.top);
  const x = scaleLinear(0, daysBetween(first.date, last.date), PAD.left, width - PAD.right);
  const xOf = (date: string) => x(daysBetween(first.date, date));
  const xs = points.map((p) => xOf(p.date));
  const end = points.length - 1;
  const shown = Math.min(active ?? end, end);
  const cur = points[shown] as CapitalPoint;
  const curX = xs[shown] as number;
  const growth = last.value - first.value;
  const reading = shown !== end;
  const months = axisMarks(first.date, last.date, xOf);
  const marks =
    months.length >= 2
      ? months
      : [
          { at: PAD.left, text: shortDate(first.date, today) },
          { at: width - PAD.right, text: shortDate(last.date, today), end: true },
        ];

  const choose = (i: number) => setActive(i === end ? undefined : i);
  function pick(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    choose(nearestIndex(xs, ((e.clientX - box.left) / box.width) * width));
  }
  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === 'ArrowLeft') choose(Math.max(0, shown - 1));
    else if (e.key === 'ArrowRight') choose(Math.min(end, shown + 1));
    else return;
    e.preventDefault();
  }

  return (
    <Panel>
      <PanelStrip
        icon={growth < 0 ? TrendingDown : TrendingUp}
        title="История"
        note={
          <span data-testid="capital-readout">
            {reading
              ? shortDate(cur.date, today)
              : `с ${first.date.slice(8) === '01' ? monthOf(first.date) : shortDate(first.date, today)}`}
          </span>
        }
        answer={
          <span aria-live="polite">
            {reading
              ? moneyText(cur.value, currency)
              : `${growth > 0 ? '+' : ''}${moneyText(growth, currency)}`}
          </span>
        }
      />
      <div ref={ref}>
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={`Капитал с ${shortDate(first.date, today)} по ${shortDate(last.date, today)}: от ${moneyText(first.value, currency)} до ${moneyText(last.value, currency)}`}
          tabIndex={0}
          onKeyDown={onKey}
          onPointerDown={pick}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'mouse') pick(e);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setActive(undefined);
          }}
          className="block touch-pan-y select-none"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--color-border)"
              />
              <text
                x={PAD.left - 8}
                y={y(t) + 4}
                textAnchor="end"
                fontSize={12}
                fill="var(--color-axis)"
              >
                {`${formatNum(t / unit.divide, 2)}\u00a0${unit.word.trim() || (currency === 'USD' ? '$' : '₽')}`}
              </text>
            </g>
          ))}
          {marks.map((m) => (
            <text
              key={m.at}
              x={m.at}
              y={H - 11}
              fontSize={12}
              textAnchor={'end' in m && m.end ? 'end' : months.length >= 2 ? 'middle' : 'start'}
              fill="var(--color-axis)"
            >
              {m.text}
            </text>
          ))}
          {reading && (
            <line
              x1={curX}
              x2={curX}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="var(--color-muted)"
            />
          )}
          <path
            d={points
              .map(
                (p, i) =>
                  `${i === 0 ? 'M' : 'L'}${(xs[i] as number).toFixed(1)},${y(p.value).toFixed(1)}`,
              )
              .join('')}
            fill="none"
            stroke="var(--color-text)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle
            cx={curX}
            cy={y(cur.value)}
            r={5}
            fill="var(--color-text)"
            stroke="var(--color-surface)"
            strokeWidth={2}
          />
        </svg>
      </div>
    </Panel>
  );
}

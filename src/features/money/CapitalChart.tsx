import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { nearestIndex, niceTicks, scaleLinear } from '../../lib/chart';
import { daysBetween, formatShortDate } from '../../lib/date';
import { formatNum } from '../../lib/format';
import type { CapitalPoint } from '../../lib/finance/capital';
import type { ViewCurrency } from '../../lib/finance/convert';
import { formatMoney } from '../../lib/finance/money';
import { useWidth } from '../stats/useWidth';
import { axisUnit } from './axisUnit';

const H = 180;
const PAD = { top: 12, right: 12, bottom: 24, left: 40 };

/** Capital over time: one line, tap or drag to read a day. */
export function CapitalChart({
  points,
  currency,
  today,
}: {
  points: CapitalPoint[];
  currency: ViewCurrency;
  today: string;
}) {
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
  const xs = points.map((p) => x(daysBetween(first.date, p.date)));
  const shown = Math.min(active ?? points.length - 1, points.length - 1);
  const cur = points[shown] as CapitalPoint;
  const curX = xs[shown] as number;

  function pick(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(nearestIndex(xs, ((e.clientX - box.left) / box.width) * width));
  }
  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === 'ArrowLeft') setActive(Math.max(0, shown - 1));
    else if (e.key === 'ArrowRight') setActive(Math.min(points.length - 1, shown + 1));
    else return;
    e.preventDefault();
  }

  return (
    <div ref={ref}>
      <p className="mb-1 flex text-sm" aria-live="polite" data-testid="capital-readout">
        <span className="font-semibold tabular-nums">{formatMoney(cur.value, currency)}</span>
        <span className="text-muted">&nbsp;· {formatShortDate(cur.date, today)}</span>
        <span className="text-muted ml-auto text-xs">
          {unit.word}
          {currency === 'USD' ? '$' : '₽'}
        </span>
      </p>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`Капитал с ${formatShortDate(first.date, today)} по ${formatShortDate(last.date, today)}: от ${formatMoney(first.value, currency)} до ${formatMoney(last.value, currency)}`}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={pick}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'mouse') pick(e);
        }}
        className="touch-pan-y outline-none select-none"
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
              x={PAD.left - 6}
              y={y(t) + 4}
              textAnchor="end"
              fontSize={11}
              fill="var(--color-muted)"
            >
              {formatNum(t / unit.divide, 2)}
            </text>
          </g>
        ))}
        <text x={PAD.left} y={H - 6} fontSize={11} fill="var(--color-muted)">
          {formatShortDate(first.date, today)}
        </text>
        <text
          x={width - PAD.right}
          y={H - 6}
          fontSize={11}
          textAnchor="end"
          fill="var(--color-muted)"
        >
          {formatShortDate(last.date, today)}
        </text>
        <line
          x1={curX}
          x2={curX}
          y1={PAD.top}
          y2={H - PAD.bottom}
          stroke="var(--color-muted)"
          opacity={0.5}
        />
        <path
          d={points
            .map(
              (p, i) =>
                `${i === 0 ? 'M' : 'L'}${(xs[i] as number).toFixed(1)},${y(p.value).toFixed(1)}`,
            )
            .join('')}
          fill="none"
          stroke="var(--color-chart)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx={curX}
          cy={y(cur.value)}
          r={5}
          fill="var(--color-chart)"
          stroke="var(--color-surface)"
          strokeWidth={2}
        />
      </svg>
    </div>
  );
}

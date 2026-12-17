import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { daysBetween, formatShortDate } from '../../lib/date';
import { formatNum } from '../../lib/format';
import { nearestIndex, niceTicks, scaleLinear } from '../../lib/chart';
import type { TrendPoint } from '../../lib/nutrition/weight';

const H = 200;
const PAD = { top: 12, right: 12, bottom: 24, left: 36 };

/** Width of the element, following rotation / resize (falls back to 340 where unsupported). */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      if (e && e.contentRect.width > 0) setWidth(Math.round(e.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Weigh-ins (grey context dots) + 7-day trend (accent line) + optional target (dashed reference).
 * Tap or drag to read a day; the list under the chart is the table view.
 */
export function WeightChart({ points, targetKg }: { points: TrendPoint[]; targetKg?: number }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number>();
  if (points.length === 0) return null;

  const first = points[0] as TrendPoint;
  const last = points[points.length - 1] as TrendPoint;
  const values = points.flatMap((p) => [p.kg, p.trend]);
  if (targetKg !== undefined) values.push(targetKg);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 4);
  const y = scaleLinear(ticks[0] ?? 0, ticks[ticks.length - 1] ?? 1, H - PAD.bottom, PAD.top);
  const span = daysBetween(first.date, last.date);
  const x = scaleLinear(0, span, PAD.left, width - PAD.right);
  const xs = points.map((p) => x(daysBetween(first.date, p.date)));
  const trendPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${(xs[i] as number).toFixed(1)},${y(p.trend).toFixed(1)}`)
    .join('');
  const shown = active ?? points.length - 1;
  const cur = points[shown] as TrendPoint;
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
      <p className="mb-1 text-sm" aria-live="polite" data-testid="weight-readout">
        <span className="font-semibold tabular-nums">{formatNum(cur.kg, 1)} кг</span>
        <span className="text-muted">
          {' '}
          · тренд {formatNum(cur.trend, 1)} · {formatShortDate(cur.date)}
        </span>
      </p>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`График веса с ${formatShortDate(first.date)} по ${formatShortDate(last.date)}: от ${formatNum(first.kg, 1)} до ${formatNum(last.kg, 1)} кг, тренд ${formatNum(last.trend, 1)} кг`}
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
              strokeWidth={1}
            />
            <text
              x={PAD.left - 6}
              y={y(t) + 4}
              textAnchor="end"
              fontSize={11}
              fill="var(--color-muted)"
              className="tabular-nums"
            >
              {formatNum(t, 1)}
            </text>
          </g>
        ))}
        <text x={PAD.left} y={H - 6} fontSize={11} fill="var(--color-muted)">
          {formatShortDate(first.date)}
        </text>
        {span > 0 && (
          <text
            x={width - PAD.right}
            y={H - 6}
            fontSize={11}
            textAnchor="end"
            fill="var(--color-muted)"
          >
            {formatShortDate(last.date)}
          </text>
        )}
        {targetKg !== undefined && (
          <g>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(targetKg)}
              y2={y(targetKg)}
              stroke="var(--color-muted)"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={width - PAD.right}
              y={y(targetKg) - 5}
              textAnchor="end"
              fontSize={11}
              fill="var(--color-muted)"
            >
              цель {formatNum(targetKg, 1)} кг
            </text>
          </g>
        )}
        <line
          x1={curX}
          x2={curX}
          y1={PAD.top}
          y2={H - PAD.bottom}
          stroke="var(--color-muted)"
          strokeWidth={1}
          opacity={0.5}
        />
        {points.map((p, i) => (
          <circle
            key={p.date}
            cx={xs[i]}
            cy={y(p.kg)}
            r={4}
            fill="var(--color-muted)"
            stroke="var(--color-surface)"
            strokeWidth={2}
          />
        ))}
        <path
          d={trendPath}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx={curX}
          cy={y(cur.trend)}
          r={5}
          fill="var(--color-accent)"
          stroke="var(--color-surface)"
          strokeWidth={2}
        />
      </svg>
      <div className="text-muted mt-1 flex gap-4 text-xs">
        <span className="flex items-center gap-1">
          <svg width="10" height="10" aria-hidden="true">
            <circle cx="5" cy="5" r="4" fill="var(--color-muted)" />
          </svg>
          взвешивания
        </span>
        <span className="flex items-center gap-1">
          <svg width="16" height="10" aria-hidden="true">
            <line x1="1" x2="15" y1="5" y2="5" stroke="var(--color-accent)" strokeWidth="2" />
          </svg>
          тренд (среднее за 7 дней)
        </span>
      </div>
    </div>
  );
}

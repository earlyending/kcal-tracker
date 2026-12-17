import { useState, type KeyboardEvent } from 'react';
import { formatNum } from '../../lib/format';
import { niceTicks, scaleLinear } from '../../lib/chart';
import type { DayStat } from '../../lib/nutrition/stats';
import { useWidth } from './useWidth';

const H = 180;
const PAD = { top: 16, right: 8, bottom: 22, left: 40 };

/**
 * Calories per day (columns) with the goal as a dashed reference line.
 * Tap a column to read it; the period tiles and the calendar carry the same values.
 */
export function KcalChart({
  days,
  target,
  xLabel,
  dayTitle,
}: {
  days: DayStat[];
  target: number;
  /** Axis label for the i-th day, or '' to skip it */
  xLabel: (d: DayStat, i: number) => string;
  dayTitle: (d: DayStat) => string;
}) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number>();
  const max = Math.max(target, ...days.map((d) => d.kcal ?? 0));
  const ticks = niceTicks(0, max * 1.05, 4);
  const top = ticks[ticks.length - 1] ?? max;
  const y = scaleLinear(0, top, H - PAD.bottom, PAD.top);
  const slot = (width - PAD.left - PAD.right) / days.length;
  const barW = Math.max(3, Math.min(24, slot - 2)); // ≤ 24 px, 2 px gap between neighbours
  const cx = (i: number) => PAD.left + slot * i + slot / 2;
  const cur = active !== undefined ? days[active] : undefined;

  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    const i = active ?? days.length - 1;
    if (e.key === 'ArrowLeft') setActive(Math.max(0, i - 1));
    else if (e.key === 'ArrowRight') setActive(Math.min(days.length - 1, i + 1));
    else return;
    e.preventDefault();
  }

  return (
    <div ref={ref}>
      <p className="mb-1 min-h-5 text-sm" aria-live="polite" data-testid="kcal-readout">
        {cur ? (
          <>
            <span className="font-semibold tabular-nums">
              {cur.kcal === undefined ? 'нет записей' : `${formatNum(cur.kcal, 0)} ккал`}
            </span>
            <span className="text-muted"> · {dayTitle(cur)}</span>
          </>
        ) : (
          <span className="text-muted">Нажмите на столбик, чтобы увидеть день</span>
        )}
      </p>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`Калории по дням, цель ${formatNum(target, 0)} ккал`}
        tabIndex={0}
        onKeyDown={onKey}
        className="outline-none select-none"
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
            >
              {formatNum(t, 0)}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const h = d.kcal === undefined ? 0 : y(0) - y(d.kcal);
          const r = Math.min(4, barW / 2, h);
          const x0 = cx(i) - barW / 2;
          const yTop = y(0) - h;
          return (
            <g key={d.date}>
              {h > 0 && (
                <path
                  d={`M${x0},${y(0)}V${yTop + r}Q${x0},${yTop} ${x0 + r},${yTop}H${x0 + barW - r}Q${x0 + barW},${yTop} ${x0 + barW},${yTop + r}V${y(0)}Z`}
                  fill="var(--color-accent)"
                  opacity={active === undefined || active === i ? 1 : 0.55}
                />
              )}
              {xLabel(d, i) && (
                <text
                  x={cx(i)}
                  y={H - 6}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--color-muted)"
                >
                  {xLabel(d, i)}
                </text>
              )}
              {/* hit area: the whole column slot, bigger than the bar */}
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={H - PAD.top - PAD.bottom}
                fill="transparent"
                onPointerDown={() => setActive(i)}
                data-testid="kcal-bar"
              />
            </g>
          );
        })}
        <line
          x1={PAD.left}
          x2={width - PAD.right}
          y1={y(target)}
          y2={y(target)}
          stroke="var(--color-muted)"
          strokeWidth={1.5}
          strokeDasharray="6 4"
          pointerEvents="none"
        />
        <text
          x={width - PAD.right}
          y={y(target) - 5}
          textAnchor="end"
          fontSize={11}
          fill="var(--color-muted)"
          pointerEvents="none"
        >
          цель {formatNum(target, 0)}
        </text>
      </svg>
    </div>
  );
}

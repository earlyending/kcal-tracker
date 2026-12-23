import type { Meal } from '../../lib/db/types';
import { formatGrouped } from '../../lib/format';
import { PartsBar } from '../../ui/Bar';
import { cn } from '../../ui/cn';

/** «После этого останется 391 ккал»: does this food fit into the day? Without a norm there is nothing to say. */
export function AfterThis({
  eaten,
  adding,
  target,
  meal,
}: {
  /** Kcal already written on the day */
  eaten: number;
  /** Kcal of this food; undefined if its data has none */
  adding: number | undefined;
  target: number | undefined;
  meal: Meal;
}) {
  if (target === undefined) return null;
  if (adding === undefined) {
    return (
      <p className="text-muted text-sm text-pretty">
        Калорий в данных нет, остаток дня не посчитать.
      </p>
    );
  }
  const left = Math.round(target - eaten - adding);
  return (
    <div>
      <p className="text-body flex items-baseline justify-between gap-2">
        <span className="text-muted">После этого</span>
        <b className={cn('font-semibold', left < 0 && 'text-danger')} data-testid="dish-left">
          {left < 0
            ? `перебор ${formatGrouped(-left)}\u00a0ккал`
            : `останется ${formatGrouped(left)}\u00a0ккал`}
        </b>
      </p>
      <PartsBar
        size="parts"
        parts={[
          { tint: 'spent', value: eaten },
          { tint: meal, value: adding },
        ]}
        goal={target}
        className="mt-2 mb-1"
      />
    </div>
  );
}

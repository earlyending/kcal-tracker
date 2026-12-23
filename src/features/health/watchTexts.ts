import type { Norms } from '../../lib/nutrition/norms';
import { formatNum } from '../../lib/format';

/** Where to switch a manual kcal norm off again (it wins over Apple Watch, NUTRITION_MATH §13). */
export const MANUAL_KCAL_HINT =
  'Вернуть расчёт: Профиль → «Настроить норму вручную» → у калорий «вернуть расчёт» → «Сохранить».';

/** How the watch changed the norm of a day (NUTRITION_MATH §13): the tray of «За день». How to switch a manual norm off says the screen of the watch. */
export function activityExplained(norms: Norms, isToday: boolean): string {
  if (norms.overridden.kcal) {
    return `Норма калорий задана вручную (${formatNum(norms.values.kcal, 0)} ккал), активность с часов на неё не влияет.`;
  }
  const base =
    norms.activitySource === 'watch'
      ? `Расход: ${norms.explanations.tdee}. Норма дня — от этого расхода.`
      : 'Без данных часов норма считается по уровню активности из профиля.';
  return isToday
    ? `${base} Сегодня активность растёт — обновите после тренировки или вечером.`
    : base;
}

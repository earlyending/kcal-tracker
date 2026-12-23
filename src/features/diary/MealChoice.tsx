import type { Meal } from '../../lib/db/types';
import { ChoiceCells } from '../../ui/Cells';
import { mealTitle } from './diaryParams';
import { MEAL_ICONS, MEAL_ORDER } from './meals';

const OPTIONS = MEAL_ORDER.map((value) => ({
  value,
  title: mealTitle(value),
  icon: MEAL_ICONS[value],
  tint: value,
}));

/** The meal of an entry, chosen the same way on every screen that writes food. */
export function MealChoice({ value, onChange }: { value: Meal; onChange: (meal: Meal) => void }) {
  return <ChoiceCells label="Приём пищи" value={value} options={OPTIONS} onChange={onChange} />;
}

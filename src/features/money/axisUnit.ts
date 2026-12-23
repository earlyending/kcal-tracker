/** Axis numbers stay short: «150» with «тыс. ₽» in the legend. */
export function axisUnit(top: number): { divide: number; word: string } {
  if (top >= 1_000_000) return { divide: 1_000_000, word: 'млн ' };
  if (top >= 2000) return { divide: 1000, word: 'тыс. ' };
  return { divide: 1, word: '' };
}

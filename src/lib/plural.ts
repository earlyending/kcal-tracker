/** Russian plural: 1 день, 2 дня, 5 дней, 11 дней, 21 день. */
export function plural(n: number, one: string, few: string, many: string): string {
  const [d, h] = [Math.abs(n) % 10, Math.abs(n) % 100];
  if (d === 1 && h !== 11) return one;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}

import { Minus, Plus } from 'lucide-react';
import type { Nutrients } from '../../lib/db/types';
import { formatGrouped, formatNum, parseDecimal } from '../../lib/format';
import { cn } from '../../ui/cn';
import { Button } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { Key } from '../../ui/Bar';

export const MAX_G = 5000;

/** What one press on «−» and «+» means */
export type AmountUnit = { suffix: string; step: number; stepName: string };
const GRAMS: AmountUnit = { suffix: 'г', step: 10, stepName: '10 г' };

/** «− 170 г +» and the kcal of this amount. */
export function AmountRow({
  text,
  onChange,
  invalid,
  label = 'Сколько граммов',
  kcal,
  unit = GRAMS,
}: {
  text: string;
  onChange: (text: string) => void;
  invalid: boolean;
  label?: string;
  kcal: number | undefined;
  unit?: AmountUnit;
}) {
  const step = (by: number) =>
    onChange(formatNum(Math.min(MAX_G, Math.max(0, (parseDecimal(text) ?? 0) + by))));
  return (
    <div className="narrow:gap-1.5 flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="icon"
        aria-label={`Меньше на ${unit.stepName}`}
        onClick={() => step(-unit.step)}
      >
        <Minus className="size-5" aria-hidden="true" />
      </Button>
      <label className="narrow:w-[76px] relative w-[104px]">
        <input
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          aria-label={label}
          aria-invalid={invalid}
          value={text}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className={cn(inputClass(invalid), 'narrow:pr-7 narrow:pl-2 pr-9 pl-3 text-center')}
        />
        <span
          className="text-muted pointer-events-none narrow:right-3 absolute inset-y-0 right-4 flex items-center"
          aria-hidden="true"
        >
          {unit.suffix}
        </span>
      </label>
      <Button
        variant="secondary"
        size="icon"
        aria-label={`Больше на ${unit.stepName}`}
        onClick={() => step(unit.step)}
      >
        <Plus className="size-5" aria-hidden="true" />
      </Button>
      <KcalOf kcal={kcal} className="ml-auto" />
    </div>
  );
}

export function KcalOf({ kcal, className }: { kcal: number | undefined; className?: string }) {
  return (
    <b
      className={cn('narrow:text-lg text-xl font-semibold whitespace-nowrap', className)}
      data-testid="dish-kcal"
    >
      {kcal === undefined ? '—' : formatGrouped(kcal)}
      <small className="text-note text-muted ml-1 font-normal">ккал</small>
    </b>
  );
}

const MACROS = [
  { key: 'protein', title: 'Белки' },
  { key: 'fat', title: 'Жиры' },
  { key: 'carbs', title: 'Углеводы' },
] as const;

/** Protein, fat and carbs of an amount, «—» where the product has no data. */
export function MacroTrio({ n }: { n: Nutrients }) {
  return (
    <dl className="grid grid-cols-3 gap-2">
      {MACROS.map(({ key, title }) => (
        <div key={key} className="flex flex-col-reverse">
          <dt className="text-muted text-note whitespace-nowrap">
            <Key tint={key} className="mr-1.5" />
            {title}
          </dt>
          <dd className="text-body font-semibold">
            {n[key] === undefined ? '—' : `${formatNum(n[key])}\u00a0г`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

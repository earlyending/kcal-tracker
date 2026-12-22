import { useState } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../../lib/finance/claudePrompt';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { TextInput } from '../../ui/controls';

const OWN = '\u0000own';

/** Category from the usual list, the ones already used, or the owner's own name. */
export function CategorySelect({
  id,
  side,
  used,
  value,
  onChange,
}: {
  id: string;
  side: 'spending' | 'income';
  /** Categories found in the operations, the most frequent first */
  used: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const known = [
    ...new Set([...used, ...(side === 'spending' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES)]),
  ];
  const options = value && !typing && !known.includes(value) ? [value, ...known] : known;
  return (
    <>
      <select
        id={id}
        value={typing ? OWN : value}
        onChange={(e) => {
          const own = e.target.value === OWN;
          setTyping(own);
          onChange(own ? '' : e.target.value);
        }}
        className={cn(inputClass(), 'min-h-12 w-full appearance-none truncate')}
      >
        <option value="">Без категории</option>
        {options.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
        <option value={OWN}>Своя категория…</option>
      </select>
      {typing && (
        <div className="mt-2">
          <label htmlFor={`${id}-own`} className="sr-only">
            Название своей категории
          </label>
          <TextInput
            id={`${id}-own`}
            value={value}
            onChange={onChange}
            placeholder="Название категории"
          />
        </div>
      )}
    </>
  );
}

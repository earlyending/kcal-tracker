import { useLiveQuery } from 'dexie-react-hooks';
import { Droplet, Plus, Undo2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { db } from '../../lib/db/db';
import { addWater, deleteWater, restoreWater, waterForDay } from '../../lib/db/waterRepo';
import { formatNum, parseDecimal } from '../../lib/format';
import { WATER_GLASS_ML } from '../../lib/nutrition/constants';
import { isValidDrinkMl, sumWaterMl } from '../../lib/nutrition/water';
import { Button } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { Card } from '../../ui/controls';
import { useToast } from '../../ui/Toast';

const MAX_GLASSES = 12;

/** Water of the day: «+250 мл», own amount, undo; glasses show the way to the goal. */
export function WaterCard({ date, goalMl }: { date: string; goalMl: number }) {
  const toast = useToast();
  const drinks = useLiveQuery(() => waterForDay(db, date), [date]);
  const [custom, setCustom] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  if (!drinks) return null;

  const total = sumWaterMl(drinks);
  const glasses = Math.min(MAX_GLASSES, Math.max(1, Math.ceil(goalMl / WATER_GLASS_ML)));
  const done = total >= goalMl;

  async function add(ml: number) {
    const entry = await addWater(db, date, ml);
    if (!entry) return;
    toast({
      text: `+${formatNum(entry.ml, 0)} мл воды`,
      actionLabel: 'Отменить',
      onAction: () => void deleteWater(db, entry.id),
    });
  }

  async function removeLast() {
    const last = drinks?.at(-1);
    if (!last) return;
    const removed = await deleteWater(db, last.id);
    if (removed) {
      toast({
        text: `Убрано ${formatNum(removed.ml, 0)} мл`,
        actionLabel: 'Отменить',
        onAction: () => void restoreWater(db, removed),
      });
    }
  }

  function submitCustom(e: FormEvent) {
    e.preventDefault();
    const ml = parseDecimal(text);
    if (ml === undefined || !isValidDrinkMl(ml)) {
      setError('Введите от 1 до 3000 мл');
      return;
    }
    setCustom(false);
    setText('');
    setError(undefined);
    void add(ml);
  }

  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-sky-400/12 text-sky-300 ring-1 ring-white/[0.06] ring-inset">
          <Droplet className="duotone size-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="leading-tight font-semibold">Вода</h2>
          <p className="text-muted text-xs tabular-nums" data-testid="water-total">
            <span className={cn('font-medium', done ? 'text-sky-300' : 'text-text')}>
              {formatNum(total, 0)}
            </span>{' '}
            из {formatNum(goalMl, 0)} мл{done ? ' · цель выполнена' : ''}
          </p>
        </div>
        {total > 0 && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Убрать последнюю запись воды"
            onClick={() => void removeLast()}
          >
            <Undo2 className="text-muted size-5" aria-hidden="true" />
          </Button>
        )}
        <Button size="sm" className="min-h-10 px-3.5" onClick={() => void add(WATER_GLASS_ML)}>
          <Plus className="size-4" style={{ strokeWidth: 2.5 }} aria-hidden="true" />
          {WATER_GLASS_ML} мл
        </Button>
      </div>

      <div
        className="mt-3 flex gap-1"
        role="progressbar"
        aria-label="Вода"
        aria-valuemin={0}
        aria-valuemax={goalMl}
        aria-valuenow={Math.round(total)}
      >
        {Array.from({ length: glasses }, (_, i) => {
          const filled = total >= i * WATER_GLASS_ML + WATER_GLASS_ML / 2;
          return (
            <Droplet
              key={i}
              aria-hidden="true"
              className={cn(
                'size-6 flex-1 transition-colors',
                filled ? 'fill-sky-400/80 text-sky-300' : 'text-white/15',
              )}
            />
          );
        })}
      </div>

      {custom ? (
        <form onSubmit={submitCustom} className="mt-3 flex gap-2">
          <input
            aria-label="Сколько мл воды"
            inputMode="numeric"
            autoComplete="off"
            placeholder="мл"
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(undefined);
            }}
            className={cn(inputClass(Boolean(error)), 'flex-1')}
          />
          <Button type="submit" size="lg">
            Добавить
          </Button>
          <Button type="button" size="lg" variant="ghost" onClick={() => setCustom(false)}>
            Отмена
          </Button>
        </form>
      ) : (
        <button
          type="button"
          className="text-accent -mb-2 flex min-h-11 items-center text-sm font-medium"
          onClick={() => setCustom(true)}
        >
          Свой объём
        </button>
      )}
      {error && <p className="text-danger mt-1.5 text-sm">{error}</p>}
    </Card>
  );
}

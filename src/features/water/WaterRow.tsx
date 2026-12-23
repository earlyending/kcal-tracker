import { Check, Droplet, Info, Plus, Undo2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { db } from '../../lib/db/db';
import type { WaterEntry } from '../../lib/db/types';
import { addWater, deleteWater, restoreWater } from '../../lib/db/waterRepo';
import { formatGrouped, parseDecimal } from '../../lib/format';
import { WATER_GLASS_ML } from '../../lib/nutrition/constants';
import { isValidDrinkMl, sumWaterMl } from '../../lib/nutrition/water';
import { Bar } from '../../ui/Bar';
import { Button } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { FoldArrow, Tray } from '../../ui/Fold';
import { Panel } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { useToast } from '../../ui/Toast';
import { useFold } from '../../ui/useFold';
import { prefersStill } from '../../ui/scroll';
import { useRolling } from './useRolling';

/** After the arrow back goes, its place takes no press: a quick one more must not hit what lies below. */
const DEAD_MS = 1000;

/** The droplet shrinks a little and comes back; a quick second press goes on from where it is, without a jump. */
function squeeze(drop: SVGSVGElement | null) {
  if (!drop?.animate || prefersStill()) return;
  drop.animate(
    [
      { transform: getComputedStyle(drop).transform, easing: 'ease-out' },
      { transform: 'scale(0.72)', offset: 0.35, easing: 'ease-out' },
      { transform: 'none' },
    ],
    { duration: 300 },
  );
}

/** A drink of this visit; it is taken back even if the phone is still saving it. */
type Press = { ml: number; saved: Promise<WaterEntry | undefined> };

/** «Своё, мл»: a sum outside 1–3 000 is refused with words, never cut. */
function OwnAmount({ onAdd }: { onAdd: (ml: number) => void }) {
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  const errorId = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    const ml = parseDecimal(text.replace(/\s/g, ''));
    if (ml === undefined || !isValidDrinkMl(ml)) setWrong(true);
    else onAdd(ml);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap gap-1.5">
      <input
        aria-label="Своё количество воды, мл"
        aria-invalid={wrong}
        aria-describedby={wrong ? errorId : undefined}
        inputMode="numeric"
        autoComplete="off"
        placeholder="Своё, мл"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setWrong(false);
        }}
        className={cn(inputClass(wrong), 'w-0 min-w-0 flex-1 px-3.5')}
      />
      <Button type="submit" variant="secondary" size="sm">
        Добавить
      </Button>
      {wrong && (
        <p
          id={errorId}
          role="alert"
          className="flex basis-full items-center gap-1.5 text-sm font-medium"
        >
          <Info className="size-[18px] shrink-0" aria-hidden="true" />
          Введите от 1 до 3&nbsp;000 мл
        </p>
      )}
    </form>
  );
}

/**
 * Water of the day in one row, 56 px. The answer to «+250» is in the row itself: no message can lie under the
 * finger, so two quick presses are two glasses. The arrow back takes back only the presses of this visit; older
 * water is taken back in the tray. Give it `key={date}`: another day is another visit.
 */
export function WaterRow({
  date,
  drinks,
  goalMl,
}: {
  date: string;
  drinks: readonly WaterEntry[];
  goalMl: number;
}) {
  const toast = useToast();
  const fold = useFold();
  const drop = useRef<SVGSVGElement>(null);
  const [mine, setMine] = useState<Press[]>([]);
  const [leaving, setLeaving] = useState(false);
  const total = sumWaterMl([...drinks]);
  const shown = useRolling(total);
  const done = total >= goalMl;
  const lastMine = mine.at(-1);
  const older = lastMine ? undefined : drinks.at(-1);
  const goal = `${formatGrouped(goalMl)}\u00a0мл`;

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), DEAD_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  function add(ml: number) {
    squeeze(drop.current);
    setMine([...mine, { ml: Math.round(ml), saved: addWater(db, date, ml) }]);
    setLeaving(false);
  }

  async function takeBack() {
    if (!lastMine) return;
    setMine(mine.slice(0, -1));
    setLeaving(mine.length === 1);
    const entry = await lastMine.saved;
    if (entry) await deleteWater(db, entry.id);
  }

  async function removeOlder(entry: WaterEntry) {
    fold.close();
    const removed = await deleteWater(db, entry.id);
    if (!removed) return;
    toast({
      text: `Убрано ${formatGrouped(removed.ml)} мл`,
      done: true,
      actionLabel: 'Отменить',
      onAction: () => void restoreWater(db, removed),
    });
  }

  return (
    <Panel label="Вода">
      <div>
        <div className="narrow:gap-x-2 relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 pr-[5px]">
          <button type="button" {...fold.toggle} className="min-w-0 pt-[7px] pb-2 pl-3.5 text-left">
            <span className="sr-only" aria-live="polite">
              {`Вода: ${formatGrouped(total)} из ${goal}${done ? ', норма есть' : ''}`}
            </span>
            <span
              aria-hidden="true"
              className="text-body text-muted flex items-center gap-1.5 leading-5 whitespace-nowrap"
            >
              <Droplet ref={drop} className="text-water size-[18px] shrink-0" />
              <span className="flex items-center whitespace-pre" data-testid="water-total">
                <b className="text-text text-[17px] font-semibold tracking-[-0.01em]">
                  {formatGrouped(shown)}
                </b>
                {` из ${goal}`}
                {done && (
                  <Check
                    className={cn(
                      'text-ok ml-[5px] size-[18px] shrink-0',
                      lastMine && 'narrow:hidden',
                    )}
                  />
                )}
              </span>
              <FoldArrow open={fold.open} className="narrow:hidden -ml-0.5" />
            </span>
            <Bar tint="water" percent={(total / goalMl) * 100} className="mt-2 mb-1" />
          </button>
          {(lastMine ?? leaving) && (
            <button
              type="button"
              onClick={() => void takeBack()}
              aria-label={lastMine && `Убрать последние ${formatGrouped(lastMine.ml)} мл`}
              aria-hidden={lastMine ? undefined : true}
              tabIndex={lastMine ? undefined : -1}
              className={cn(
                'narrow:right-[85px] absolute top-0 right-[99px] flex size-11 items-center justify-end pb-2.5',
                !lastMine && 'opacity-0',
              )}
            >
              <Undo2 className="size-5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => add(WATER_GLASS_ML)}
            aria-label={`Добавить ${WATER_GLASS_ML} мл воды`}
            className="bg-raised active:bg-edge narrow:min-w-[72px] narrow:pr-2.5 narrow:pl-1.5 flex min-h-11 min-w-[84px] items-center justify-center gap-1 rounded-full pr-3.5 pl-2.5 text-base font-medium transition-colors duration-150"
          >
            <Plus className="text-water size-[18px]" aria-hidden="true" />
            {WATER_GLASS_ML}
          </button>
        </div>
        <Tray fold={fold}>
          {(close) => (
            <div className="grid gap-2">
              <OwnAmount
                onAdd={(ml) => {
                  add(ml);
                  close();
                }}
              />
              {older && (
                <Pill onClick={() => void removeOlder(older)}>
                  Убрать последние {formatGrouped(older.ml)} мл
                </Pill>
              )}
            </div>
          )}
        </Tray>
      </div>
    </Panel>
  );
}

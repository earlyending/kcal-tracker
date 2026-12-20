import { useLiveQuery } from 'dexie-react-hooks';
import { Button } from '../../ui/button';
import { ConfirmDialog } from '../../ui/dialog';
import { useState } from 'react';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import { updateProfile } from '../../lib/db/profileRepo';
import { formatNum } from '../../lib/format';
import {
  ADAPTIVE_MIN_DAYS,
  ADAPTIVE_WINDOW_DAYS,
  adaptiveTdee,
  suggestedKcal,
} from '../../lib/nutrition/adaptive';
import type { Norms } from '../../lib/nutrition/norms';
import { totalsByDate } from '../../lib/nutrition/stats';
import type { Profile } from '../../lib/nutrition/types';
import { Card, Warning } from '../../ui/controls';
import { useToast } from '../../ui/Toast';

const kcal = (v: number) => `${formatNum(v, 0)} ккал`;

/** NUTRITION_MATH §10: compares the formula with what the diary and the weight trend say. */
export function ActualTdeeCard({
  profile,
  norms,
  today,
}: {
  profile: Profile;
  norms: Norms;
  today: string;
}) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const data = useLiveQuery(async () => {
    const from = addDays(today, -ADAPTIVE_WINDOW_DAYS);
    const [entries, weights, firstLog, firstWeight] = await Promise.all([
      db.log.where('date').between(from, today, true, false).toArray(),
      db.weights.orderBy('date').toArray(),
      db.log.orderBy('date').first(),
      db.weights.orderBy('date').first(),
    ]);
    const firsts = [firstLog?.date, firstWeight?.date].filter((d): d is string => Boolean(d));
    return adaptiveTdee(totalsByDate(entries), weights, firsts.sort()[0], today);
  }, [today]);
  if (!data) return null;

  const formula = Math.round(norms.tdee / 10) * 10;

  if (!data.ok) {
    const why =
      data.reason === 'short_window'
        ? `Нужно минимум ${ADAPTIVE_MIN_DAYS} дней данных, сейчас ${data.days}.`
        : data.reason === 'few_filled'
          ? `Заполнено ${data.filledDays} из ${data.days} дней, нужно минимум ${data.needFilled}: пропуски сильно искажают расчёт.`
          : `Нужны взвешивания минимум в 2 разных неделях (сейчас: ${data.weightWeeks}).`;
    return (
      <Card>
        <h3 className="mb-1 font-semibold">Фактический расход</h3>
        <p className="text-muted text-sm" data-testid="actual-tdee">
          Пока мало данных. {why}
        </p>
        <p className="text-muted mt-2 text-xs">
          Когда наберётся 2–4 недели записей и взвешиваний, приложение посчитает ваш настоящий
          расход по съеденному и изменению веса — обычно это точнее формулы ({kcal(formula)}).
        </p>
      </Card>
    );
  }

  const suggestion = suggestedKcal(
    data.tdee,
    profile.goal,
    profile.rateKgPerWeek,
    norms.weightKg,
    norms.bmr,
    profile.sex,
  );
  const current = norms.values.kcal;
  // StatsPage passes the norm without the day's activity: with the watch it changes day by day
  const watchOn = profile.watch?.enabled === true && !norms.overridden.kcal;
  const same = suggestion.kcal === current;

  async function apply() {
    setConfirming(false);
    await updateProfile(db, { overrides: { ...profile.overrides, kcal: suggestion.kcal } });
    toast({ text: `Норма обновлена: ${kcal(suggestion.kcal)}` });
  }

  return (
    <Card>
      <h3 className="mb-2 font-semibold">Фактический расход</h3>
      <div className="grid grid-cols-2 gap-2 text-center" data-testid="actual-tdee">
        <div className="bg-surface-2 rounded-xl p-2">
          <div className="text-muted text-xs">По формуле</div>
          <div className="text-lg font-semibold">{kcal(formula)}</div>
        </div>
        <div className="bg-surface-2 rounded-xl p-2">
          <div className="text-muted text-xs">По вашим данным</div>
          <div className="text-lg font-semibold">{kcal(data.tdee)}</div>
        </div>
      </div>
      <p className="text-muted mt-2 text-xs">
        За {data.days} дн. (заполнено {data.filledDays}): в среднем съедено {kcal(data.avgKcal)} в
        день, тренд веса {data.weightChangeKg > 0 ? '+' : data.weightChangeKg < 0 ? '−' : ''}
        {formatNum(Math.abs(data.weightChangeKg), 1)} кг. Расход = съеденное − изменение веса × 7700
        / дни.
      </p>
      <div className="border-border mt-3 border-t pt-2 text-sm">
        <div className="flex">
          <span className="flex-1">Норма от фактического расхода</span>
          <span className="font-semibold" data-testid="suggested-kcal">
            {kcal(suggestion.kcal)}
          </span>
        </div>
        <div className="text-muted flex text-xs">
          <span className="flex-1">
            Сейчас
            {norms.overridden.kcal
              ? ' (задана вручную)'
              : watchOn
                ? ' (в дни без данных часов)'
                : ''}
          </span>
          <span>{kcal(current)}</span>
        </div>
      </div>
      {suggestion.warnings.length > 0 && (
        <Warning>
          {suggestion.warnings.includes('below_safe_minimum')
            ? 'Такая норма ниже безопасного минимума. Лучше уменьшить темп похудения в профиле.'
            : 'Такая норма ниже базового обмена. Лучше уменьшить темп похудения в профиле.'}
        </Warning>
      )}
      {same ? (
        <p className="text-muted mt-2 text-xs">Ваша норма уже совпадает с фактическим расходом.</p>
      ) : (
        <>
          <Button
            variant="outline"
            size="lg"
            block
            className="mt-3"
            onClick={() => setConfirming(true)}
          >
            Обновить норму до {kcal(suggestion.kcal)}
          </Button>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title="Обновить норму?"
            confirmLabel="Да, обновить"
            onConfirm={() => void apply()}
          >
            Норма калорий станет {kcal(suggestion.kcal)}, белки, жиры и углеводы пересчитаются от
            неё. Вернуть расчёт по формуле можно в «Профиль → Настроить норму вручную».
            {watchOn &&
              ' Это ручная норма: Apple Watch перестанет менять её по дням. Чтобы оставить часы, лучше уменьшите «Доверие к часам».'}
          </ConfirmDialog>
        </>
      )}
      <p className="text-muted mt-2 text-xs">Сама по себе норма никогда не меняется.</p>
    </Card>
  );
}

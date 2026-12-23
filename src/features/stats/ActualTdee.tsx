import { useLiveQuery } from 'dexie-react-hooks';
import { Calculator } from 'lucide-react';
import { ConfirmDialog } from '../../ui/dialog';
import { useState } from 'react';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import { updateProfile } from '../../lib/db/profileRepo';
import { formatGrouped, formatNum } from '../../lib/format';
import {
  ADAPTIVE_MIN_DAYS,
  ADAPTIVE_WINDOW_DAYS,
  adaptiveTdee,
  suggestedKcal,
} from '../../lib/nutrition/adaptive';
import type { Norms } from '../../lib/nutrition/norms';
import { totalsByDate } from '../../lib/nutrition/stats';
import type { Profile } from '../../lib/nutrition/types';
import { Warning } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { Panel } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { useToast } from '../../ui/Toast';

const kcal = (v: number) => `${formatGrouped(v)} ккал`;

/** NUTRITION_MATH §10: compares the formula with what the diary and the weight trend say. */
export function ActualTdee({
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
      <Panel lines>
        <Fold icon={Calculator} title="Настоящий расход" hint="мало данных">
          <p className="text-muted pb-2 text-sm" data-testid="actual-tdee">
            Пока мало данных. {why}
          </p>
          <TrayText>
            Когда наберётся 2–4 недели записей и взвешиваний, приложение посчитает ваш настоящий
            расход по съеденному и изменению веса. Обычно это точнее формулы ({kcal(formula)}).
          </TrayText>
        </Fold>
      </Panel>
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
    toast({ text: `Норма обновлена: ${kcal(suggestion.kcal)}`, done: true });
  }

  return (
    <Panel lines>
      <Fold
        icon={Calculator}
        title="Настоящий расход"
        answer={
          <>
            <span data-testid="actual-tdee">{formatGrouped(data.tdee)}</span>
            <small className="text-note text-muted narrow:hidden ml-1 font-normal">ккал</small>
          </>
        }
      >
        <TrayText>
          <span className="mb-1.5 block">
            По вашим данным {kcal(data.tdee)}, по формуле {kcal(formula)}. За {data.days} дн.
            (заполнено {data.filledDays}) съедено в среднем {kcal(data.avgKcal)} в день, тренд веса{' '}
            {data.weightChangeKg > 0 ? '+' : data.weightChangeKg < 0 ? '−' : ''}
            {formatNum(Math.abs(data.weightChangeKg), 1)}&nbsp;кг. Расход = съеденное − изменение
            веса × 7700 / дни.
          </span>
          <span className="mb-1.5 block">
            Норма от этого расхода{' '}
            <b className="text-text font-semibold" data-testid="suggested-kcal">
              {kcal(suggestion.kcal)}
            </b>
            , сейчас {kcal(current)}
            {norms.overridden.kcal
              ? ' (задана вручную)'
              : watchOn
                ? ' (в дни без данных часов)'
                : ''}
            .
          </span>
          <span className="block">
            {same ? 'Ваша норма уже совпадает с фактическим расходом.' : 'Сама норма не меняется.'}
          </span>
        </TrayText>
        {suggestion.warnings.length > 0 && (
          <div className="mb-2.5">
            <Warning>
              {suggestion.warnings.includes('below_safe_minimum')
                ? 'Такая норма ниже безопасного минимума. Лучше уменьшить темп похудения в профиле.'
                : 'Такая норма ниже базового обмена. Лучше уменьшить темп похудения в профиле.'}
            </Warning>
          </div>
        )}
        {!same && (
          <Pill onClick={() => setConfirming(true)}>Обновить норму до {kcal(suggestion.kcal)}</Pill>
        )}
      </Fold>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Обновить норму?"
        confirmLabel="Да, обновить"
        onConfirm={() => void apply()}
      >
        Норма калорий станет {kcal(suggestion.kcal)}, белки, жиры и углеводы пересчитаются от неё.
        Вернуть расчёт по формуле можно в «Профиль → Настроить норму вручную».
        {watchOn &&
          ' Это ручная норма: Apple Watch перестанет менять её по дням. Чтобы оставить часы, лучше уменьшите «Доверие к часам».'}
      </ConfirmDialog>
    </Panel>
  );
}

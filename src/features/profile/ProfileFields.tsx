import { formatNum } from '../../lib/format';
import { cn } from '../../ui/cn';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from '../../lib/nutrition/constants';
import { dailyDelta } from '../../lib/nutrition/energy';
import type { Goal } from '../../lib/nutrition/types';
import { FieldError, FieldLabel, Segmented, TextInput } from '../../ui/controls';
import {
  defaultRate,
  parsedNumbers,
  rateBounds,
  type DraftErrors,
  type ProfileDraft,
} from './profileDraft';

type Props = {
  draft: ProfileDraft;
  onChange: (patch: Partial<ProfileDraft>) => void;
  errors: DraftErrors;
  showErrors: boolean;
};

const err = (props: Props, key: keyof DraftErrors) =>
  props.showErrors ? props.errors[key] : undefined;

export function AboutFields(props: Props) {
  const { draft, onChange } = props;
  return (
    <div className="space-y-4">
      <div>
        <FieldLabel>Пол</FieldLabel>
        <Segmented
          label="Пол"
          value={draft.sex}
          options={[
            { value: 'male', title: 'Мужской' },
            { value: 'female', title: 'Женский' },
          ]}
          onChange={(sex) => onChange({ sex })}
        />
        <FieldError>{err(props, 'sex')}</FieldError>
      </div>
      <div>
        <FieldLabel htmlFor="birthDate">Дата рождения</FieldLabel>
        <TextInput
          id="birthDate"
          type="date"
          value={draft.birthDate}
          onChange={(birthDate) => onChange({ birthDate })}
          invalid={Boolean(err(props, 'birthDate'))}
        />
        <FieldError>{err(props, 'birthDate')}</FieldError>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel htmlFor="height">Рост</FieldLabel>
          <TextInput
            id="height"
            inputMode="numeric"
            suffix="см"
            placeholder="175"
            value={draft.heightText}
            onChange={(heightText) => onChange({ heightText })}
            invalid={Boolean(err(props, 'heightCm'))}
          />
          <FieldError>{err(props, 'heightCm')}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="weight">Вес</FieldLabel>
          <TextInput
            id="weight"
            inputMode="decimal"
            suffix="кг"
            placeholder="70,5"
            value={draft.weightText}
            onChange={(weightText) => onChange({ weightText })}
            invalid={Boolean(err(props, 'weightKg'))}
          />
          <FieldError>{err(props, 'weightKg')}</FieldError>
        </div>
      </div>
    </div>
  );
}

export function ActivityField(props: Props) {
  const { draft, onChange } = props;
  return (
    <div>
      <div role="radiogroup" aria-label="Уровень активности" className="space-y-2">
        {ACTIVITY_OPTIONS.map((o) => {
          const selected = draft.activity === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange({ activity: o.value })}
              className={cn(
                'w-full rounded-xl border p-3 text-left transition-colors',
                selected ? 'border-accent bg-primary/25' : 'border-border bg-surface',
              )}
            >
              <span className="block font-semibold">{o.title}</span>
              <span className="text-muted block text-sm">{o.description}</span>
            </button>
          );
        })}
      </div>
      <FieldError>{err(props, 'activity')}</FieldError>
    </div>
  );
}

export function GoalField(props: Props) {
  const { draft, onChange } = props;
  const { weightKg } = parsedNumbers(draft);
  const bounds = draft.goal ? rateBounds(draft.goal, weightKg) : undefined;
  const rate = bounds ? Math.min(Math.max(draft.rate, bounds.min), bounds.max) : 0;

  function selectGoal(goal: Goal) {
    const b = rateBounds(goal, weightKg);
    const r = defaultRate(goal);
    onChange({ goal, rate: b ? Math.min(Math.max(r, b.min), b.max) : 0 });
  }

  return (
    <div className="space-y-4">
      <div>
        <Segmented label="Цель" value={draft.goal} options={GOAL_OPTIONS} onChange={selectGoal} />
        <FieldError>{err(props, 'goal')}</FieldError>
      </div>
      {bounds && draft.goal && (
        <div>
          <FieldLabel htmlFor="rate">
            Темп: <span className="text-text font-semibold">{formatNum(rate, 2)} кг в неделю</span>
          </FieldLabel>
          <input
            id="rate"
            type="range"
            min={bounds.min}
            max={bounds.max}
            step={bounds.step}
            value={rate}
            onChange={(e) => onChange({ rate: Number(e.target.value) })}
            className="accent-accent h-11 w-full"
          />
          <p className="text-muted text-sm">
            Это примерно {draft.goal === 'lose' ? '−' : '+'}
            {formatNum(dailyDelta(rate), 0)} ккал в день. Безопасный диапазон:{' '}
            {formatNum(bounds.min, 2)}–{formatNum(bounds.max, 2)} кг/нед
            {draft.goal === 'lose' ? ' (не больше 1 % веса в неделю)' : ''}.
          </p>
        </div>
      )}
    </div>
  );
}

import { useId, useState } from 'react';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { Pill, Pills } from '../../ui/Pills';

/** Under the name of a meal, or in place of the pills in a tray. No field gets the focus by itself. */
function TrayForm({
  label,
  action,
  ready,
  onSubmit,
  onCancel,
  children,
}: {
  label: string;
  action: string;
  ready: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSubmit();
      }}
    >
      <label htmlFor={id} className="text-muted text-sm">
        {label}
      </label>
      {children(id)}
      <Pills>
        <Pill type="submit" disabled={!ready}>
          {action}
        </Pill>
        <Pill onClick={onCancel}>Отмена</Pill>
      </Pills>
    </form>
  );
}

export function CopyToForm({
  label,
  defaultDate,
  onCopy,
  onCancel,
}: {
  label: string;
  defaultDate: string;
  onCopy: (date: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(defaultDate);
  return (
    <TrayForm
      label={label}
      action="Копировать"
      ready={date !== ''}
      onSubmit={() => onCopy(date)}
      onCancel={onCancel}
    >
      {(id) => (
        <input
          id={id}
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={cn(inputClass(), 'min-w-0')}
        />
      )}
    </TrayForm>
  );
}

export function SaveSetForm({
  defaultName,
  onSave,
  onCancel,
}: {
  defaultName: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(defaultName);
  return (
    <TrayForm
      label="Название набора"
      action="Сохранить"
      ready={name.trim() !== ''}
      onSubmit={() => onSave(name)}
      onCancel={onCancel}
    >
      {(id) => (
        <input
          id={id}
          value={name}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onFocus={(e) => e.target.select()}
          className={inputClass()}
        />
      )}
    </TrayForm>
  );
}

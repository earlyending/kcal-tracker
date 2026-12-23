import {
  BookOpenText,
  CalendarClock,
  ClipboardPaste,
  DatabaseBackup,
  FileUp,
  Undo2,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { localDateString } from '../../lib/date';
import { db } from '../../lib/db/db';
import { undoLastImport } from '../../lib/db/financeRepo';
import type { ViewCurrency } from '../../lib/finance/convert';
import { ConfirmDialog } from '../../ui/dialog';
import { HeadTabs } from '../../ui/HeadTabs';
import { Menu, MenuItem } from '../../ui/menu';
import { useToast } from '../../ui/Toast';
import { useCalendarToday } from '../../ui/useToday';
import { TABS, type Tab } from './tabs';
import { useFilePicker } from './useFilePicker';
import type { Importer } from './useImporter';
import type { MoneyData } from './useMoney';
import { shortDate } from './words';

const time = (ms: number) =>
  new Date(ms).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

/** The file button: loading a package, its instruction, the first day that counts, undo of the last file. */
export function FileMenu({
  data,
  covered,
  importer,
}: {
  data: MoneyData;
  /** The last day in the statements */
  covered?: string;
  importer: Importer;
}) {
  const today = useCalendarToday();
  const toast = useToast();
  const navigate = useNavigate();
  const [field, pick] = useFilePicker(importer.readFile);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const { lastImport, lastBackupAt = 0, start } = data;
  const day = lastImport && localDateString(new Date(lastImport.importedAt));
  return (
    <>
      {field}
      <Menu
        label="Данные"
        trigger={
          <button
            type="button"
            aria-label="Загрузить файл, инструкция, начало учёта"
            className="text-muted active:bg-raised data-[state=open]:bg-raised data-[state=open]:text-text inline-flex size-11 items-center justify-center rounded-full transition-colors duration-150"
          >
            <FileUp className="size-[22px]" aria-hidden="true" />
          </button>
        }
      >
        {lastImport && (
          <p className="text-note text-muted max-w-[272px] px-3 pt-2 pb-2.5">
            {covered && `Операции по ${shortDate(covered, today)}. `}
            Последний файл {day === today ? 'сегодня' : shortDate(day ?? today, today)} в{' '}
            {time(lastImport.importedAt)}: новых {lastImport.added}
            {lastImport.removed > 0 && `, убрано ${lastImport.removed}`}
          </p>
        )}
        <MenuItem icon={<FileUp />} onSelect={pick}>
          Загрузить файл
        </MenuItem>
        <MenuItem icon={<ClipboardPaste />} onSelect={importer.paste}>
          Вставить текст
        </MenuItem>
        <MenuItem icon={<BookOpenText />} onSelect={() => void navigate('/money/instruction')}>
          Инструкция для Claude
        </MenuItem>
        <MenuItem icon={<CalendarClock />} onSelect={() => void navigate('/money/start')}>
          <span className="flex-1">Начало учёта</span>
          <small className="text-note text-muted">
            {start.from ? `с ${shortDate(start.from, today)}` : 'всё время'}
          </small>
        </MenuItem>
        {lastImport && lastBackupAt < lastImport.importedAt && (
          <MenuItem icon={<DatabaseBackup />} onSelect={() => void navigate('/profile/data')}>
            <span className="flex-1">Сохранить копию</span>
            <small className="text-note text-muted">
              {lastBackupAt > 0
                ? `старая, ${shortDate(localDateString(new Date(lastBackupAt)), today)}`
                : 'ещё не было'}
            </small>
          </MenuItem>
        )}
        {lastImport?.undo && (
          <MenuItem destructive icon={<Undo2 />} onSelect={() => setConfirmUndo(true)}>
            Отменить последнюю загрузку
          </MenuItem>
        )}
      </Menu>
      <ConfirmDialog
        open={confirmUndo}
        onOpenChange={setConfirmUndo}
        title="Отменить последнюю загрузку?"
        confirmLabel="Отменить загрузку"
        cancelLabel="Оставить"
        destructive
        onConfirm={() =>
          void undoLastImport(db).then((ok) =>
            toast({
              text: ok ? 'Загрузка отменена, данные как были до неё' : 'Нечего отменять',
              done: ok,
            }),
          )
        }
      >
        Операции, счета, остатки и курсы вернутся к состоянию до последней загрузки.
      </ConfirmDialog>
    </>
  );
}

/** The first line of the three money screens. */
export function MoneyHead({
  tab,
  onTab,
  currency,
  onCurrency,
  menu,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  currency: ViewCurrency;
  onCurrency: (c: ViewCurrency) => void;
  menu: ReactNode;
}) {
  const rub = currency === 'RUB';
  return (
    <HeadTabs
      label="Раздел"
      value={tab}
      options={TABS}
      onChange={onTab}
      aside={
        <>
          {menu}
          <button
            type="button"
            aria-label={
              rub ? 'Суммы в рублях. Показать в долларах' : 'Суммы в долларах. Показать в рублях'
            }
            onClick={() => onCurrency(rub ? 'USD' : 'RUB')}
            className="group inline-flex size-11 items-center justify-center rounded-full"
          >
            <span className="border-edge text-body group-active:bg-raised grid size-8 place-items-center rounded-full border font-semibold transition-colors duration-150">
              {rub ? '₽' : '$'}
            </span>
          </button>
        </>
      }
    />
  );
}

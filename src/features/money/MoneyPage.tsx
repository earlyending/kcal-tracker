import { ClipboardPaste, FileUp } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { Button } from '../../ui/button';
import { EmptyPanel } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { BudgetSection } from './BudgetSection';
import { CapitalSection } from './CapitalSection';
import { ImportReport } from './ImportReport';
import { FileMenu, MoneyHead } from './MoneyHead';
import { TextLink } from './parts';
import { TABS, type Tab } from './tabs';
import { useFilePicker } from './useFilePicker';
import { SpendingSection } from './SpendingSection';
import type { TxContext } from './TxList';
import { usedCategories } from './txUtils';
import { useImporter, type Importer } from './useImporter';
import { coverage, newestDate, useMoneyData, usePeriod, useViewCurrency } from './useMoney';

/** Nothing is loaded yet: what to do, step by step, with its buttons. */
function EmptyState({ importer }: { importer: Importer }) {
  const [field, pick] = useFilePicker(importer.readFile);
  return (
    <EmptyPanel
      action={
        <div className="grid gap-2">
          <Button block disabled={importer.busy} onClick={pick}>
            <FileUp aria-hidden="true" />
            Загрузить файл
          </Button>
          <Button block disabled={importer.busy} onClick={importer.paste}>
            <ClipboardPaste aria-hidden="true" />
            Вставить текст
          </Button>
          <TextLink to="/money/add" className="justify-center">
            Записать трату вручную
          </TextLink>
        </div>
      }
    >
      {field}
      <h2 className="text-text mb-2 text-base font-semibold">Здесь будут ваши деньги</h2>
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>
          Откройте{' '}
          <TextLink to="/money/instruction" className="text-body -my-3">
            инструкцию для Claude
          </TextLink>{' '}
          и скопируйте текст в чат со сводкой.
        </li>
        <li>Попросите Claude: «файл для трекера».</li>
        <li>Сохраните файл в «Файлы» или скопируйте текст ответа.</li>
        <li>Загрузите его здесь и проверьте, что изменится.</li>
      </ol>
      <p className="mt-3">
        Всё хранится только на этом телефоне. Посчитать траты можно и без интернета.
      </p>
    </EmptyPanel>
  );
}

export function MoneyPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'spending';
  const data = useMoneyData();
  const [currency, setCurrency] = useViewCurrency();
  const importer = useImporter();
  const newest = data ? newestDate(data.txs) : undefined;
  const [period, setPeriod] = usePeriod(newest);
  if (!data) return null;
  const { oldest, newest: covered } = coverage(data.txs);
  const hasData = data.txs.length > 0 || data.accounts.length > 0;
  const ctx: TxContext = {
    book: data.book,
    currency,
    names: new Map(data.accounts.map((a) => [a.id, a.name])),
    categories: usedCategories(data.txs),
  };
  const menu = <FileMenu data={data} covered={covered} importer={importer} />;

  if (!hasData) {
    return (
      <section>
        <ScreenTitle title="Деньги" aside={menu} />
        <div className="mt-2.5">
          {importer.open ? (
            <ImportReport importer={importer} />
          ) : data.hiddenTxs > 0 ? (
            <EmptyPanel action={<TextLink to="/money/start">Изменить начало учёта</TextLink>}>
              Все операции раньше начала учёта, поэтому они скрыты.
            </EmptyPanel>
          ) : (
            <EmptyState importer={importer} />
          )}
        </div>
      </section>
    );
  }

  const shared = { data, ctx, period, onPeriod: setPeriod, newest };
  return (
    <section>
      <MoneyHead
        tab={tab}
        currency={currency}
        onCurrency={setCurrency}
        menu={menu}
        onTab={(t) => {
          importer.close();
          setParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              if (t === 'spending') next.delete('tab');
              else next.set('tab', t);
              return next;
            },
            { replace: true },
          );
        }}
      />
      {importer.open ? (
        <ImportReport importer={importer} />
      ) : tab === 'budget' ? (
        <BudgetSection {...shared} />
      ) : tab === 'capital' ? (
        <CapitalSection data={data} ctx={ctx} oldest={oldest} newest={covered} />
      ) : (
        <SpendingSection {...shared} importer={importer} />
      )}
    </section>
  );
}

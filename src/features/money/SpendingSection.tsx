import { Ellipsis, FileUp, Flag, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TOTAL, budgetMonth } from '../../lib/finance/budget';
import { inPeriod, periodParam, periodRange, type Period } from '../../lib/finance/period';
import { findRecurring } from '../../lib/finance/recurring';
import { categoryBreakdown, periodTotals } from '../../lib/finance/summary';
import { plural } from '../../lib/plural';
import { Answer, Change } from '../../ui/Answer';
import { Button, WideButton } from '../../ui/button';
import { Cell, Cells } from '../../ui/Cells';
import { LowLine } from '../../ui/Line';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { scrollPageToPanel, scrollPageToTop } from '../../ui/scroll';
import { Segments, type SegmentPart } from '../../ui/Segments';
import { useToday } from '../../ui/useToday';
import { CategoriesPanel } from './CategoriesPanel';
import { categoryLook, shortCategory } from './look';
import { useFilePicker } from './useFilePicker';
import { IncomeFold, MonthsFold, WeekFold } from './MoreFolds';
import { OperationsPanel } from './OperationsPanel';
import { Notice, Stack } from './parts';
import { PaymentsFold } from './PaymentsFold';
import { periodChange } from './periodChange';
import { PeriodTitle } from './PeriodTitle';
import { muchOf, reviewOf, reviewedMonth } from './reviewData';
import { TOP, spendRow } from './spendRow';
import type { TxContext } from './TxList';
import type { Importer } from './useImporter';
import { coverage, type MoneyData } from './useMoney';
import { categoryId, changeText, moneyText, reviewDays, shortDate } from './words';

/** «Траты»: how much of the limit is spent, on what, and what else is worth a look. */
export function SpendingSection({
  data,
  ctx,
  period,
  onPeriod,
  newest,
  importer,
}: {
  data: MoneyData;
  ctx: TxContext;
  period: Period;
  onPeriod: (p: Period) => void;
  newest?: string;
  importer: Importer;
}) {
  const today = useToday();
  const [open, setOpen] = useState<string>();
  const [fileField, pickFile] = useFilePicker(importer.readFile);
  const { oldest, newest: covered } = coverage(data.txs);
  const { from, to } = periodRange(period);
  const money = (v: number) => moneyText(v, ctx.currency);

  const found = useMemo(() => findRecurring(data.txs, today), [data.txs, today]);
  const totals = periodTotals(data.txs, ctx.currency, ctx.book, from, to);
  const { rows } = categoryBreakdown(data.txs, 'spending', ctx.currency, ctx.book, from, to);
  const change = periodChange(data, period, ctx, today);

  const month = period.kind === 'month' ? periodParam(period) : undefined;
  const budget = month
    ? budgetMonth(
        data.txs,
        month,
        data.budgets,
        ctx.currency,
        data.book,
        data.nowBook,
        { oldest, newest: covered },
        newest,
        today,
      )
    : undefined;
  const limit = budget?.rows.find((r) => r.category === TOTAL);
  const over = limit !== undefined && limit.left < 0;

  // in the first days of a month the review is still about the finished one
  const usual = reviewedMonth({ oldest, newest: covered });
  const reviewed = `${(month && usual && month < usual ? month : usual) ?? ''}`;
  const review = useMemo(
    () => (reviewed ? reviewOf(data, reviewed, ctx.currency, today) : undefined),
    [data, reviewed, ctx.currency, today],
  );

  const empty = totals.counted === 0;
  // an empty month keeps its places: the usual categories with 0 %
  const known = useMemo(
    () => categoryBreakdown(data.txs, 'spending', ctx.currency, ctx.book).rows,
    [data.txs, ctx.currency, ctx.book],
  );
  const shown = rows.some((r) => r.total > 0) ? rows : known.map((r) => ({ ...r, total: 0 }));
  const look = spendRow(shown, totals.spent, limit?.limit);
  const top = shown.slice(0, TOP).filter((r) => r.total > 0 || empty);
  const parts: SegmentPart[] = [
    ...top.map((r, i) => ({ tint: categoryLook(r.category).tint, value: look.values[i] ?? 0 })),
    { tint: 'cat-rest', value: look.values.at(-1) ?? 0 },
  ];
  const others = shown[TOP];

  function turnTo(p: Period) {
    setOpen(undefined);
    onPeriod(p);
  }
  function show(category: string) {
    setOpen(category);
    requestAnimationFrame(() => scrollPageToPanel(categoryId(category)));
  }

  const partial = covered !== undefined && (to === undefined || covered < to);
  const note = empty
    ? 'данных нет'
    : partial &&
      (inPeriod(period, covered) || covered < (from ?? '')) && (
        <>
          <span className="narrow:hidden">данные </span>по {shortDate(covered, today)}
        </>
      );

  return (
    <Stack>
      {fileField}
      <PeriodTitle period={period} onChange={turnTo} newest={newest} note={note} />
      <Answer
        sum
        testId="money-spent"
        label="Потрачено"
        value={money(totals.spent)}
        side={
          change && (
            <Change up={change.percent > 0} good={change.percent < 0}>
              <span data-testid="money-change">{changeText(change.percent, change.than)}</span>
            </Change>
          )
        }
        after={limit && `из ${money(limit.limit)}`}
        afterOver={over}
        row={
          <Segments
            size="main"
            parts={parts}
            {...(limit ? { goal: limit.limit, length: look.length, grow: true } : {})}
          />
        }
        cells={
          top.length > 0 && (
            <Cells>
              {top.map((r, i) => {
                const share = `${look.shares[i] ?? 0}\u00a0%`;
                return (
                  <Cell
                    key={r.category}
                    {...categoryLook(r.category)}
                    value={share}
                    disabled={!(r.total > 0)}
                    onClick={() => show(r.category)}
                    label={`${r.category}, ${share} трат. Показать операции`}
                  />
                );
              })}
              {others && (
                <Cell
                  icon={Ellipsis}
                  tint="cat-rest"
                  value={`${look.rest}\u00a0%`}
                  disabled={!(others.total > 0)}
                  onClick={() => scrollPageToPanel(categoryId(others.category))}
                  label={`Другое, ${look.rest}\u00a0% трат. Показать эти категории`}
                />
              )}
            </Cells>
          )
        }
      />
      {totals.unconverted > 0 && (
        <Notice>
          Без курса и не вошли в сумму: {totals.unconverted}{' '}
          {plural(totals.unconverted, 'операция', 'операции', 'операций')}. Попросите Claude
          добавить курсы (rates) в пакет.
        </Notice>
      )}
      <WideButton to="/money/add">Записать трату или доход</WideButton>

      <Panel label="Коротко о месяце" lines tight>
        {month &&
          (over ? (
            <LowLine
              icon={Flag}
              tint="danger"
              title="Сверх лимита"
              answer={`+${money(-limit.left)}`}
              over
              to={`/money?tab=budget&p=${month}`}
            />
          ) : limit && budget && budget.daysLeft > 0 ? (
            <LowLine
              icon={Flag}
              tint="accent"
              title={
                <>
                  Можно<span className="narrow:hidden"> тратить</span>
                </>
              }
              answer={money(limit.perDay ?? 0)}
              unit="в день"
              to={`/money?tab=budget&p=${month}`}
            />
          ) : limit ? (
            <LowLine
              icon={Flag}
              tint="accent"
              title="Осталось"
              hint="от лимита"
              answer={money(limit.left)}
              to={`/money?tab=budget&p=${month}`}
            />
          ) : (
            <LowLine
              icon={Flag}
              tint="accent"
              title="Бюджет"
              hint="задать лимит"
              to={`/money?tab=budget&p=${month}`}
            />
          ))}
        {reviewed && review && (
          <LowLine
            icon={Search}
            tint="accent"
            title="Разбор трат"
            hint={reviewHint(month !== undefined && reviewed < month)}
            to={`/money/review?p=${reviewed}`}
          />
        )}
        <PaymentsFold found={found} hiddenKeys={data.hiddenRecurring} ctx={ctx} />
        <IncomeFold txs={data.txs} totals={totals} period={period} ctx={ctx} />
      </Panel>

      {rows.length > 0 && (
        <CategoriesPanel
          key={periodParam(period)}
          rows={rows}
          look={spendRow(rows, totals.spent, limit?.limit)}
          txs={data.txs}
          period={period}
          ctx={ctx}
          open={open}
          onOpen={setOpen}
        />
      )}
      <OperationsPanel txs={data.txs} period={period} ctx={ctx} />
      {empty && !data.txs.some((t) => inPeriod(period, t.date)) && (
        <EmptyPanel
          action={
            <Button size="sm" onClick={pickFile}>
              <FileUp aria-hidden="true" />
              Загрузить файл
            </Button>
          }
        >
          {covered && (from ?? '') > covered
            ? 'Операций за этот период ещё нет. Загрузите файл с выпиской или запишите трату.'
            : 'Операций за этот период нет. Если они были, загрузите файл с выпиской.'}
        </EmptyPanel>
      )}

      <Panel label="Неделя, месяцы" lines tight>
        <WeekFold txs={data.txs} ctx={ctx} oldest={oldest} newest={covered} />
        {oldest && newest && (
          <MonthsFold
            txs={data.txs}
            period={period}
            onChange={(p) => {
              turnTo(p);
              scrollPageToTop();
            }}
            ctx={ctx}
            oldest={oldest}
            newest={newest}
            covered={covered}
          />
        )}
      </Panel>
    </Stack>
  );

  function reviewHint(earlier: boolean): string {
    if (!review || !reviewed) return '';
    if (earlier) return reviewDays(reviewed, review.scope.day, true, today);
    if (review.scope.base.length < 2) return 'сравнить не с чем';
    const names = muchOf(review).map((r) => shortCategory(r.category).toLowerCase());
    if (names.length === 0) return 'как обычно';
    return names.length > 2 ? `${names[0]} и ещё ${names.length - 1}` : names.join(', ');
  }
}

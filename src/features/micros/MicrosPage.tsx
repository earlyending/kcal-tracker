import { useLiveQuery } from 'dexie-react-hooks';
import { Flag, Pill } from 'lucide-react';
import { useNavigate } from 'react-router';
import { addDays, formatLongDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { entriesForDay } from '../../lib/db/diaryRepo';
import { formatGrouped } from '../../lib/format';
import { microReport, type MicroRow } from '../../lib/nutrition/micros';
import { cn } from '../../ui/cn';
import { Fold, TrayText } from '../../ui/Fold';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { Segments } from '../../ui/Segments';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { useDayNorms } from '../health/useDayNorms';

const fewDigits = (v: number) => formatGrouped(v, v > 0 && v < 10 ? 1 : 0);

/** The words say the amount, the row the share. «≥»: a part of the records has no data. */
function Row({ row, limit }: { row: MicroRow; limit?: boolean }) {
  const known = row.share !== undefined;
  // whole percents: 100,4 % is not over
  const over = limit && known && Math.round((row.share ?? 0) * 100) > 100;
  return (
    <li>
      <p className="text-body flex items-baseline justify-between gap-2">
        <span className="min-w-0">{row.title}</span>
        {known ? (
          <span className="text-muted text-sm whitespace-nowrap" data-testid={`micro-${row.key}`}>
            <b className={cn('text-base font-semibold', over ? 'text-danger' : 'text-text')}>
              {row.partial && '≥\u00a0'}
              {fewDigits(row.amount)}
            </b>{' '}
            из {fewDigits(row.target)}
            {'\u00a0'}
            {row.unit}
          </span>
        ) : (
          <span className="text-note text-muted shrink-0">нет данных</span>
        )}
      </p>
      {known && (
        <Segments
          size="list"
          parts={[
            {
              tint: limit ? 'muted' : 'vitamin',
              value: over ? row.amount : Math.min(row.amount, row.target), // more vitamins than the norm is fine
            },
          ]}
          goal={row.target}
          className="mt-1.5"
        />
      )}
    </li>
  );
}

function Rows({ rows, limit }: { rows: MicroRow[]; limit?: boolean }) {
  return (
    <ul className="grid gap-[15px] px-3.5 pt-2.5 pb-3.5">
      {rows.map((r) => (
        <Row key={r.key} row={r} limit={limit} />
      ))}
    </ul>
  );
}

export function MicrosPage() {
  const navigate = useNavigate();
  const { date, today } = useDiaryParams();
  const go = (d: string) =>
    void navigate(d === today ? '/micros' : `/micros${diaryQuery(d)}`, { replace: true });
  const day = useDayNorms(date, today);
  const entries = useLiveQuery(() => entriesForDay(db, date), [date]);
  const normsResult = day.status === 'ready' ? day.result : undefined;
  const fiber = normsResult?.ok ? normsResult.norms.values.fiber : undefined;

  if (!entries) return null;
  const report = microReport(
    entries.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams })),
    fiber,
  );
  const coverage =
    report.kcalCoverage === undefined ? undefined : Math.round(report.kcalCoverage * 100);

  return (
    <section>
      <InnerTitle
        from="Профиль"
        to="/profile"
        title="Витамины и минералы"
        date={formatLongDate(date, today)}
        back={{ label: 'Предыдущий день', onClick: () => go(addDays(date, -1)) }}
        forth={{ label: 'Следующий день', onClick: () => go(addDays(date, 1)) }}
      />
      <div className="space-y-2.5">
        {entries.length === 0 ? (
          <EmptyPanel>В этот день записей нет.</EmptyPanel>
        ) : (
          <>
            <Panel label="Полнота данных">
              <div className="flex items-center gap-3.5 px-3.5 py-3" data-testid="micro-coverage">
                {coverage !== undefined && (
                  <b className="text-[32px] leading-none font-medium whitespace-nowrap">
                    {coverage}&nbsp;%
                  </b>
                )}
                <p className="text-muted text-sm text-pretty">
                  {coverage === undefined
                    ? 'Калорий в этот день нет, долю посчитать не из чего.'
                    : `калорий с данными о витаминах.${coverage < 100 ? ' Где «≥», может быть больше.' : ''}`}
                </p>
              </div>
              {coverage !== undefined && coverage < 100 && (
                <Fold title={`Почему не 100\u00a0%`}>
                  <TrayText>
                    У быстрых записей и многих магазинных товаров витаминов в данных нет. Такие
                    продукты не считаются нулём, поэтому настоящие значения могут быть выше — они
                    помечены «≥».
                  </TrayText>
                </Fold>
              )}
            </Panel>
            <Panel>
              <PanelStrip icon={Pill} tint="vitamin" title="Норма за день" />
              <Rows rows={report.goals} />
            </Panel>
            <Panel>
              <PanelStrip
                icon={Flag}
                title="Что ограничивать"
                note={<span className="narrow:hidden">не больше, чем</span>}
              />
              <Rows rows={report.limits} limit />
            </Panel>
          </>
        )}
        <p className="text-note text-muted px-0.5 text-pretty">
          Нормы: справочные значения ЕС для взрослых (NRV и Reference Intakes, Регламент 1169/2011),
          клетчатка из вашего профиля. Это ориентир, а не медицинская рекомендация.
        </p>
      </div>
    </section>
  );
}

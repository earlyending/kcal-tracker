import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { useNavigate } from 'react-router';
import { addDays, formatDayTitle } from '../../lib/date';
import { db } from '../../lib/db/db';
import { entriesForDay } from '../../lib/db/diaryRepo';
import { formatNum } from '../../lib/format';
import { microReport, type MicroRow } from '../../lib/nutrition/micros';
import { useDayNorms } from '../health/useDayNorms';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { Card, ProgressBar } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';

const amountText = (v: number) => formatNum(v, v > 0 && v < 10 ? 1 : 0);

function Row({ row, limit }: { row: MicroRow; limit?: boolean }) {
  const pct = row.share === undefined ? undefined : Math.round(row.share * 100);
  return (
    <li className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[15px]">{row.title}</span>
        {pct === undefined ? (
          <span className="text-muted text-sm">нет данных</span>
        ) : (
          <span
            className={cn(
              'text-sm font-semibold tabular-nums',
              limit && pct > 100 && 'text-danger',
            )}
            data-testid={`micro-${row.key}`}
          >
            {row.partial ? '≥ ' : ''}
            {pct} %
          </span>
        )}
      </div>
      {row.share !== undefined && (
        <>
          <ProgressBar
            value={row.amount}
            max={row.target}
            label={row.title}
            color={limit ? 'bg-fat' : 'bg-chart'}
          />
          <p className="text-muted mt-1 text-xs tabular-nums">
            {row.partial ? 'не меньше ' : ''}
            {amountText(row.amount)} {row.unit} {limit ? 'из максимума' : 'из'}{' '}
            {formatNum(row.target, row.target < 10 ? 1 : 0)} {row.unit}
          </p>
        </>
      )}
    </li>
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
    <div>
      <div className="flex items-center justify-between">
        <BackButton />
        {/* the entrance from the diary of a day is gone: other days are reached here */}
        <div className="-mr-3 flex">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Предыдущий день"
            onClick={() => go(addDays(date, -1))}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Следующий день"
            onClick={() => go(addDays(date, 1))}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </div>
      <PageTitle>Витамины и минералы</PageTitle>
      <p className="text-muted -mt-3 mb-4 text-sm first-letter:uppercase">
        {formatDayTitle(date, today)}
      </p>

      {entries.length === 0 ? (
        <Card>
          <p className="text-muted">В этот день записей нет.</p>
        </Card>
      ) : (
        <>
          <Card className="">
            <p className="text-muted text-sm font-medium">Полнота данных</p>
            <p className="mt-1 text-[15px]" data-testid="micro-coverage">
              {coverage === undefined ? (
                'Калорий в этот день нет — долю посчитать не из чего.'
              ) : (
                <>
                  Данные есть для{' '}
                  <span className="text-2xl font-bold tabular-nums">{coverage} %</span> съеденных
                  калорий
                </>
              )}
            </p>
            {coverage !== undefined && coverage < 100 && (
              <p className="text-muted mt-2 text-xs">
                У быстрых записей и многих магазинных товаров витаминов в данных нет. Такие продукты
                не считаются нулём, поэтому настоящие значения могут быть выше — они помечены «≥».
              </p>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">Норма за день</h2>
            <ul>
              {report.goals.map((r) => (
                <Row key={r.key} row={r} />
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="font-semibold">Что ограничивать</h2>
            <p className="text-muted mb-3 text-xs">Доля от дневного максимума</p>
            <ul>
              {report.limits.map((r) => (
                <Row key={r.key} row={r} limit />
              ))}
            </ul>
          </Card>
        </>
      )}

      <p className="text-muted flex gap-2 px-1 text-xs">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>
          Нормы: справочные значения ЕС для взрослых (NRV и Reference Intakes, Регламент 1169/2011),
          клетчатка — из вашего профиля. Это ориентир, а не медицинская рекомендация.
        </span>
      </p>
    </div>
  );
}

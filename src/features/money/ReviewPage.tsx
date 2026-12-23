import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  CircleQuestionMark,
  Coffee,
  Copy,
  Repeat,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { formatLongDate } from '../../lib/date';
import {
  FIXED_CATEGORIES,
  REVIEW,
  type Review,
  type ReviewRow,
  type SmallPurchases,
} from '../../lib/finance/review';
import { claudeSummary } from '../../lib/finance/reviewSummary';
import { withPrompt } from '../../lib/finance/reviewPrompt';
import type { Recurring } from '../../lib/finance/recurring';
import { parsePeriodParam, shiftPeriod, periodParam, type Period } from '../../lib/finance/period';
import { formatNum } from '../../lib/format';
import { plural } from '../../lib/plural';
import { FULL_ROW } from '../../lib/segments';
import { Answer } from '../../ui/Answer';
import { BackButton } from '../../ui/BackButton';
import { Button, WideButton } from '../../ui/button';
import { Fold } from '../../ui/Fold';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { Segments } from '../../ui/Segments';
import { tintColor } from '../../ui/tint';
import { useToday } from '../../ui/useToday';
import { ClaudePanel } from './ClaudePanel';
import { categoryLook, shortCategory, txLook } from './look';
import { Notice, RecordRow, Stack, TrayList } from './parts';
import { paymentText, paymentValue, useRecurringSheet } from './recurringParts';
import { muchOf, reviewInput, reviewOf, reviewedMonth, topOf } from './reviewData';
import { periodChange } from './periodChange';
import type { TxContext } from './TxList';
import { txTitle, usedCategories } from './txUtils';
import { coverage, useMoneyData, useViewCurrency, type MoneyData } from './useMoney';
import { changeText, moneyText, monthOf, operations, reviewDays, timesText } from './words';

const ASK_SHOWN = 2;
const WORDS = ['', 'одна', 'две', 'три'];
const MONTHS_WORDS: Record<number, string> = { 2: 'двух', 3: 'трёх' };

/** /money/review — «Разбор трат»: where more than usual was spent. Nothing is red here and nothing scolds. */
export function ReviewPage() {
  const data = useMoneyData();
  if (!data) return null;
  return <ReviewScreen data={data} />;
}

function ReviewScreen({ data }: { data: MoneyData }) {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const [currency] = useViewCurrency();
  const [claude, setClaude] = useState(false);
  const covered = coverage(data.txs);
  const { oldest, newest } = covered;

  const asked = parsePeriodParam(params.get('p'));
  const month = `${asked?.kind === 'month' ? periodParam(asked) : (reviewedMonth(covered) ?? today.slice(0, 7))}`;
  const period = parsePeriodParam(month) as Period;
  const review = useMemo(
    () => reviewOf(data, month, currency, today),
    [data, month, currency, today],
  );
  const ctx: TxContext = {
    book: data.book,
    currency,
    names: new Map(data.accounts.map((a) => [a.id, a.name])),
    categories: usedCategories(data.txs),
  };
  const turn = (delta: number) => {
    setClaude(false);
    setParams({ p: periodParam(shiftPeriod(period, delta)) }, { replace: true });
  };

  return (
    <section>
      <div className="flex items-start justify-between">
        <BackButton to={`/money?p=${month}`} label="Траты" />
        <div className="-mr-3 flex">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted"
            aria-label="Предыдущий месяц"
            disabled={!oldest || month <= oldest.slice(0, 7)}
            onClick={() => turn(-1)}
          >
            <ChevronLeft className="size-[22px]" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted"
            aria-label="Следующий месяц"
            disabled={!newest || month >= newest.slice(0, 7)}
            onClick={() => turn(1)}
          >
            <ChevronRight className="size-[22px]" aria-hidden="true" />
          </Button>
        </div>
      </div>
      <Stack>
        <div className="-mb-2">
          <ScreenTitle
            title="Разбор трат"
            date={
              <span data-testid="review-days">
                {review
                  ? reviewDays(month, review.scope.day, review.scope.full, today)
                  : reviewDays(month, 31, true, today)}
              </span>
            }
          />
        </div>
        {review ? (
          <>
            <Verdict data={data} review={review} period={period} ctx={ctx} />
            {!claude && (
              <WideButton icon={Copy} onClick={() => setClaude(true)}>
                Спросить Claude
              </WideButton>
            )}
            {claude && <Claude data={data} today={today} onClose={() => setClaude(false)} />}
            <SmallPanel review={review} month={month} ctx={ctx} />
            <SubscriptionsPanel review={review} ctx={ctx} />
            <UnusualPanel review={review} month={month} ctx={ctx} />
          </>
        ) : (
          <EmptyPanel>
            Разбирать пока нечего: операций за этот месяц нет. Загрузите файл с выпиской на экране
            «Траты».
          </EmptyPanel>
        )}
      </Stack>
    </section>
  );
}

/** What goes to Claude: always about the newest month, no shop and no name leaves the phone. */
function Claude({ data, today, onClose }: { data: MoneyData; today: string; onClose: () => void }) {
  const summary = useMemo(() => {
    const { month: _, view: __, ...input } = reviewInput(data, '', 'RUB', today);
    return claudeSummary({ ...input, start: data.start.from });
  }, [data, today]);
  if (!summary) return null;
  return <ClaudePanel text={withPrompt(summary.text)} names={summary.names} onClose={onClose} />;
}

/** The answer: how much could stay, why, and the categories that were dearer than ever. */
function Verdict({
  data,
  review,
  period,
  ctx,
}: {
  data: MoneyData;
  review: Review;
  period: Period;
  ctx: TxContext;
}) {
  const today = useToday();
  const { scope, saving } = review;
  const money = (v: number) => moneyText(v, ctx.currency);
  const much = muchOf(review);
  const months = scope.base.length;
  const change = periodChange(data, period, ctx, today);

  const notices = [
    scope.gap &&
      `Нет операций с ${scope.gap.from} по ${scope.gap.to} ${monthOf(`${periodParam(period)}-01`)}: возможно, нет выписки.`,
    scope.late &&
      `По счёту, с которого обычно много трат, данные только по ${formatLongDate(scope.asOf, today)}: считаем по этот день.`,
    scope.missing.length > 0 &&
      `В этом месяце нет данных: ${scope.missing.map((id) => ctx.names.get(id) ?? id).join(', ')}.`,
    review.unconverted > 0 && `Без курса и не вошли в суммы: ${operations(review.unconverted)}.`,
  ].filter((x): x is string => Boolean(x));
  const notes = notices.map((n) => <Notice key={n}>{n}</Notice>);

  if (months < 2) {
    return (
      <>
        <EmptyPanel>
          Сравнивать пока не с чем: нужны два полных месяца с выписками,{' '}
          {months === 1 ? 'сейчас есть один' : 'сейчас нет ни одного'}. Здесь появится, где вы
          тратите больше обычного.
        </EmptyPanel>
        {notes}
      </>
    );
  }
  if (scope.day < REVIEW.fromDay) {
    return (
      <>
        <EmptyPanel>
          Сравнивать рано: в этом месяце данные только по {scope.day}-е число, нужны хотя бы{' '}
          {REVIEW.fromDay} дней. Прошлый месяц уже разобран: стрелка влево.
        </EmptyPanel>
        {notes}
      </>
    );
  }

  // two facts that are true together: the month is cheaper, yet these categories are dearer than ever
  const total = change ? `Всего ушло ${changeText(change.percent, change.than)}.` : '';
  const than = `чем ${scope.full ? 'в\u00a0любом из' : 'в\u00a0те же дни'} ${MONTHS_WORDS[months] ?? months} прошлых месяцев.`;
  const what = `${WORDS[much.length] ?? much.length} ${plural(much.length, 'категория', 'категории', 'категорий')} дороже, ${than}`;
  const phrase =
    much.length === 0
      ? `${total} В привычных категориях лишнего не видно.`
      : change && change.percent < 0
        ? `${total} Но ${what}`
        : `${total} ${what.charAt(0).toUpperCase()}${what.slice(1)}`;
  const why = saving.ok
    ? undefined
    : saving.why === 'rate'
      ? 'Сколько можно было сэкономить, не посчитано: у части операций нет курса.'
      : saving.why === 'unknown'
        ? `Сколько можно было сэкономить, не посчитано: о ${Math.round(review.unknownShare * 100)}\u00a0% обычных трат ничего не известно (переводы, наличные, прочее).`
        : undefined;

  const longest = Math.max(1, ...much.map((r) => r.sum));
  return (
    <>
      {saving.ok ? (
        <Answer
          sum
          testId="review-saving"
          label="Можно было сэкономить около"
          value={money(saving.total)}
        />
      ) : (
        <Answer sum testId="review-spent" label="Потрачено" value={money(review.spent)} />
      )}
      <p
        className="text-muted -mt-0.5 text-sm leading-[1.45] text-pretty"
        data-testid="review-phrase"
      >
        {[phrase.trim(), why].filter(Boolean).join(' ')}
      </p>
      {notes}
      {much.length > 0 && (
        <Panel label="Дороже обычного">
          <ul className="pt-[5px] pb-px">
            {much.map((r) => (
              <MuchRow key={r.category} row={r} longest={longest} period={period} ctx={ctx} />
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

/** Why it is dearer, in words: «Чаще: 9 раз вместо 4», «Дороже: 540 ₽ за раз вместо 300 ₽». */
function whyText(r: ReviewRow, money: (v: number) => string): string | undefined {
  if (!r.split || !r.usualCount || !r.usual) return undefined;
  const often = `${timesText(r.count)} вместо ${formatNum(r.usualCount, 1)}`;
  const price = `${money(r.sum / r.count)} за раз вместо ${money(r.usual / r.usualCount)}`;
  if (r.split.mostly === 'count') return `Чаще: ${often}`;
  if (r.split.mostly === 'price') return `Дороже: ${price}`;
  return `Чаще и дороже: ${often}, ${price}`;
}

function MuchRow({
  row,
  longest,
  period,
  ctx,
}: {
  row: ReviewRow;
  longest: number;
  period: Period;
  ctx: TxContext;
}) {
  const navigate = useNavigate();
  const { icon: Glyph, tint } = categoryLook(row.category);
  const money = (v: number) => moneyText(v, ctx.currency);
  const top = topOf(row);
  const why = whyText(row, money);
  return (
    <li>
      <button
        type="button"
        onClick={() =>
          void navigate(
            `/money/ops?cat=${encodeURIComponent(row.category)}&p=${periodParam(period)}&kind=spending`,
          )
        }
        className="active:bg-pressed grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3.5 pt-[5px] pb-[13px] text-left transition-colors duration-150"
      >
        <span className="narrow:gap-2 flex min-w-0 items-center gap-3">
          <Glyph
            className="mx-px size-5 shrink-0"
            style={{ color: tintColor(tint) }}
            aria-hidden="true"
          />
          <span className="text-body narrow:text-sm min-w-0 font-medium wrap-anywhere">
            {row.category}
          </span>
        </span>
        <b className="narrow:text-body text-base font-semibold whitespace-nowrap">
          +{money(row.sum - top)}
        </b>
        <Segments
          bare
          className="col-span-2 mt-[7px]"
          excess="more"
          parts={[{ tint, value: row.sum }]}
          goal={top}
          length={Math.max(1, Math.round((top / longest) * FULL_ROW))}
          grow
          padTo={FULL_ROW}
        />
        <span className="text-muted col-span-2 mt-[11px] text-sm leading-[1.35] text-pretty">
          {money(row.sum)}, раньше не больше {money(top)}
          {why && <span className="block">{why}</span>}
        </span>
      </button>
    </li>
  );
}

const smallTitle = (s: SmallPurchases) => (s.kind === 'recipient' ? txTitle(s.sample) : s.category);

/** «Уходит понемногу»: small purchases that add up, and what the exchanges took. */
function SmallPanel({ review, month, ctx }: { review: Review; month: string; ctx: TxContext }) {
  const { small, exchange, scope } = review;
  if (small.length === 0 && !exchange.worthSaying) return null;
  const money = (v: number) => moneyText(v, ctx.currency);
  return (
    <Panel>
      <PanelStrip icon={Coffee} tint="cat-cafe" title="Уходит понемногу" />
      <ul className="divide-border divide-y">
        {small.map((s) => (
          <li key={`${s.kind}|${smallTitle(s)}`}>
            <RecordRow
              {...txLook(s.sample)}
              title={smallTitle(s)}
              note={`${timesText(s.count)}${
                s.usual && scope.base.length >= 2 ? `, обычно ${formatNum(s.usual.count, 1)}` : ''
              }`}
              sum={money(s.sum)}
              to={
                s.kind === 'recipient'
                  ? `/money/ops?q=${encodeURIComponent(smallTitle(s))}&p=${month}`
                  : `/money/ops?cat=${encodeURIComponent(s.category)}&p=${month}&kind=spending`
              }
            />
          </li>
        ))}
        {exchange.worthSaying && (
          <li>
            <RecordRow
              icon={ArrowLeftRight}
              title="Потери на обмене"
              note={`${formatNum((exchange.loss / exchange.turnover) * 100, 1)}\u00a0% от ${money(exchange.turnover)}${
                exchange.alone > 0 ? `, без пары: ${exchange.alone}` : ''
              }`}
              sum={money(exchange.loss)}
              to={`/money/ops?p=${month}&kind=other`}
            />
          </li>
        )}
      </ul>
    </Panel>
  );
}

const EVERY_PAYMENT = { 1: 'в месяц', 3: 'раз в 3 месяца', 12: 'раз в год' } as const;

/** «Подписки за год»: what became dearer and what may be forgotten, the rest in a tray. */
function SubscriptionsPanel({ review, ctx }: { review: Review; ctx: TxContext }) {
  const { show, sheet } = useRecurringSheet(ctx);
  const { regular } = review;
  const isHome = (r: Recurring) => FIXED_CATEGORIES.has(r.category ?? '');
  const subs = regular.list
    .filter((r) => !isHome(r))
    .sort((a, b) => yearOf(b, ctx) - yearOf(a, ctx));
  if (subs.length === 0) return null;
  const money = (v: number) => moneyText(v, ctx.currency);
  const dearer = new Map(regular.dearer.map((d) => [d.name, d]));
  const asked = new Set(
    [...regular.ask]
      .sort((a, b) => b.perYear - a.perYear)
      .filter((a) => !dearer.has(a.name))
      .slice(0, ASK_SHOWN)
      .map((a) => a.name),
  );
  const news = subs.filter((r) => dearer.has(r.name) || asked.has(r.name));
  const same = subs.filter((r) => !news.includes(r));
  const homeDearer = regular.list.filter((r) => isHome(r) && dearer.has(r.name));
  const year = (r: Recurring) =>
    paymentValue(r, ctx) === undefined ? 'нет курса' : money(yearOf(r, ctx));
  const each = (r: Recurring) => `${paymentText(r, ctx)} ${EVERY_PAYMENT[r.months]}`;
  return (
    <Panel>
      <PanelStrip
        icon={Repeat}
        tint="cat-subs"
        title="Подписки"
        note="за год"
        answer={money(regular.otherPerMonth * 12)}
      />
      {news.length > 0 && (
        <ul className="divide-border divide-y">
          {news.map((r) => {
            const was = dearer.get(r.name)?.from;
            return (
              <li key={r.key}>
                <RecordRow
                  title={r.name}
                  note={
                    was === undefined
                      ? `${each(r)}. Ещё пользуетесь?`
                      : `подорожало: ${each(r)}, было ${money(was)}`
                  }
                  sum={year(r)}
                  onClick={() => show(r)}
                />
              </li>
            );
          })}
        </ul>
      )}
      {(same.length > 0 || regular.homePerMonth > 0) && (
        <Fold
          title={
            same.length === 0
              ? 'Жильё и связь отдельно'
              : news.length > 0
                ? `Ещё ${same.length} без изменений`
                : `Без изменений: ${same.length}`
          }
          {...(same.length > 0 && news.length > 0
            ? { answer: money(same.reduce((s, r) => s + yearOf(r, ctx), 0)) }
            : {})}
        >
          {same.length > 0 && (
            <TrayList>
              {same.map((r) => (
                <li key={r.key}>
                  <RecordRow
                    title={r.name}
                    note={each(r)}
                    sum={year(r)}
                    onClick={() => show(r)}
                    inTray
                  />
                </li>
              ))}
            </TrayList>
          )}
          {regular.homePerMonth > 0 && (
            <p className="text-muted border-border -mx-3.5 border-t px-3.5 pt-2.5 text-sm text-pretty first:-mt-0 first:border-t-0 first:pt-0">
              Жильё и связь отдельно: {money(regular.homePerMonth * 12)} в год
              {homeDearer.length > 0 &&
                `, подорожало: ${homeDearer.map((r) => `${r.name} (${paymentText(r, ctx)}, было ${money(dearer.get(r.name)?.from ?? 0)})`).join(', ')}`}
            </p>
          )}
        </Fold>
      )}
      {sheet}
    </Panel>
  );
}
const yearOf = (r: Recurring, ctx: TxContext) => ((paymentValue(r, ctx) ?? 0) / r.months) * 12;

/** «Не как обычно»: less than usual (is everything written down?), new, big one-off purchases. */
function UnusualPanel({ review, month, ctx }: { review: Review; month: string; ctx: TxContext }) {
  if (review.scope.base.length < 2 || review.scope.day < REVIEW.fromDay) return null;
  const money = (v: number) => moneyText(v, ctx.currency);
  const few = review.rows.filter((r) => r.kind === 'few');
  const fresh = review.rows.filter((r) => r.kind === 'new');
  const names = (rows: ReviewRow[]) =>
    rows.map((r) => shortCategory(r.category).toLowerCase()).join(', ');
  const normal = names(review.rows.filter((r) => r.kind === 'normal'));
  const unknown = names(review.rows.filter((r) => r.kind === 'nodata'));
  if (few.length + fresh.length + review.bigs.length === 0 && !normal && !unknown) return null;
  const opsOf = (category: string) =>
    `/money/ops?cat=${encodeURIComponent(category)}&p=${month}&kind=spending`;
  return (
    <Panel>
      <PanelStrip icon={CircleQuestionMark} title="Не как обычно" />
      {few.length + fresh.length + review.bigs.length > 0 && (
        <ul className="divide-border divide-y">
          {few.map((r) => (
            <li key={r.category}>
              <RecordRow
                {...categoryLook(r.category)}
                title={r.category}
                note={`обычно ${money(r.usual ?? 0)}. Всё записано?`}
                sum={money(r.sum)}
                to="/money/add"
              />
            </li>
          ))}
          {fresh.map((r) => (
            <li key={r.category}>
              <RecordRow
                {...categoryLook(r.category)}
                title={r.category}
                note="раньше не было"
                sum={money(r.sum)}
                to={opsOf(r.category)}
              />
            </li>
          ))}
          {review.bigs.map(({ t, value }) => (
            <li key={t.id}>
              <RecordRow
                {...txLook(t)}
                title={txTitle(t)}
                note="крупная разовая трата"
                sum={money(value)}
                to={
                  t.counterparty
                    ? `/money/ops?q=${encodeURIComponent(t.counterparty)}&p=${month}`
                    : opsOf(t.category ?? '')
                }
              />
            </li>
          ))}
        </ul>
      )}
      {(normal || unknown) && (
        <p className="text-note text-muted px-3.5 py-3 text-pretty">
          {normal && `Как обычно: ${normal}`}
          {normal && unknown && '. '}
          {unknown && `Не хватает данных: ${unknown}`}
        </p>
      )}
    </Panel>
  );
}

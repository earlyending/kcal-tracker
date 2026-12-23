import { useState } from 'react';
import { periodParam, periodRange, type Period } from '../../lib/finance/period';
import { SPENDING_KINDS, categoryOf, type CategoryRow } from '../../lib/finance/summary';
import type { FinTx } from '../../lib/finance/types';
import { plural } from '../../lib/plural';
import { cn } from '../../ui/cn';
import { FoldArrow } from '../../ui/Fold';
import { Panel } from '../../ui/Panel';
import { SCROLL_TARGET } from '../../ui/scroll';
import { tintColor, type Tint } from '../../ui/tint';
import { useFold } from '../../ui/useFold';
import { categoryLook } from './look';
import { PanelFoot, TextLink } from './parts';
import type { SpendRow } from './spendRow';
import { TxList, type TxContext } from './TxList';
import { byNewest } from './txUtils';
import { categoryId, moneyText, operations } from './words';

const SHOWN = 6;
const OPS_INLINE = 5;

/** How big a sum is beside the largest one, which takes the whole width. */
function Bar({ tint, percent }: { tint: Tint; percent: number }) {
  return (
    <span aria-hidden="true" className="bg-segment mt-1.5 block h-1 overflow-hidden rounded-full">
      {percent > 0 && (
        <span
          data-testid="category-bar"
          className="block h-full min-w-1 rounded-full"
          style={{ width: `${percent}%`, backgroundColor: tintColor(tint) }}
        />
      )}
    </span>
  );
}

/** One category: a press opens its share, its count and its last operations right here. */
function Category({
  row,
  share,
  bar,
  ops,
  period,
  ctx,
  open,
  onOpenChange,
}: {
  row: CategoryRow;
  share: number;
  /** Percent of the largest category */
  bar: number;
  ops: () => FinTx[];
  period: Period;
  ctx: TxContext;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const fold = useFold({ open, onOpenChange });
  const { icon: Glyph, tint } = categoryLook(row.category);
  const list = open ? ops() : [];
  return (
    <div
      id={categoryId(row.category)}
      className={cn('relative', SCROLL_TARGET, open && 'bg-pressed')}
    >
      {open && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[3px]"
          style={{ backgroundColor: tintColor(tint) }}
        />
      )}
      <button
        type="button"
        {...fold.toggle}
        className="active:bg-pressed narrow:gap-2.5 flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left transition-colors duration-150"
      >
        <span
          aria-hidden="true"
          className="bg-raised narrow:size-9 flex size-10 shrink-0 items-center justify-center rounded-full"
        >
          <Glyph className="size-5" style={{ color: tintColor(tint) }} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-3">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="text-body narrow:text-sm line-clamp-2 leading-[1.3] font-medium wrap-break-word">
                {row.category}
              </span>
              <FoldArrow open={open} />
            </span>
            <b className="narrow:text-body text-base font-semibold whitespace-nowrap">
              {moneyText(row.total, ctx.currency)}
            </b>
          </span>
          <Bar tint={tint} percent={bar} />
        </span>
      </button>
      <div {...fold.tray} className="narrow:pl-[60px] pr-3.5 pb-1.5 pl-[66px]">
        {open && (
          <>
            <p className="text-muted pb-1 text-sm">
              {share}&nbsp;% трат, {operations(row.count)}
            </p>
            <TxList txs={list.slice(0, OPS_INLINE)} ctx={ctx} showDate bare inTray />
            {list.length > OPS_INLINE && (
              <TextLink
                to={`/money/ops?cat=${encodeURIComponent(row.category)}&p=${periodParam(period)}&kind=spending`}
              >
                Все {operations(list.length)}
              </TextLink>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Categories with sums, the biggest first. Which one is open is known above: a cell of the large row opens it too. */
export function CategoriesPanel({
  rows,
  look,
  txs,
  period,
  ctx,
  open,
  onOpen,
}: {
  rows: CategoryRow[];
  look: SpendRow;
  txs: FinTx[];
  period: Period;
  ctx: TxContext;
  open: string | undefined;
  onOpen: (category: string | undefined) => void;
}) {
  const [all, setAll] = useState(false);
  const { from, to } = periodRange(period);
  const hidden = rows.length - SHOWN;
  const opsOf = (category: string) =>
    txs
      .filter(
        (t) =>
          (!from || t.date >= from) &&
          (!to || t.date <= to) &&
          SPENDING_KINDS.has(t.kind) &&
          categoryOf(t) === category,
      )
      .sort(byNewest);
  return (
    <Panel>
      <div className="pb-1.5">
        <header className="px-3.5 pt-3.5 pb-2">
          <h2 className="text-base font-semibold">Категории</h2>
          <p className="text-muted text-sm">Где потрачено больше всего</p>
        </header>
        {(all || hidden <= 1 ? rows : rows.slice(0, SHOWN)).map((r, i) => (
          <Category
            key={r.category}
            row={r}
            share={look.shares[i] ?? 0}
            bar={look.bars[i] ?? 0}
            ops={() => opsOf(r.category)}
            period={period}
            ctx={ctx}
            open={open === r.category}
            onOpenChange={(o) => onOpen(o ? r.category : undefined)}
          />
        ))}
      </div>
      {hidden > 1 && (
        <PanelFoot>
          <TextLink onClick={() => setAll(!all)}>
            {all
              ? 'Свернуть'
              : `Ещё ${hidden} ${plural(hidden, 'категория', 'категории', 'категорий')}`}
          </TextLink>
        </PanelFoot>
      )}
    </Panel>
  );
}

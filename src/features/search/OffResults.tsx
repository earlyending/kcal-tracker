import { useNavigate } from 'react-router';
import { db } from '../../lib/db/db';
import type { Meal } from '../../lib/db/types';
import type { OffProduct } from '../../lib/foods/off';
import { offProductToFood, saveOffFood } from '../../lib/foods/offFoods';
import { formatGrouped } from '../../lib/format';
import { Panel, PanelStrip } from '../../ui/Panel';
import { diaryQuery } from '../diary/diaryParams';
import type { CustomFoodPrefill } from '../foods/CustomFoodPage';
import { foodRowClass } from './FoodRows';

export type OffState =
  | { status: 'idle' }
  | { status: 'loading'; query: string }
  | { status: 'done'; query: string; products: OffProduct[]; total: number }
  | { status: 'error'; query: string; message: string };

/** What the internet search found; a product without calories opens the form to fill them in. */
export function OffResults({ state, date, meal }: { state: OffState; date: string; meal: Meal }) {
  const navigate = useNavigate();
  if (state.status === 'idle') return null;
  if (state.status === 'loading') {
    return (
      <p className="text-muted text-body px-1" role="status">
        Ищу в Open Food Facts…
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <p role="alert" className="text-danger text-body px-1">
        {state.message}
      </p>
    );
  }
  async function open(p: OffProduct) {
    const food = offProductToFood(p);
    if (food) {
      const saved = await saveOffFood(db, food);
      void navigate(`/food/${encodeURIComponent(saved.id)}${diaryQuery(date, meal)}`);
    } else {
      const prefill: CustomFoodPrefill = {
        per100g: p.per100g,
        ...(p.name ? { name: p.name } : {}),
        ...(p.brand ? { brand: p.brand } : {}),
      };
      void navigate(`/food/new${diaryQuery(date, meal)}&barcode=${p.code}`, { state: prefill });
    }
  }
  return (
    <>
      <Panel>
        <PanelStrip
          title={`Open Food Facts: ${
            state.products.length === 0
              ? 'ничего не нашлось'
              : `показано ${state.products.length} из ${state.total}`
          }`}
        />
        {state.products.length > 0 && (
          <ul className="divide-border divide-y">
            {state.products.map((p) => (
              <li key={p.code}>
                <button type="button" onClick={() => void open(p)} className={foodRowClass}>
                  <span className="min-w-0 flex-1">
                    <span className="text-body line-clamp-2 leading-snug font-medium">
                      {p.name ?? `Товар ${p.code}`}
                    </span>
                    {p.brand && (
                      <span className="text-muted text-note block truncate">{p.brand}</span>
                    )}
                  </span>
                  {p.per100g.kcal === undefined ? (
                    <span className="text-muted text-note shrink-0">нет калорий</span>
                  ) : (
                    <b className="shrink-0 text-base font-semibold">
                      {formatGrouped(p.per100g.kcal)}
                      <span className="sr-only"> ккал на 100 г</span>
                    </b>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <p className="text-muted text-note px-1">Данные о продуктах: Open Food Facts (ODbL)</p>
    </>
  );
}

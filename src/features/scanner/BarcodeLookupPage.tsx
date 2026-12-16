import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import { normalizeBarcode } from '../../lib/foods/barcode';
import { fetchAndCache, lookupBarcode, type LookupResult } from '../../lib/foods/offFoods';
import { Card, PrimaryButton, SecondaryButton } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import type { CustomFoodPrefill } from '../foods/CustomFoodPage';

/** Cached OFF products older than this are refreshed quietly when online. */
const REFRESH_AFTER_MS = 30 * 86_400_000;

export function BarcodeLookupPage() {
  const { code: raw = '' } = useParams();
  const code = normalizeBarcode(raw);
  const navigate = useNavigate();
  const { date, meal } = useDiaryParams();
  const query = diaryQuery(date, meal);
  const [result, setResult] = useState<LookupResult | 'loading'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    void lookupBarcode(db, code, { appVersion: __APP_VERSION__ }).then((r) => {
      if (cancelled) return;
      if (r.kind === 'found') {
        const food = r.food;
        if (
          r.cached &&
          food.source === 'off' &&
          navigator.onLine &&
          Date.now() - food.updatedAt > REFRESH_AFTER_MS
        ) {
          void fetchAndCache(db, code, { appVersion: __APP_VERSION__ });
        }
        void navigate(`/food/${encodeURIComponent(food.id)}${query}`, { replace: true });
      } else {
        setResult(r);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [code, attempt, navigate, query]);

  const createOwn = (prefill?: CustomFoodPrefill) =>
    void navigate(`/food/new${query}&barcode=${code ?? ''}`, { state: prefill ?? null });

  return (
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <PageTitle>Штрихкод {code ?? raw}</PageTitle>
      {!code ? (
        <Card>
          <p className="mb-3">Такого штрихкода не бывает: проверьте цифры.</p>
          <Link to={`/scan${query}`} className="text-accent">
            Ввести заново
          </Link>
        </Card>
      ) : result === 'loading' ? (
        <p className="text-muted" role="status">
          Ищу товар…
        </p>
      ) : (
        <Card>
          {result.kind === 'not_found' && (
            <>
              <p className="mb-1 font-semibold">Товар не найден в Open Food Facts</p>
              <p className="text-muted mb-4 text-sm">
                Можно добавить его самому — данные с упаковки, штрихкод уже подставлен. В следующий
                раз сканер найдёт его сразу.
              </p>
              <PrimaryButton onClick={() => createOwn()}>Создать свой продукт</PrimaryButton>
            </>
          )}
          {result.kind === 'no_energy' && (
            <>
              <p className="mb-1 font-semibold">
                {result.product.name ?? 'Товар найден'}, но без калорий
              </p>
              <p className="text-muted mb-4 text-sm">
                В Open Food Facts у этого товара не указана энергетическая ценность. Перепишите её с
                упаковки — остальные известные данные я подставлю.
              </p>
              <PrimaryButton
                onClick={() =>
                  createOwn({
                    per100g: result.product.per100g,
                    ...(result.product.name ? { name: result.product.name } : {}),
                    ...(result.product.brand ? { brand: result.product.brand } : {}),
                  })
                }
              >
                Дополнить и сохранить
              </PrimaryButton>
            </>
          )}
          {result.kind === 'error' && (
            <>
              <p role="alert" className="text-danger mb-4">
                {result.message}
              </p>
              <div className="space-y-2">
                <PrimaryButton
                  onClick={() => {
                    setResult('loading');
                    setAttempt((a) => a + 1);
                  }}
                >
                  Повторить
                </PrimaryButton>
                <SecondaryButton onClick={() => createOwn()}>Создать свой продукт</SecondaryButton>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}

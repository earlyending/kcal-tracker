import { RefreshCw, ScanBarcode } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../lib/db/db';
import { normalizeBarcode } from '../../lib/foods/barcode';
import { fetchAndCache, lookupBarcode, type LookupResult } from '../../lib/foods/offFoods';
import { WideButton } from '../../ui/button';
import { EmptyPanel } from '../../ui/Panel';
import { Pill } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import type { CustomFoodPrefill } from '../foods/CustomFoodPage';

/** Cached OFF products older than this are refreshed quietly when online. */
const REFRESH_AFTER_MS = 30 * 86_400_000;

function Name({ children }: { children: ReactNode }) {
  return <b className="text-text mb-1 block font-semibold wrap-anywhere">{children}</b>;
}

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
    <section>
      <InnerTitle title="Штрихкод" date={code} />
      <div className="flex flex-col gap-2.5">
        {!code ? (
          <>
            <EmptyPanel>
              <Name>Такого штрихкода не бывает</Name>
              <span className="wrap-anywhere">{raw}</span>: проверьте цифры.
            </EmptyPanel>
            <WideButton icon={ScanBarcode} to={`/scan${query}`}>
              Ввести заново
            </WideButton>
          </>
        ) : result === 'loading' ? (
          <p className="text-muted text-body" role="status">
            Ищу товар…
          </p>
        ) : result.kind === 'not_found' ? (
          <>
            <EmptyPanel>
              <Name>Товар не найден в Open Food Facts</Name>
              Можно добавить его самому: данные с упаковки, штрихкод уже подставлен. В следующий раз
              сканер найдёт его сразу.
            </EmptyPanel>
            <WideButton onClick={() => createOwn()}>Создать свой продукт</WideButton>
          </>
        ) : result.kind === 'no_energy' ? (
          <>
            <EmptyPanel>
              <Name>{result.product.name ?? 'Товар найден'}, но без калорий</Name>
              Энергетическая ценность этого товара в Open Food Facts не указана. Перепишите её с
              упаковки, остальные известные данные я подставлю.
            </EmptyPanel>
            <WideButton
              onClick={() =>
                createOwn({
                  per100g: result.product.per100g,
                  ...(result.product.name ? { name: result.product.name } : {}),
                  ...(result.product.brand ? { brand: result.product.brand } : {}),
                })
              }
            >
              Дополнить и сохранить
            </WideButton>
          </>
        ) : result.kind === 'error' ? (
          <>
            <div role="alert">
              <EmptyPanel>{result.message}</EmptyPanel>
            </div>
            <WideButton
              icon={RefreshCw}
              onClick={() => {
                setResult('loading');
                setAttempt((a) => a + 1);
              }}
            >
              Повторить
            </WideButton>
            <Pill onClick={() => createOwn()}>Создать свой продукт</Pill>
          </>
        ) : null}
      </div>
    </section>
  );
}

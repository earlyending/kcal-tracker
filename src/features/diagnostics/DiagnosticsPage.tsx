import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageTitle } from '../../ui/Placeholder';
import { isStandalone, isStoragePersisted } from '../../lib/platform';
import {
  fetchOffProduct,
  searchOff,
  type OffNutrientsPer100g,
  type OffProduct,
  type OffProductResult,
  type OffSearchResult,
} from '../../lib/foods/off';

// Temporary screen (PLAN phase 1): checks network, CORS and Open Food Facts from the real iPhone.

const SAMPLE_BARCODES = [
  { code: '3017624010701', label: 'Nutella' },
  { code: '4601674085292', label: 'Кетчуп (РФ)' },
];

type Timed<T> = { result: T; ms: number };

function formatValue(value: number | undefined, digits: number): string {
  return value === undefined ? 'нет данных' : value.toFixed(digits).replace('.', ',');
}

function NutrientsLine({ n }: { n: OffNutrientsPer100g }) {
  return (
    <p className="text-muted text-sm">
      На 100 г: {formatValue(n.kcal, 0)} ккал · Б {formatValue(n.protein, 1)} · Ж{' '}
      {formatValue(n.fat, 1)} · У {formatValue(n.carbs, 1)}
    </p>
  );
}

function productTitle(p: OffProduct): string {
  const name = p.name ?? 'Без названия';
  return p.brand ? `${name} — ${p.brand}` : name;
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-surface border-border mb-4 rounded-xl border p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Button({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="bg-accent active:bg-accent-strong min-h-11 rounded-lg px-4 font-semibold text-white disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function ProductOutcome({ outcome }: { outcome: Timed<OffProductResult> }) {
  const { result, ms } = outcome;
  const time = <span className="text-muted text-xs"> ({Math.round(ms)} мс)</span>;
  switch (result.kind) {
    case 'found':
      return (
        <div>
          <p className="text-ok">✓ Найдено{time}</p>
          <p className="mt-1">{productTitle(result.product)}</p>
          <NutrientsLine n={result.product.per100g} />
        </div>
      );
    case 'not_found':
      return <p>Такого штрихкода нет в Open Food Facts{time}</p>;
    case 'invalid_barcode':
      return <p className="text-danger">Штрихкод — это 8–14 цифр</p>;
    case 'rate_limited':
      return <p className="text-danger">Слишком много запросов, попробуйте через минуту{time}</p>;
    case 'error':
      return (
        <p className="text-danger">
          ✗ {result.message}
          {time}
        </p>
      );
  }
}

function SearchOutcome({ outcome }: { outcome: Timed<OffSearchResult> }) {
  const { result, ms } = outcome;
  const time = <span className="text-muted text-xs"> ({Math.round(ms)} мс)</span>;
  if (result.kind === 'rate_limited') {
    return <p className="text-danger">Слишком много запросов, попробуйте через минуту{time}</p>;
  }
  if (result.kind === 'error') {
    return (
      <p className="text-danger">
        ✗ {result.message}
        {time}
      </p>
    );
  }
  return (
    <div>
      <p className="text-ok">
        ✓ Найдено товаров: {result.total}
        {time}
      </p>
      <ul className="mt-2 space-y-2">
        {result.products.slice(0, 5).map((p) => (
          <li key={p.code} className="border-border border-t pt-2">
            <p>{productTitle(p)}</p>
            <NutrientsLine n={p.per100g} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function yesNo(value: boolean | undefined): string {
  if (value === undefined) return 'не поддерживается';
  return value ? 'да' : 'нет';
}

async function timed<T>(run: () => Promise<T>): Promise<Timed<T>> {
  const start = performance.now();
  const result = await run();
  return { result, ms: performance.now() - start };
}

export function DiagnosticsPage() {
  const [barcode, setBarcode] = useState(SAMPLE_BARCODES[0]?.code ?? '');
  const [productOutcome, setProductOutcome] = useState<Timed<OffProductResult>>();
  const [searchOutcome, setSearchOutcome] = useState<Timed<OffSearchResult>>();
  const [busy, setBusy] = useState<'product' | 'search' | null>(null);
  const [persisted, setPersisted] = useState<boolean | undefined | 'loading'>('loading');

  useEffect(() => {
    let alive = true;
    void isStoragePersisted().then((v) => {
      if (alive) setPersisted(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function checkProduct() {
    setBusy('product');
    setProductOutcome(await timed(() => fetchOffProduct(barcode, __APP_VERSION__)));
    setBusy(null);
  }

  async function checkSearch() {
    setBusy('search');
    setSearchOutcome(await timed(() => searchOff('гречка')));
    setBusy(null);
  }

  const swActive = 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null;

  return (
    <div>
      <Link to="/profile" className="text-accent mb-2 inline-block py-2">
        ‹ Профиль
      </Link>
      <PageTitle>Диагностика</PageTitle>

      <Card title="Штрихкод в Open Food Facts">
        <div className="mb-3 flex flex-wrap gap-2">
          {SAMPLE_BARCODES.map((s) => (
            <button
              key={s.code}
              type="button"
              onClick={() => setBarcode(s.code)}
              className="border-border text-muted rounded-full border px-3 py-1 text-sm"
            >
              {s.label}
            </button>
          ))}
        </div>
        <label className="text-muted mb-1 block text-sm" htmlFor="barcode">
          Штрихкод (можно ввести с упаковки)
        </label>
        <div className="flex gap-2">
          <input
            id="barcode"
            inputMode="numeric"
            autoComplete="off"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ''))}
            className="bg-surface-2 border-border min-h-11 min-w-0 flex-1 rounded-lg border px-3"
          />
          <Button onClick={() => void checkProduct()} disabled={busy !== null}>
            {busy === 'product' ? '…' : 'Проверить'}
          </Button>
        </div>
        {productOutcome && (
          <div className="mt-3">
            <ProductOutcome outcome={productOutcome} />
          </div>
        )}
      </Card>

      <Card title="Поиск «гречка»">
        <Button onClick={() => void checkSearch()} disabled={busy !== null}>
          {busy === 'search' ? 'Ищу…' : 'Проверить поиск'}
        </Button>
        {searchOutcome && (
          <div className="mt-3">
            <SearchOutcome outcome={searchOutcome} />
          </div>
        )}
      </Card>

      <Card title="Справка">
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
          <dt className="text-muted">Открыто как приложение</dt>
          <dd>{yesNo(isStandalone())}</dd>
          <dt className="text-muted">Интернет</dt>
          <dd>{yesNo(navigator.onLine)}</dd>
          <dt className="text-muted">Офлайн-кеш работает</dt>
          <dd>{yesNo(swActive)}</dd>
          <dt className="text-muted">Постоянное хранилище</dt>
          <dd>{persisted === 'loading' ? '…' : yesNo(persisted)}</dd>
          <dt className="text-muted">Версия</dt>
          <dd>{__APP_VERSION__}</dd>
          <dt className="text-muted">Сборка</dt>
          <dd>{new Date(__BUILD_TIME__).toLocaleString('ru-RU')}</dd>
        </dl>
      </Card>

      <p className="text-muted text-xs">
        Данные о продуктах: Open Food Facts (ODbL). Временный экран для проверки связи.
      </p>
    </div>
  );
}

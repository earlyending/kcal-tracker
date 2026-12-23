import { useEffect, useState, type ReactNode } from 'react';
import { Info, ScanBarcode, Search } from 'lucide-react';
import { isStandalone, isStoragePersisted } from '../../lib/platform';
import {
  fetchOffProduct,
  searchOff,
  type OffNutrientsPer100g,
  type OffProduct,
  type OffProductResult,
  type OffSearchResult,
} from '../../lib/foods/off';
import { Button } from '../../ui/button';
import { FieldLabel, TextInput } from '../../ui/controls';
import { Panel, PanelStrip } from '../../ui/Panel';
import { Pill, Pills } from '../../ui/Pills';
import { InnerTitle } from '../../ui/ScreenTitle';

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
  const parts = [
    `${formatValue(n.kcal, 0)}\u00a0ккал`,
    `Б\u00a0${formatValue(n.protein, 1)}`,
    `Ж\u00a0${formatValue(n.fat, 1)}`,
    `У\u00a0${formatValue(n.carbs, 1)}`,
  ];
  return <p className="text-muted text-sm">На 100 г: {parts.join(', ')}</p>;
}

function productTitle(p: OffProduct): string {
  const name = p.name ?? 'Без названия';
  return p.brand ? `${name} — ${p.brand}` : name;
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="text-body narrow:text-sm flex min-h-11 items-center justify-between gap-3 px-3.5">
      <dt className="text-muted">{name}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}

function ProductOutcome({ outcome }: { outcome: Timed<OffProductResult> }) {
  const { result, ms } = outcome;
  const time = <span className="text-muted text-xs"> ({Math.round(ms)} мс)</span>;
  switch (result.kind) {
    case 'found':
      return (
        <div>
          <p className="text-ok">Найдено{time}</p>
          <p className="mt-1 wrap-anywhere">{productTitle(result.product)}</p>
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
          {result.message}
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
        {result.message}
        {time}
      </p>
    );
  }
  return (
    <div>
      <p className="text-ok">
        Найдено товаров: {result.total}
        {time}
      </p>
      <ul className="mt-2 space-y-2">
        {result.products.slice(0, 5).map((p) => (
          <li key={p.code} className="border-border border-t pt-2">
            <p className="wrap-anywhere">{productTitle(p)}</p>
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
    <section>
      <InnerTitle from="Данные" to="/profile/data" title="Диагностика" />
      <div className="space-y-2.5">
        <Panel>
          <PanelStrip icon={Info} title="Справка" />
          <dl className="divide-border divide-y">
            <Fact name="Открыто как приложение">{yesNo(isStandalone())}</Fact>
            <Fact name="Интернет">{yesNo(navigator.onLine)}</Fact>
            <Fact name="Офлайн-кеш работает">{yesNo(swActive)}</Fact>
            <Fact name="Постоянное хранилище">
              {persisted === 'loading' ? '…' : yesNo(persisted)}
            </Fact>
            <Fact name="Версия">{__APP_VERSION__}</Fact>
            <Fact name="Сборка">{new Date(__BUILD_TIME__).toLocaleString('ru-RU')}</Fact>
          </dl>
        </Panel>

        <Panel>
          <PanelStrip icon={ScanBarcode} title="Штрихкод в Open Food Facts" />
          <div className="p-3.5">
            <FieldLabel htmlFor="barcode">Штрихкод (можно ввести с упаковки)</FieldLabel>
            <div className="narrow:grid flex gap-2">
              <div className="min-w-0 flex-1">
                <TextInput
                  id="barcode"
                  inputMode="numeric"
                  value={barcode}
                  onChange={(v) => setBarcode(v.replace(/\D/g, ''))}
                />
              </div>
              <Button onClick={() => void checkProduct()} disabled={busy !== null}>
                {busy === 'product' ? '…' : 'Проверить'}
              </Button>
            </div>
            <div className="mt-2.5">
              <Pills label="Примеры">
                {SAMPLE_BARCODES.map((s) => (
                  <Pill key={s.code} onClick={() => setBarcode(s.code)}>
                    {s.label}
                  </Pill>
                ))}
              </Pills>
            </div>
            {productOutcome && (
              <div className="text-body mt-3">
                <ProductOutcome outcome={productOutcome} />
              </div>
            )}
          </div>
        </Panel>

        <Panel>
          <PanelStrip icon={Search} title="Поиск «гречка»" />
          <div className="p-3.5">
            <Button block onClick={() => void checkSearch()} disabled={busy !== null}>
              {busy === 'search' ? 'Ищу…' : 'Проверить поиск'}
            </Button>
            {searchOutcome && (
              <div className="text-body mt-3">
                <SearchOutcome outcome={searchOutcome} />
              </div>
            )}
          </div>
        </Panel>

        <p className="text-note text-muted px-0.5 text-pretty">
          Данные о продуктах: Open Food Facts (ODbL). Временный экран для проверки связи.
        </p>
      </div>
    </section>
  );
}

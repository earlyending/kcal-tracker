import { BookOpen, DatabaseBackup, ExternalLink, Globe, Library, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Fold } from '../../ui/Fold';
import { LowLine } from '../../ui/Line';
import { Panel, PanelStrip } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';

/** Libraries shipped in the app and their licences (checked from node_modules, 2026-12-17). */
const LIBRARIES: { name: string; what: string; license: string; url: string }[] = [
  { name: 'React', what: 'интерфейс', license: 'MIT', url: 'https://react.dev' },
  {
    name: 'React Router',
    what: 'переходы между экранами',
    license: 'MIT',
    url: 'https://reactrouter.com',
  },
  {
    name: 'Dexie.js',
    what: 'база данных на телефоне',
    license: 'Apache-2.0',
    url: 'https://dexie.org',
  },
  { name: 'Tailwind CSS', what: 'оформление', license: 'MIT', url: 'https://tailwindcss.com' },
  { name: 'Radix UI', what: 'меню и окна', license: 'MIT', url: 'https://www.radix-ui.com' },
  { name: 'shadcn/ui', what: 'стиль компонентов', license: 'MIT', url: 'https://ui.shadcn.com' },
  { name: 'Lucide', what: 'иконки', license: 'ISC', url: 'https://lucide.dev' },
  {
    name: 'Golos Text',
    what: 'шрифт',
    license: 'SIL OFL 1.1',
    url: 'https://github.com/googlefonts/golos-text',
  },
  {
    name: 'Tesseract.js',
    what: 'распознавание текста на фото',
    license: 'Apache-2.0',
    url: 'https://tesseract.projectnaptha.com',
  },
  {
    name: 'ZXing (zxing-wasm, barcode-detector)',
    what: 'сканер штрихкодов',
    license: 'Apache-2.0 / MIT',
    url: 'https://github.com/zxing-cpp/zxing-cpp',
  },
  { name: 'Zod', what: 'проверка данных', license: 'MIT', url: 'https://zod.dev' },
  {
    name: 'Workbox (vite-plugin-pwa)',
    what: 'работа без интернета',
    license: 'MIT',
    url: 'https://developer.chrome.com/docs/workbox',
  },
  {
    name: 'clsx, tailwind-merge, cva, tw-animate-css',
    what: 'служебные',
    license: 'MIT / Apache-2.0',
    url: 'https://github.com/dcastil/tailwind-merge',
  },
];

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent inline-flex min-h-11 items-center gap-1 text-sm underline-offset-2 active:underline"
    >
      {children}
      <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
    </a>
  );
}

function Source({
  title,
  links,
  children,
}: {
  title: string;
  links?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="px-3.5 py-2.5">
      <p className="text-body font-medium text-pretty">{title}</p>
      {children && <p className="text-muted mt-0.5 text-sm text-pretty">{children}</p>}
      {links && <div className="-mb-2.5 flex flex-wrap gap-x-2.5">{links}</div>}
    </li>
  );
}

export function AboutPage() {
  return (
    <section>
      <InnerTitle from="Профиль" to="/profile" title="О приложении" />
      <div className="space-y-2.5">
        <Panel label="Tracker">
          <div className="flex items-center gap-3.5 p-3.5">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt=""
              className="size-12 shrink-0 rounded-xl"
            />
            <div className="min-w-0">
              <h2 className="text-base font-semibold">Tracker</h2>
              <p className="text-muted text-sm">Личный трекер еды, веса и денег</p>
              <p className="text-muted text-sm" data-testid="about-version">
                Версия {__APP_VERSION__}
              </p>
            </div>
          </div>
        </Panel>

        <Panel lines>
          <PanelStrip icon={ShieldCheck} tint="ok" title="Ваши данные" />
          <p className="text-muted p-3.5 text-sm text-pretty">
            Всё хранится только на этом телефоне. Регистрации, сервера и рекламы нет. Удалите
            приложение с экрана «Домой» — данные удалятся вместе с ним, поэтому сохраняйте резервную
            копию.
          </p>
          <LowLine
            to="/profile/data"
            icon={DatabaseBackup}
            tint="ok"
            title="Данные и резервная копия"
          />
          <Fold icon={Globe} title="Что уходит в интернет">
            <ul className="text-muted space-y-2 text-sm text-pretty">
              <li>
                Штрихкод или поисковый запрос — в Open Food Facts, когда вы сканируете товар или
                ищете онлайн.
              </li>
              <li>
                «Деньги», вкладка «Капитал»: приложение спрашивает цены монет и курсы валют. Список
                всегда один и тот же, ваши счета и суммы не передаются.
              </li>
              <li>Проверка обновлений на GitHub Pages, откуда приложение загружено.</li>
              <li>Распознавание фото и сканер работают на телефоне.</li>
            </ul>
          </Fold>
        </Panel>

        <Panel>
          <PanelStrip icon={BookOpen} title="Источники данных" />
          <ul className="divide-border divide-y">
            <Source
              title="Данные о продуктах: Open Food Facts (ODbL)"
              links={
                <>
                  <Ext href="https://opendatacommons.org/licenses/odbl/1-0/">
                    Open Database License
                  </Ext>
                  <Ext href="https://world.openfoodfacts.org">openfoodfacts.org</Ext>
                </>
              }
            >
              Магазинные товары по штрихкоду и онлайн-поиску. База открытая, её заполняют
              пользователи — сверяйте с упаковкой.
            </Source>
            <Source
              title="USDA FoodData Central"
              links={<Ext href="https://fdc.nal.usda.gov">fdc.nal.usda.gov</Ext>}
            >
              Встроенная база продуктов и состав готовых рецептов: U.S. Department of Agriculture,
              Agricultural Research Service. Общественное достояние (CC0 1.0). Названия переведены
              на русский для этого приложения.
            </Source>
            <Source title="Нормы и формулы">
              Калории — формула Миффлина — Сан Жеора; витамины и минералы — справочные значения ЕС
              (Регламент 1169/2011); вода — рекомендации EFSA. Это ориентир, а не медицинская
              рекомендация.
            </Source>
            <Source
              title="Цены криптовалют: CoinGecko, запасной источник — Binance"
              links={<Ext href="https://www.coingecko.com">Data provided by CoinGecko</Ext>}
            />
            <Source
              title="Курсы валют: Банк России"
              links={<Ext href="https://www.cbr-xml-daily.ru">cbr-xml-daily.ru</Ext>}
            />
          </ul>
        </Panel>

        <Panel>
          <PanelStrip icon={Library} title="Открытые библиотеки" />
          <ul className="divide-border divide-y">
            {LIBRARIES.map((l) => (
              <li key={l.name}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="active:bg-pressed flex min-h-11 items-center justify-between gap-3 px-3.5 py-1.5 transition-colors duration-150"
                >
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{l.name}</span>
                    <span className="text-muted"> — {l.what}</span>
                  </span>
                  <span className="text-note text-muted shrink-0">{l.license}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="text-note text-muted px-3.5 py-2.5 text-pretty">
            Спасибо авторам. Полные тексты лицензий — на сайтах проектов.
          </p>
        </Panel>
      </div>
    </section>
  );
}

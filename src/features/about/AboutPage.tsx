import { ExternalLink, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BackButton } from '../../ui/BackButton';
import { Card } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';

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
      className="text-accent inline-flex items-center gap-1 underline-offset-2 active:underline"
    >
      {children}
      <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
  );
}

function Source({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <li className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <p className="font-medium">{title}</p>
      <div className="text-muted mt-0.5 text-sm">{children}</div>
    </li>
  );
}

export function AboutPage() {
  return (
    <div>
      <BackButton to="/profile" label="Профиль" />
      <PageTitle>О приложении</PageTitle>

      <Card className="flex items-center gap-4">
        <img
          src={`${import.meta.env.BASE_URL}icon.svg`}
          alt=""
          className="size-14 shrink-0 rounded-xl"
        />
        <div>
          <h2 className="text-lg font-semibold">Tracker</h2>
          <p className="text-muted text-sm">Личный трекер калорий и КБЖУ</p>
          <p className="text-muted text-sm" data-testid="about-version">
            Версия {__APP_VERSION__}
          </p>
        </div>
      </Card>

      <Card>
        <h2 className="mb-2 flex items-center gap-2 font-semibold">
          <ShieldCheck className="size-5 text-emerald-300" aria-hidden="true" />
          Ваши данные
        </h2>
        <p className="text-muted text-sm">
          Всё хранится только на этом телефоне. Регистрации, сервера и рекламы нет. В интернет
          уходят лишь штрихкод или поисковый запрос — в Open Food Facts, когда вы сканируете товар
          или ищете онлайн; на вкладке «Капитал» приложение спрашивает цены монет и курсы валют
          (список всегда один и тот же, ваши счета и суммы не передаются); ещё оно проверяет
          обновления на GitHub Pages, откуда загружено. Распознавание фото и сканер работают на
          телефоне. Удалите приложение с экрана «Домой» — данные удалятся вместе с ним, поэтому
          сохраняйте{' '}
          <Link to="/profile/data" className="text-accent">
            резервную копию
          </Link>
          .
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Источники данных</h2>
        <ul>
          <Source title="Цены криптовалют: CoinGecko, запасной источник — Binance">
            <Ext href="https://www.coingecko.com">Data provided by CoinGecko</Ext>
          </Source>
          <Source title="Курсы валют: Банк России">
            <Ext href="https://www.cbr-xml-daily.ru">cbr-xml-daily.ru</Ext>
          </Source>
          <Source title="Данные о продуктах: Open Food Facts (ODbL)">
            Магазинные товары по штрихкоду и онлайн-поиску. База открытая, её заполняют пользователи
            — сверяйте с упаковкой. Лицензия{' '}
            <Ext href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</Ext>,
            сайт <Ext href="https://world.openfoodfacts.org">openfoodfacts.org</Ext>.
          </Source>
          <Source title="USDA FoodData Central">
            Встроенная база продуктов и состав готовых рецептов: U.S. Department of Agriculture,
            Agricultural Research Service. Общественное достояние (CC0 1.0). Названия переведены на
            русский для этого приложения.{' '}
            <Ext href="https://fdc.nal.usda.gov">fdc.nal.usda.gov</Ext>
          </Source>
          <Source title="Нормы и формулы">
            Калории — формула Миффлина — Сан Жеора; витамины и минералы — справочные значения ЕС
            (Регламент 1169/2011); вода — рекомендации EFSA. Это ориентир, а не медицинская
            рекомендация.
          </Source>
        </ul>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Открытые библиотеки</h2>
        <ul className="space-y-2.5">
          {LIBRARIES.map((l) => (
            <li key={l.name} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-text active:text-accent"
                >
                  {l.name}
                </a>
                <span className="text-muted"> — {l.what}</span>
              </span>
              <span className="text-muted shrink-0 text-xs">{l.license}</span>
            </li>
          ))}
        </ul>
        <p className="text-muted mt-3 text-xs">
          Спасибо авторам. Полные тексты лицензий — на сайтах проектов.
        </p>
      </Card>
    </div>
  );
}

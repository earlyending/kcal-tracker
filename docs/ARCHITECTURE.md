# ARCHITECTURE

## Стек (предложение; в фазе 0 подтверди или обоснуй замену)
| Задача | Выбор | Почему |
|---|---|---|
| Сборка | Vite | Быстро, простой деплой статики |
| UI | React + TypeScript (strict) | Самый распространённый стек, типы ловят ошибки в расчётах |
| Стили | Tailwind CSS | Быстрая мобильная вёрстка без отдельных CSS-файлов |
| Роутинг | React Router (пакет `react-router`), `HashRouter` | GitHub Pages не умеет SPA-fallback, hash-роутинг не даёт 404 |
| Хранилище | IndexedDB через Dexie (+ `dexie-react-hooks`) | Надёжно, есть миграции схемы и индексы для поиска |
| PWA | `vite-plugin-pwa` (Workbox) | Манифест, service worker, офлайн-кеш |
| Штрихкоды | `barcode-detector` (полифил на `zxing-wasm`) | В Safari на iOS нет нативного `BarcodeDetector`, WASM-полифил работает везде |
| Графики | Recharts (или лёгкая альтернатива) | Простые линейные и столбчатые графики |
| Валидация | Zod | Проверка ответов API и файла импорта |
| Тесты | Vitest + Testing Library | Unit-тесты расчётов и ключевых компонентов |
| Качество | ESLint + Prettier, `tsc --noEmit` | Единый стиль, проверка типов |
| Деплой | GitHub Actions → GitHub Pages | Бесплатно, push в `main` = обновление сайта |

Версии библиотек бери актуальные стабильные на момент установки. Проверено 2026-12-16 (npm):
- Vite 8.4, React 19.3, Tailwind CSS 4.3 (подключается через `@tailwindcss/vite`, без `tailwind.config.js`), Dexie 4.4 + dexie-react-hooks 4.4, Zod 4.6, Vitest 5.1, ESLint 10 (flat config) + Prettier 3.10, Recharts 3.11.
- React Router 8.5: пакет теперь называется `react-router` (не `react-router-dom`), `HashRouter` в нём есть.
- **TypeScript 6.0.x, а не 7**: `typescript-eslint` 8.76 поддерживает TypeScript только `<6.1`. Переходим на 7, когда линтер его поддержит.
- `vite-plugin-pwa` 2.0 (поддерживает Vite 8) + `@vite-pwa/assets-generator` 2.0 для иконок.
- `barcode-detector` 3.2.6 на `zxing-wasm` 3.1.9, оба обновлялись в декабре 2026. В Safari на iOS (вплоть до 27.x) нативный `BarcodeDetector` по-прежнему выключен по умолчанию, поэтому полифил нужен. По умолчанию zxing-wasm грузит `.wasm` с CDN jsDelivr: переопределяем путь, чтобы файл шёл с нашего сайта.

## Структура (ориентир)
```
src/
  app/            # роутинг, layout, нижняя навигация
  features/
    diary/        # дневник, сводка дня
    search/       # поиск, результаты, карточка продукта
    scanner/      # камера, распознавание штрихкодов
    foods/        # свои продукты, рецепты
    profile/      # онбординг, нормы, настройки
    stats/        # вес, статистика, микронутриенты
    backup/       # экспорт/импорт
  lib/
    nutrition/    # чистые функции расчётов + тесты (NUTRITION_MATH.md)
    foods/        # нормализация, клиенты OFF/USDA, поиск
    db/           # схема Dexie, миграции, репозитории
  ui/             # общие компоненты
scripts/build-foods/   # сборка локальной базы из USDA
public/data/           # собранная локальная база
docs/
```

## Модель данных (IndexedDB, Dexie)
```ts
type Nutrients = {            // всё на 100 г; undefined = нет данных
  kcal?: number; protein?: number; fat?: number; carbs?: number;
  fiber?: number; sugar?: number; satFat?: number; salt?: number; alcohol?: number;
  micro?: Record<string, number>; // ключи вида 'vitC_mg', 'iron_mg'
};

type Serving = { label: string; grams: number }; // «1 шт», 60

type Food = {
  id: string;                  // uuid
  source: 'local' | 'off' | 'usda' | 'custom' | 'recipe';
  sourceId?: string;           // fdcId или штрихкод OFF
  barcode?: string;
  name: string;                // по-русски, если есть
  brand?: string;
  aliases?: string[];          // синонимы для поиска
  per100g: Nutrients;
  servings: Serving[];
  densityGPerMl?: number;      // для жидкостей
  qualityFlag?: 'ok' | 'suspicious';
  favorite?: boolean;
  lastUsedAt?: number;
  updatedAt: number;
};

type Recipe = {
  id: string; name: string;
  ingredients: { foodId: string; grams: number }[];
  cookedWeightG?: number; servingsCount?: number;
  foodId: string;              // связанный Food с source='recipe' (пересчитывается при сохранении)
};

type LogEntry = {
  id: string;
  date: string;                // локальная дата 'YYYY-MM-DD' (не UTC!)
  meal: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  foodId?: string;             // может быть пустым для «только калории»
  snapshot: { name: string; brand?: string; per100g: Nutrients };
  grams: number;
  createdAt: number;
};

type WeightEntry = { date: string; kg: number };

type Profile = {
  sex: 'male' | 'female'; birthDate: string; heightCm: number;
  activity: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goal: 'lose' | 'maintain' | 'gain'; rateKgPerWeek: number;
  proteinGPerKg?: number; fatPercent?: number;
  overrides?: { kcal?: number; protein?: number; fat?: number; carbs?: number; fiber?: number };
};
// Settings: usdaApiKey?, lastBackupAt?, localDbVersion, units и т.п.
// Текущий вес в Profile не храним: это последняя запись WeightEntry (онбординг создаёт первую запись).
```
Индексы: `foods` по `barcode`, `name`, `*aliases`, `lastUsedAt`; `log` по `date`; `weights` по `date`.
Поиск по локальной базе: нормализация строки (нижний регистр, `ё→е`, без пунктуации) + совпадение по началу слов. При необходимости лёгкий fuzzy-поиск (например, MiniSearch), это решается в фазе 3.

## iOS PWA — важные особенности
- **Хранилище**: данные приложения на экране «Домой» хранятся отдельно от Safari. Если открыть сайт в Safari, там будет пустой дневник. Онбординг должен подсказывать: «Добавьте на экран Домой и пользуйтесь оттуда».
- Для веб-приложений с экрана «Домой» не действует правило Safari об удалении данных сайта после 7 дней без посещений, но гарантий нет: при нехватке места или удалении иконки данные пропадают. Отсюда обязательные `navigator.storage.persist()`, экспорт в файл и напоминание о бэкапе.
- **Камера**: только HTTPS; `getUserMedia({ video: { facingMode: 'environment' } })`; у `<video>` обязательны `playsinline` и `muted`. В standalone-режиме iOS может спрашивать разрешение на камеру при каждом запуске, это нормально. Обязательно останавливать треки камеры при уходе с экрана сканера.
- **Штрихкоды**: нативного `BarcodeDetector` в Safari нет, используем полифил `barcode-detector` на `zxing-wasm`. Файл `.wasm` раздаём со своего сайта (не с CDN) и кешируем service worker'ом. Сканируем кадры с ограничением частоты (например, 5–8 раз в секунду), чтобы не греть телефон.
- **Манифест**: `display: standalone`, `start_url` и `scope` с учётом `/<repo>/`, иконки 192/512 + `apple-touch-icon` 180×180, `theme_color`, meta `apple-mobile-web-app-capable`, `viewport-fit=cover` + `env(safe-area-inset-*)`.
- **Обновления**: service worker в режиме «предложить обновление» (баннер «Доступна новая версия — обновить»), чтобы не терять ввод посреди работы.
- **Даты**: всегда локальная дата устройства (Москва), не `toISOString()` (это UTC: запись в 01:00 уйдёт во «вчера»).

## Журнал решений
<!-- Формат: YYYY-MM-DD — решение — причина -->
- 2026-12-16 — PWA на GitHub Pages, без сервера, данные только на устройстве — бесплатно, просто, приватно.
- 2026-12-16 — Источники: Open Food Facts + локальная база из USDA, опционально USDA API с ключом пользователя — только бесплатные источники.
- 2026-12-16 — Стек подтверждён: Vite 8, React 19, TypeScript 6.0, Tailwind 4, React Router 8, Dexie 4, vite-plugin-pwa 2, barcode-detector 3 — все живые и совместимые; TypeScript 7 пока не поддерживается typescript-eslint.
- 2026-12-16 — OFF: продукт через API v3, поиск по названию через Search-a-licious только по кнопке, идентификация параметрами `app_name`/`app_version` — v2 устарел, полнотекстового поиска в v2/v3 нет, браузер не даёт задать User-Agent, лимиты 15 и 10 запросов в минуту.
- 2026-12-16 — Название «Tracker», тёмная тема, синий цвет, иконка — нарисованное яблоко (не эмодзи Apple: его картинка защищена авторским правом) — выбор владельца.
- 2026-12-16 — Текущий вес = последняя запись в журнале веса; углеводы не уходят ниже 0; проверка качества учитывает алкоголь 7 ккал/г — согласовано с владельцем.
- 2026-12-16 — Node 26 (LTS) закреплён в `.nvmrc`, его же использует CI — одна версия локально и на GitHub.
- 2026-12-16 — Баннер «Доступна новая версия» сделан уже в фазе 1 (SW в режиме prompt + проверка обновлений раз в час) — без него приложение с экрана «Домой» могло неделями показывать старую версию.
- 2026-12-16 — CI перед деплоем прогоняет typecheck, lint, test, build — сломанная версия не попадает на телефон.
- 2026-12-16 — Иконка: свой SVG (`public/icon.svg`) → PNG через `@vite-pwa/assets-generator`, фон синий на весь квадрат, яблоко в безопасной зоне — подходит и для maskable, и для iOS.
- 2026-12-16 — `app_name`/`app_version` только в запросах товара, не в поиске; таймаут 15 с на все запросы к OFF — Search-a-licious отвечает 422 на лишние параметры, сервер товаров OFF бывает недоступен минутами.
- 2026-12-16 — Схема Dexie v1: profile, settings, weights + заготовки foods/recipes/log с индексами из модели данных — в фазе 3 не нужна миграция; блок version(1) больше не меняем, только новые версии.
- 2026-12-16 — Ручная норма калорий — основа для БЖУ (если сами БЖУ не заданы вручную); ручные белок/жиры не снижаются автоматически — пользователь видит понятный результат своей правки.
- 2026-12-16 — Тонкие настройки (белок г/кг, жиры %) сохраняются, только если отличаются от умолчания — тогда белок по умолчанию следует за целью (1,8 ↔ 1,6).
- 2026-12-16 — Вес: одна запись в день, повторная правка в тот же день заменяет её; правка профиля без смены веса не создаёт запись.
- 2026-12-16 — Расчёты §1–§4 NUTRITION_MATH в `src/lib/nutrition/energy.ts` и `macros.ts`, сборка и объяснения в `norms.ts`.
- 2026-12-16 — Добавлены функции по сравнению с конкурентами (FatSecret, MyFitnessPal, Yazio, Cronometer, MacroFactor): штрихкод со снимка, копирование дня, наборы, CSV, целевой вес и прогноз, календарь, недельный баланс, фактический расход, вода — всё работает на телефоне без сервера и бесплатно; владелец поручил добавлять полезное самостоятельно.
- 2026-12-16 — Локальная база только из USDA SR Legacy (2018, CC0): выпуск Foundation Foods 2026-10 выложен на сайте USDA без `food.csv`/`food_nutrient.csv`. В `curated.ru.json` только названия, синонимы и выбор порций; все числа берёт скрипт из CSV USDA.
- 2026-12-16 — База (`public/data/foods.ru.json`, ~230 КБ) кешируется service worker и импортируется в `foods` при новой `LOCAL_DB_VERSION`; избранное и «недавние» сохраняются, своих продуктов импорт не касается.
- 2026-12-16 — Поиск без библиотек: нормализация (регистр, ё→е, знаки) + совпадение по началу слов в названии и синонимах; для ~500 продуктов всё держится в памяти.
- 2026-12-16 — Быстрая запись хранится как обычная запись с `quick: true`, `grams = 100` и итогами в `snapshot.per100g`; новые поля `quick`/`amountLabel` не индексируются, миграция не нужна.
- 2026-12-16 — Удаление записи без подтверждения, с кнопкой «Отменить» 5 секунд — быстрее, а ошибку легко исправить.
- 2026-12-16 — Резервная копия: JSON со всеми таблицами (`app`, `format: 1`), проверка Zod (`looseObject`, чтобы не терять поля новых версий), восстановление **заменяет** данные в одной транзакции (всё или ничего) после экрана подтверждения. На iPhone файл отдаётся через меню «Поделиться» (`navigator.share`), иначе обычным скачиванием.
- 2026-12-16 — CSV дневника: разделитель «;», десятичная запятая и UTF-8 BOM — так его правильно открывают Numbers и Excel с русскими настройками; неизвестные значения — пустые ячейки, не 0.

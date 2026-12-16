# Локальная база продуктов

Собирает `public/data/foods.ru.json` из USDA FoodData Central (SR Legacy, апрель 2018, CC0 1.0).

- `curated.ru.json` — только русские названия, синонимы, какие порции USDA показывать (`[начало описания порции в USDA, русская подпись]`) и признак жидкости. **Никаких чисел КБЖУ**: все значения и веса порций скрипт берёт из файлов USDA.
- `build.ts` — сборка, `usda.ts` — чтение CSV USDA, `build.test.ts` — проверки.

## Как пересобрать (PowerShell)
```powershell
New-Item -ItemType Directory -Force scripts/build-foods/raw/sr
Invoke-WebRequest https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip -OutFile scripts/build-foods/raw/sr.zip
tar -xf scripts/build-foods/raw/sr.zip -C scripts/build-foods/raw/sr
npm run build:foods
```
`raw/` не коммитится (`.gitignore`). После изменения `curated.ru.json` увеличь `LOCAL_DB_VERSION` в `build.ts`, чтобы телефоны обновили базу.

Почему не Foundation Foods: выпуск 2026-10-29 на сайте USDA выложен без `food.csv`/`food_nutrient.csv`, а SR Legacy полный, стабильный и содержит порции.

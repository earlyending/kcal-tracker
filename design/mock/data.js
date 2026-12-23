// Invented demo data for all mock-ups. Nothing here is real. Every sum below is checked by tools/check-data.mjs.
window.DATA = {
  today: { title: 'Сегодня', sub: 'среда, 23 декабря', now: '16:40' },
  diary: {
    target: 2150, eaten: 1188, left: 962,
    macros: [
      { key: 'protein', name: 'Белки', eaten: 98.3, target: 140 },
      { key: 'fat', name: 'Жиры', eaten: 34.9, target: 70 },
      { key: 'carbs', name: 'Углеводы', eaten: 119.9, target: 240 },
    ],
    water: { ml: 1500, goal: 2250, glass: 250 },
    activity: { kcal: 320 }, // Apple Watch, active calories; the target already includes them
    meals: [
      { key: 'breakfast', name: 'Завтрак', time: '08:20', kcal: 414, items: [
        { name: 'Овсянка на молоке', amount: '250 г', kcal: 255, p: 9, f: 8, c: 36.5 },
        { name: 'Банан', amount: '1 шт, 120 г', kcal: 107, p: 1.3, f: 0.4, c: 27.4 },
        { name: 'Кофе с молоком', amount: '200 мл', kcal: 52, p: 2.8, f: 2.6, c: 4.4 },
      ] },
      { key: 'lunch', name: 'Обед', time: '13:10', kcal: 592, items: [
        { name: 'Куриная грудка запечённая', amount: '160 г', kcal: 264, p: 49.6, f: 5.8, c: 0 },
        { name: 'Гречка варёная', amount: '200 г', kcal: 220, p: 8.4, f: 2.2, c: 42.6 },
        { name: 'Салат из огурцов и помидоров с маслом', amount: '150 г', kcal: 108, p: 1.4, f: 8.4, c: 6.3 },
      ] },
      { key: 'dinner', name: 'Ужин', time: null, kcal: 0, items: [] },
      { key: 'snack', name: 'Перекус', time: '16:05', kcal: 182, items: [
        { name: 'Творог 5 %', amount: '150 г', kcal: 182, p: 25.8, f: 7.5, c: 2.7 },
      ] },
    ],
  },
  spending: {
    period: 'Декабрь 2026', year: '2026', coveredTo: '22 дек', currency: '₽',
    spent: 86400, earned: 165000, net: 78600, savings: 48,
    change: { percent: -8, was: 93900, than: 'к 22 ноября' },
    budget: { limit: 110000, left: 23600, perDay: 2622, daysLeft: 9 },
    months: [
      { name: 'авг', spent: 94200, earned: 150000 },
      { name: 'сен', spent: 88700, earned: 150000 },
      { name: 'окт', spent: 112300, earned: 172000 },
      { name: 'ноя', spent: 97500, earned: 158000 },
      { name: 'дек', spent: 86400, earned: 165000, current: true },
    ],
    average: { spent: 98175, earned: 157500, months: 4 },
    categories: [
      { key: 'home', name: 'Жильё', sum: 32000, share: 37, count: 1 },
      { key: 'food', name: 'Продукты', sum: 18650, share: 22, count: 11 },
      { key: 'cafe', name: 'Кафе и рестораны', sum: 11240, share: 13, count: 9 },
      { key: 'transport', name: 'Транспорт', sum: 6480, share: 7, count: 12 },
      { key: 'health', name: 'Здоровье', sum: 5900, share: 7, count: 3 },
      { key: 'clothes', name: 'Одежда', sum: 4700, share: 5, count: 1 },
      { key: 'gifts', name: 'Подарки', sum: 4300, share: 5, count: 1 },
      { key: 'subs', name: 'Связь и подписки', sum: 3130, share: 4, count: 6 },
    ],
    largest: [
      { date: '1 дек', name: 'Аренда квартиры', category: 'Жильё', sum: 32000 },
      { date: '14 дек', name: 'Магазин «Нитка»', category: 'Одежда', sum: 4700 },
      { date: '19 дек', name: 'Книжный «Полка»', category: 'Подарки', sum: 4300 },
      { date: '20 дек', name: 'Ресторан «Сад»', category: 'Кафе и рестораны', sum: 3850 },
      { date: '12 дек', name: 'Супермаркет «Берёза»', category: 'Продукты', sum: 3420 },
    ],
    recent: [
      { date: '22 дек', name: 'Супермаркет «Берёза»', category: 'Продукты', sum: 2340 },
      { date: '22 дек', name: 'Кофейня «Угол»', category: 'Кафе и рестораны', sum: 390 },
      { date: '21 дек', name: 'Аптека «Ромашка»', category: 'Здоровье', sum: 1480 },
      { date: '21 дек', name: 'Такси', category: 'Транспорт', sum: 620 },
      { date: '20 дек', name: 'Ресторан «Сад»', category: 'Кафе и рестораны', sum: 3850 },
    ],
    opsCount: 46,
    // the money block of «Статистика → Итоги»: a week from Monday, food is «Продукты» plus «Кафе и рестораны»
    weeks: [
      { from: '21', to: '27 дек', spent: 4830, food: 2730, coveredTo: '22 дек' },
      { from: '14', to: '20 дек', spent: 21640, food: 10250, before: 14480 },
      { from: '7', to: '13 дек', spent: 14480, food: 8900, before: 45450 },
    ],
    file: { coveredTo: '22 дек', loaded: '23 дек', start: '1 августа' },
    income: [
      { name: 'Зарплата', date: '10 дек', sum: 120000, share: 73 },
      { name: 'Подработка', date: '18 дек', sum: 45000, share: 27 },
    ],
    recurring: { perMonth: 35130, perYear: 421560, items: [
      { name: 'Аренда квартиры', sum: 32000, next: '1 янв' },
      { name: 'Мобильная связь', sum: 690, next: '5 янв' },
      { name: 'Домашний интернет', sum: 850, next: '8 янв' },
      { name: 'Музыка', sum: 299, next: '11 янв' },
      { name: 'Кино', sum: 399, next: '14 янв' },
      { name: 'Облако', sum: 199, next: '16 янв' },
      { name: 'Языковой курс', sum: 693, next: '19 янв' },
    ] },
  },
  capital: {
    total: 1279100, change: { delta: 61400, percent: 5, since: '23 ноября' },
    balancesAt: '22 дек', pricesAt: '23 дек, 09:10',
    debt: 25000, // owed to the owner; the switch «Считать долг вам» is off, so it is NOT in the total
    groups: [
      { key: 'fiat', name: 'Деньги', sum: 688300, share: 54 },
      { key: 'stable', name: 'Стейблкоины', sum: 256000, share: 20 },
      { key: 'crypto', name: 'Крипта', sum: 334800, share: 26 },
    ],
    assets: [
      { key: 'rub', name: 'Рубли', amount: '568 300 ₽', sum: 568300, share: 45, group: 'fiat' },
      { key: 'usdt', name: 'USDT', amount: '3 200 USDT', sum: 256000, share: 20, group: 'stable' },
      { key: 'btc', name: 'Биткоин', amount: '0,0325 BTC', sum: 234000, share: 18, group: 'crypto' },
      { key: 'usd', name: 'Доллары', amount: '1 500 $', sum: 120000, share: 9, group: 'fiat' },
      { key: 'eth', name: 'Эфир', amount: '0,42 ETH', sum: 100800, share: 8, group: 'crypto' },
    ],
    history: [
      ['2026-08-01', 1018000], ['2026-08-15', 1046000], ['2026-09-01', 1071000], ['2026-09-15', 1058000],
      ['2026-10-01', 1102000], ['2026-10-15', 1148000], ['2026-11-01', 1131000], ['2026-11-15', 1196000],
      ['2026-11-23', 1217700], ['2026-12-01', 1209000], ['2026-12-10', 1262000], ['2026-12-23', 1279100],
    ],
    runway: {
      plan: 90000, usual: 98175, basis: [0, 3, 6, 12], // months to average over, 0 is the owner's own sum
      rows: [
        { name: 'Весь капитал', life: '1 год 2 мес', months: 14.2, until: 'до февраля 2028' },
        { name: 'Крипта упадёт на 30 %', life: '1 год 1 мес', months: 13.1, until: 'до января 2028' },
        { name: 'Крипта упадёт на 50 %', life: '1 год', months: 12.4, until: 'до декабря 2027' },
        { name: 'Без крипты', life: '10,4 месяца', months: 10.5, until: 'до октября 2027' },
      ],
    },
    accounts: [
      { name: 'Накопительный счёт', kind: 'сбережения', sum: 420000, holds: '420 000 ₽' },
      { name: 'Кошелёк в телефоне', kind: 'криптокошелёк', sum: 356800, holds: '3 200 USDT и 0,42 ETH' },
      { name: 'Холодный кошелёк', kind: 'криптокошелёк', sum: 234000, holds: '0,0325 BTC' },
      { name: 'Основная карта', kind: 'карта', sum: 148300, holds: '148 300 ₽' },
      { name: 'Наличные доллары', kind: 'наличные', sum: 120000, holds: '1 500 $' },
    ],
  },
  // 10 × 87,5 + 6,25 × 180 − 5 × 35 + 5 = 1 830, plus 320 from the watch = 2 150
  profile: {
    sex: 'Мужчина', age: 35, height: 180, weight: 87.5, goal: 'держать вес', activity: 'лёгкая', watch: true, version: '0.12.2',
    norms: [
      { key: 'kcal', name: 'Калории', value: 2150, unit: 'ккал', line: 'цель держать вес: столько же, сколько расход' },
      { key: 'protein', name: 'Белки', value: 140, unit: 'г', line: '1,6 г × 87,5 кг' },
      { key: 'fat', name: 'Жиры', value: 70, unit: 'г', line: '0,8 г × 87,5 кг, это больше, чем 25 % калорий (60 г)' },
      { key: 'carbs', name: 'Углеводы', value: 240, unit: 'г', line: 'всё, что осталось: (2 150 − 140 × 4 − 70 × 9) / 4' },
      { key: 'fiber', name: 'Клетчатка', value: 30, unit: 'г', line: 'ориентир: 14 г на каждые 1 000 ккал' },
    ],
    base: [
      { name: 'Базовый обмен (BMR)', value: 1830, line: 'Миффлин и Сан Жеор: 10 × 87,5 + 6,25 × 180 − 5 × 35 + 5' },
      { name: 'Расход за день (TDEE)', value: 2150, line: '1 830 + 320 активность с Apple Watch' },
    ],
  },
  // «Добавить»: what the owner usually eats, per 100 g; `g` is the usual amount
  usual: {
    breakfast: [
      { name: 'Овсянка на молоке', g: 250, star: true, kcal: 102, p: 3.6, f: 3.2, c: 14.6 },
      { name: 'Банан', g: 120, kcal: 89, p: 1.1, f: 0.3, c: 22.8 },
      { name: 'Кофе с молоком', g: 200, star: true, kcal: 26, p: 1.4, f: 1.3, c: 2.2 },
    ],
    lunch: [
      { name: 'Куриная грудка запечённая', g: 160, star: true, kcal: 165, p: 31, f: 3.6, c: 0 },
      { name: 'Гречка варёная', g: 200, kcal: 110, p: 4.2, f: 1.1, c: 21.3 },
      { name: 'Салат из огурцов и помидоров с маслом', g: 150, kcal: 72, p: 0.93, f: 5.6, c: 4.2 },
    ],
    dinner: [
      { name: 'Лосось запечённый', g: 170, star: true, kcal: 206, p: 21.8, f: 12.9, c: 0 },
      { name: 'Рис варёный', g: 180, kcal: 130, p: 2.7, f: 0.3, c: 28.2 },
      { name: 'Куриная грудка запечённая', g: 160, star: true, kcal: 165, p: 31, f: 3.6, c: 0 },
      { name: 'Кефир 1 %', g: 140, kcal: 40, p: 3, f: 1, c: 4 },
    ],
    snack: [
      { name: 'Творог 5 %', g: 150, star: true, kcal: 121.3, p: 17.2, f: 5, c: 1.8 },
      { name: 'Кефир 1 %', g: 200, kcal: 40, p: 3, f: 1, c: 4 },
      { name: 'Яблоко', g: 150, kcal: 52, p: 0.3, f: 0.2, c: 14 },
    ],
  },
  // «Как вчера»: Tuesday of «Статистика», the same sums
  yesterday: {
    breakfast: [{ name: 'Омлет', amount: '180 г', kcal: 290, p: 19, f: 21.5, c: 4 }, { name: 'Хлеб ржаной', amount: '60 г', kcal: 140, p: 4.5, f: 1.2, c: 27.8 }],
    lunch: [{ name: 'Суп куриный', amount: '350 г', kcal: 210, p: 17.5, f: 7, c: 19.3 }, { name: 'Гречка с говядиной', amount: '260 г', kcal: 390, p: 28, f: 13, c: 40 }],
    snack: [{ name: 'Йогурт', amount: '200 г', kcal: 122, p: 9, f: 5, c: 10.3 }, { name: 'Яблоко', amount: '150 г', kcal: 78, p: 0.5, f: 0.3, c: 18 }],
    dinner: [{ name: 'Паста с курицей', amount: '350 г', kcal: 600, p: 38, f: 18, c: 71.5 }, { name: 'Салат с фетой', amount: '200 г', kcal: 250, p: 7.5, f: 21, c: 7.8 }],
  },
  portion: { meal: [40, 20, 70], snack: [20, 10, 35], from: 20, to: 50 }, // what the formula gives for the profile below
  // «Разбор трат»: design/ideas/spending-review.md. Always the same days of the months before
  review: {
    months: 3, days: '1–22 декабря', until: '2026-12-22', full: false,
    much: [ // usual: the mean of the three months; top: the dearest of them
      { key: 'cafe', now: 11240, count: 9, usual: 3900, was: 4, top: 5900, why: 'чаще' },
      { key: 'transport', now: 6480, count: 12, usual: 3300, was: 11, top: 3900, why: 'дороже за раз' },
    ],
    could: 7900,
    small: [{ name: 'Кофейня «Угол»', kind: 'кофейня', key: 'cafe', count: 6, sum: 2340, was: 2 }],
    subs: ['Музыка', 'Кино', 'Облако', 'Языковой курс'], subsPerYear: 19080, homePerYear: 402480,
    raised: { name: 'Кино', was: 299, perYear: 1200 }, ask: 'Облако',
    exchange: { turned: 60000, lost: 780, percent: 1.3 },
    little: [{ name: 'Спорт', now: 0, usual: 4800 }], fresh: ['gifts'], normal: { food: 17900, health: 5200, clothes: 3900 },
  },
  budget: { limits: [{ key: 'food', limit: 27000 }, { key: 'cafe', limit: 9000 }, { key: 'transport', limit: 8000 }, { key: 'clothes', limit: 7000 }], day: 22, days: 31 },
  // «Статистика». meals of a day: breakfast, lunch, snack, dinner
  stats: {
    weeks: [
      { name: '21–27 дек', macros: [121, 58, 187], days: [['Пн', 21, [405, 655, 170, 760]], ['Вт', 22, [430, 600, 200, 850]], ['Ср', 23, [414, 592, 182, 0]]] },
      { name: '14–20 дек', macros: [134, 72, 231], days: [['Пн', 14, [410, 640, 150, 780]], ['Вт', 15, [380, 720, 210, 690]], ['Ср', 16, [420, 610, 0, 830]], ['Чт', 17, [395, 690, 260, 905]], ['Пт', 18, [350, 780, 320, 1060]], ['Сб', 19, [520, 560, 180, 870]], ['Вс', 20, [560, 640, 240, 620]]] },
    ],
    foods: [['Куриная грудка запечённая', 18], ['Рис варёный', 11], ['Овсянка на молоке', 11], ['Хлеб ржаной', 8], ['Творог 5 %', 7]],
    weight: {
      now: 87.5, trend: 87.5, pace: -0.2, plan: 'держать вес', goal: 86,
      list: [['23 дек', 87.5], ['20 дек', 87.4], ['16 дек', 87.8], ['13 дек', 87.6], ['9 дек', 87.9], ['5 дек', 87.7], ['1 дек', 88.1], ['27 ноя', 88], ['23 ноя', 88.2]],
    },
    burn: { formula: 2150, real: 2230, days: 24 },
    streak: 41,
    totals: [{ waterAvg: 2, waterDays: 2, trend: 87.5, trendChange: -0.2 }, { waterAvg: 2.1, waterDays: 5, trend: 87.6, trendChange: -0.2 }], // of the two weeks above
  },
  // the real targets of src/lib/nutrition/constants.ts, the amounts are invented; null is «нет данных», `some` is «не меньше»
  micros: {
    coverage: 82,
    goals: [
      { name: 'Клетчатка', unit: 'г', target: 30, amount: 18 },
      { name: 'Витамин A', unit: 'мкг', target: 800, amount: 410, some: true },
      { name: 'Витамин C', unit: 'мг', target: 80, amount: 46 },
      { name: 'Витамин D', unit: 'мкг', target: 5, amount: 0.9, some: true },
      { name: 'Витамин E', unit: 'мг', target: 12, amount: 6.8 },
      { name: 'Витамин K', unit: 'мкг', target: 75, amount: null },
      { name: 'Витамин B6', unit: 'мг', target: 1.4, amount: 1.7 },
      { name: 'Фолаты (B9)', unit: 'мкг', target: 200, amount: 132 },
      { name: 'Витамин B12', unit: 'мкг', target: 2.5, amount: 2.6 },
      { name: 'Калий', unit: 'мг', target: 2000, amount: 1960 },
      { name: 'Кальций', unit: 'мг', target: 800, amount: 540 },
      { name: 'Фосфор', unit: 'мг', target: 700, amount: 890 },
      { name: 'Магний', unit: 'мг', target: 375, amount: 262 },
      { name: 'Железо', unit: 'мг', target: 14, amount: 6.1 },
      { name: 'Цинк', unit: 'мг', target: 10, amount: 6.4 },
    ],
    limits: [
      { name: 'Сахар', unit: 'г', target: 90, amount: 47, some: true },
      { name: 'Насыщенные жиры', unit: 'г', target: 20, amount: 9.2 },
      { name: 'Соль', unit: 'г', target: 6, amount: 3.1 },
    ],
  },
};

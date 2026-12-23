// Checks and worked examples for design/ideas/metrics.md. Run: node design/ideas/check.mjs
// All names and sums are invented. No dependencies.
import assert from 'node:assert/strict';
import * as F from './formulas.mjs';

const n = (v, d = 0) =>
  (Object.is(v, -0) ? 0 : v)
    .toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d })
    .replace(/[\u00a0\u202f]/g, ' ');
const signed = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + n(Math.abs(v), d);
const pct = (v, d = 0) => `${n(v * 100, d)} %`;
const title = (t) => console.log(`\n=== ${t}`);
const line = (...a) => console.log('  ' + a.join(' '));
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);

/** Normal random numbers from a repeatable generator. */
function gauss(rnd) {
  return (m = 0, s = 1) =>
    m + s * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
}

// --------------------------------------------------------------------------------------------------
title('0. Полный день');
{
  const kcals = [2050, 1980, 420, 2210, 1890, 2130, 760, 2040, 1950, 2300];
  const from = F.fullDayFrom(kcals, 1780);
  line(`порог ${n(from)} ккал; отсеяны дни: ${kcals.filter((k) => k < from).join(', ')}`);
  assert.deepEqual(
    kcals.filter((k) => k < from),
    [420, 760],
  );
  // what days with only a breakfast do to the actual expenditure of NUTRITION_MATH §10
  const written = [...Array(24).fill(2000), ...Array(4).fill(400)];
  line(
    `28 дней по 2 000 ккал, в 4 записан только завтрак: среднее ${n(F.mean(written))} вместо 2 000, фактический расход ниже на ${n(2000 - F.mean(written))} ккал`,
  );
  near(F.mean(written.filter((k) => k >= F.fullDayFrom(written, 1780))), 2000);
  line(`записей нет вообще: порог ${n(F.fullDayFrom([], 1780))} (половина базового обмена)`);
}

// --------------------------------------------------------------------------------------------------
title('1. Чем кончится день');
{
  // the last 12 complete weekdays: dinner and snack in kcal, breakfast and lunch do not matter here
  const dinners = [640, 780, 820, 700, 910, 760, 690, 850, 740, 980, 720, 800];
  const snacks = [150, 0, 210, 180, 120, 260, 0, 190, 240, 160, 0, 200];
  const dates = [
    '12-03',
    '12-04',
    '12-07',
    '12-08',
    '12-09',
    '12-10',
    '12-11',
    '12-14',
    '12-15',
    '12-16',
    '12-17',
    '12-18',
  ];
  const history = dates.map((d, i) => ({
    date: `2026-${d}`,
    breakfast: 430,
    lunch: 720,
    dinner: dinners[i],
    snack: snacks[i],
  }));
  const eaten = { breakfast: 430, lunch: 890, snack: 0 };
  const norm = F.eveningNorm({
    bmr: 1780,
    trust: 1,
    delta: 550,
    activeNow: 310,
    activeBefore: [640, 590, 720, 655, 610, 700, 640],
  });
  const f = F.dayForecast({ date: '2026-12-22', hour: 15, eaten, history, norm });
  line(`норма сейчас ${n(F.round10(1780 + 310 - 550))}, к вечеру при обычном движении ${n(norm)}`);
  line(
    `съедено ${n(f.now)}; впереди: ${f.ahead}; к концу дня ${n(f.total)} (${n(f.from)}–${n(f.to)}), к норме ${signed(f.diff)} → ${f.status}; дней ${f.days}`,
  );
  line(`на ужин остаётся ${n(f.room)} ккал (перекус обычно ${n(F.median(snacks))})`);
  const meals = [
    { date: '2026-12-03', name: 'курица, рис, салат', foods: 'a,b,c', kcal: 640, protein: 46 },
    { date: '2026-12-08', name: 'творог, банан', foods: 'd,e', kcal: 390, protein: 34 },
    { date: '2026-12-11', name: 'омлет, хлеб, сыр', foods: 'f,g,h', kcal: 370, protein: 27 },
    { date: '2026-12-17', name: 'творог, банан', foods: 'd,e', kcal: 380, protein: 33 },
    { date: '2026-12-16', name: 'паста с фаршем', foods: 'i,j', kcal: 980, protein: 41 },
  ];
  const fit = F.mealsThatFit(meals, f.room, 144 - 78);
  line(
    `помещается: ${fit.map((m) => `${m.name} ${m.kcal} ккал, ${m.protein} г белка (${m.date.slice(5)})`).join('; ') || 'ничего'}`,
  );

  // known answer: every past day had exactly 900 kcal after lunch
  const flat = history.map((h) => ({ ...h, dinner: 700, snack: 200 }));
  near(
    F.dayForecast({ date: '2026-12-22', hour: 15, eaten, history: flat, norm: 2000 }).total,
    1320 + 900,
  );
  // today's snack is already eaten: it is not expected for the second time
  near(
    F.dayForecast({
      date: '2026-12-22',
      hour: 15,
      eaten: { ...eaten, snack: 200 },
      history: flat,
      norm: 2000,
    }).total,
    1320 + 200 + 700,
  );

  // how good is it: 60 invented days, each forecast after lunch from the days before it
  const g = gauss(F.random(7));
  const days = Array.from({ length: 74 }, (_, i) => {
    const date = F.addDays('2026-10-01', i);
    const extra = F.isWeekend(date) ? 250 : 0;
    const lunch = Math.max(250, g(720, 150));
    return {
      date,
      breakfast: Math.max(0, g(420, 90)),
      lunch,
      dinner: Math.max(200, g(780 + extra - 0.3 * (lunch - 720), 190)),
      snack: Math.max(0, g(150, 130)),
    };
  });
  const errors = [];
  const plain = [];
  let inside = 0;
  for (let i = 14; i < days.length; i++) {
    const d = days[i];
    const real = d.breakfast + d.lunch + d.dinner + d.snack;
    const r = F.dayForecast({
      date: d.date,
      hour: 15,
      eaten: { breakfast: d.breakfast, lunch: d.lunch },
      history: days.slice(Math.max(0, i - 56), i),
      norm: 2000,
    });
    errors.push(Math.abs(r.total - real));
    plain.push(
      Math.abs(
        F.mean(days.slice(0, i).map((x) => x.breakfast + x.lunch + x.dinner + x.snack)) - real,
      ),
    );
    if (real >= r.from && real <= r.to) inside++;
  }
  line(
    `проверка на ${errors.length} днях: средний промах ${n(F.mean(errors))} ккал («как в среднем» — ${n(F.mean(plain))}); в обещанный промежуток попало ${pct(inside / errors.length)}`,
  );

  line('плохие данные:');
  line(
    `  6 полных дней → ${JSON.stringify(F.dayForecast({ date: '2026-12-22', hour: 15, eaten, history: history.slice(0, 6), norm }))}`,
  );
  line(
    `  20:00, обеда нет → впереди только ${F.dayForecast({ date: '2026-12-22', hour: 20, eaten: { breakfast: 430 }, history, norm }).ahead}`,
  );
  line(`  норма уже съедена → предложений ${F.mealsThatFit(meals, -120, 60).length}`);
}

// --------------------------------------------------------------------------------------------------
title('2. Жир или вода');
{
  const day = (eaten, spent) => () => ({ eaten, spent });
  const show = (t, r) =>
    line(
      `${t}: весы ${signed(r.scale, 1)} кг; от еды ${signed(r.tissue, 2)} (±${n(r.error, 2)}); остальное ${signed(r.other, 1)} → ${r.kind}`,
    );
  show(
    'утро после плотного дня',
    F.fatOrWater(
      { date: '2026-12-19', kg: 80.4 },
      { date: '2026-12-20', kg: 81.5 },
      day(3040, 2420),
    ),
  );
  show(
    'неделя, −1,6 кг',
    F.fatOrWater(
      { date: '2026-12-13', kg: 81.2 },
      { date: '2026-12-20', kg: 79.6 },
      day(1880, 2420),
    ),
  );
  show(
    'неделя без разницы',
    F.fatOrWater(
      { date: '2026-12-13', kg: 80.6 },
      { date: '2026-12-20', kg: 80.5 },
      day(1880, 2420),
    ),
  );
  const hints = F.waterHints({ carbs: 345, grams: 2650 }, { carbs: 215, grams: 1900 });
  line(
    `подсказки: ${hints.map((h) => `${h.kind} +${n(h.extraG)} г → до ${n(h.upToKg, 1)} кг`).join('; ')}`,
  );

  // known answer: a body where the truth is known, the formula has expenditure wrong by 10 %
  const g = gauss(F.random(11));
  const wrong = { scale: [], split: [] };
  for (let run = 0; run < 300; run++) {
    for (const gap of [1, 7]) {
      let tissue = 0;
      const d = Array.from({ length: gap }, () => {
        const spent = g(2400, 150);
        const eaten = g(2000, 350);
        tissue += (eaten - spent) / F.KCAL_PER_KG;
        return { eaten, spent: spent * 1.1 };
      });
      const water = g(0, 0.5) - g(0, 0.5);
      const r = F.fatOrWater(
        { date: '2026-12-01', kg: 80 },
        { date: F.addDays('2026-12-01', gap), kg: 80 + tissue + water },
        (x) => d[F.daysBetween('2026-12-01', x)],
      );
      wrong.scale.push(Math.abs(r.scale - tissue));
      wrong.split.push(Math.abs(r.tissue - tissue));
      assert.ok(Math.abs(r.tissue - tissue) <= r.error);
    }
  }
  line(
    `проверка, 600 взвешиваний с известным ответом: весы сами ошибаются в среднем на ${n(F.mean(wrong.scale), 2)} кг, разбор — на ${n(F.mean(wrong.split), 2)} кг`,
  );

  line('плохие данные:');
  line(
    `  одно взвешивание → ${F.fatOrWater(undefined, { date: '2026-12-20', kg: 80 }, day(1, 1)).why}`,
  );
  line(
    `  12 дней между → ${F.fatOrWater({ date: '2026-12-08', kg: 80 }, { date: '2026-12-20', kg: 80 }, day(1, 1)).why}`,
  );
  line(
    `  пропущен день → ${F.fatOrWater({ date: '2026-12-18', kg: 80 }, { date: '2026-12-20', kg: 80 }, (d) => (d.endsWith('19') ? undefined : { eaten: 1, spent: 1 })).why}`,
  );
}

// --------------------------------------------------------------------------------------------------
title('3. Куда ушли лишние деньги');
{
  const many = (category, count, value, extra = {}) =>
    Array.from({ length: count }, () => ({ category, value, ...extra }));
  const nov = [
    ...many('Жильё', 1, 35000, { regular: true }),
    ...many('Продукты', 18, 1150),
    ...many('Кафе и рестораны', 8, 780),
    ...many('Такси', 12, 420),
    ...many('Доставка еды', 4, 1350),
  ];
  const dec = [
    ...many('Жильё', 1, 35000, { regular: true }),
    ...many('Продукты', 17, 1320),
    ...many('Кафе и рестораны', 14, 810),
    ...many('Такси', 7, 450),
    ...many('Доставка еды', 4, 1400),
    { category: 'Техника и электроника', name: 'Наушники', value: 12900 },
  ];
  const words = {
    big: 'разовая покупка',
    often: 'число раз',
    check: 'сумма за раз',
    both: 'и то и другое',
    whole: 'целиком',
  };
  const show = (r) => {
    line(
      `было ${n(r.from)}, стало ${n(r.to)}, разница ${signed(r.diff)}; крупная — от ${n(r.limit)}`,
    );
    for (const x of r.rows.filter((q) => Math.abs(q.effect) >= 1))
      line(
        `  ${signed(x.effect).padStart(8)}  ${x.name ?? x.category} — ${words[x.kind]}` +
          (x.often === undefined
            ? ''
            : ` (${x.n0} → ${x.n1} раз, ${n(x.c0)} → ${n(x.c1)} за раз: ${signed(x.often)} и ${signed(x.check)})`),
      );
  };
  const r = F.explainSpending(nov, dec);
  show(r);
  near(F.sum(r.rows.map((x) => x.effect)), r.diff);
  line(`без разовой покупки: ${signed(r.diff - 12900)}`);

  // the rent is not a one-off, even when it is not recognised as a regular payment yet
  const rent = (value) => ({ category: 'Жильё', name: 'Аренда', value });
  const twoRents = F.explainSpending(
    [rent(35000), ...many('Такси', 5, 400)],
    [rent(36000), ...many('Такси', 5, 400)],
  );
  line(
    `аренда 35 000 → 36 000: ${twoRents.rows
      .filter((x) => x.effect)
      .map((x) => `${x.category} ${signed(x.effect)} (${words[x.kind]})`)
      .join(', ')}`,
  );

  // the parts always add up, also with refunds: 2000 random pairs of months
  const rnd = F.random(3);
  const cats = ['a', 'b', 'c', 'd', 'e'];
  const month = () =>
    Array.from({ length: Math.floor(rnd() * 40) }, () => ({
      category: cats[Math.floor(rnd() * 5)],
      value: Math.round((rnd() < 0.1 ? -1 : 1) * 10 ** (1 + rnd() * 4)),
      regular: rnd() < 0.1,
    }));
  let worst = 0;
  for (let i = 0; i < 2000; i++) {
    const x = F.explainSpending(month(), month());
    worst = Math.max(worst, Math.abs(F.sum(x.rows.map((q) => q.effect)) - x.diff));
    for (const q of x.rows) if (q.often !== undefined) near(q.often + q.check, q.effect, 1e-6);
  }
  line(
    `проверка: 2000 случайных пар месяцев, части сходятся с разницей, худшая погрешность ${worst.toExponential(1)} ₽`,
  );

  line('плохие данные:');
  const huge = F.explainSpending(nov, [
    ...nov,
    { category: 'Прочие покупки', name: 'Огромная покупка', value: 900000 },
  ]);
  line(
    `  покупка на 900 000: первая строка «${huge.rows[0].name}» ${signed(huge.rows[0].effect)}, остальные строки ${n(F.sum(huge.rows.slice(1).map((x) => Math.abs(x.effect))))}`,
  );
  line(
    `  пустой прошлый месяц: ${F.explainSpending([], nov)
      .rows.map((x) => `${x.name ?? x.category} ${x.kind}`)
      .slice(0, 3)
      .join(', ')} … (экран сравнение не показывает)`,
  );
  line(
    `  одни возвраты: ${JSON.stringify(F.explainSpending([], [{ category: 'Одежда', value: -500 }]).rows)}`,
  );
  line(
    `  оба пустые: разница ${F.explainSpending([], []).diff}, строк ${F.explainSpending([], []).rows.length}`,
  );
}

// --------------------------------------------------------------------------------------------------
title('4. Какие дни обходятся дороже');
const NAMES = [
  'кафе или доставка',
  'выходной',
  'активнее обычного',
  'после перебора',
  'мало белка до ужина',
];
/** An invented diary where only the days with cafés really differ (by `effect` kcal). */
function diary(seed, length, effect, rate = 0.25) {
  const rnd = F.random(seed);
  const g = gauss(rnd);
  const start = '2026-10-05';
  let before = 0;
  return Array.from({ length }, (_, i) => {
    const date = F.addDays(start, i);
    const cafe = rnd() < rate;
    const over = g(-60, 320) + (cafe ? effect : 0);
    const cost = cafe ? Math.max(300, g(1240, 380)) : 0;
    const row = {
      date,
      over,
      cost,
      spent: Math.max(0, g(1500, 600)) + cost,
      flags: {
        [NAMES[0]]: cafe,
        [NAMES[1]]: F.isWeekend(date),
        [NAMES[2]]: rnd() < 0.5,
        [NAMES[3]]: i === 0 ? undefined : before > 105,
        [NAMES[4]]: rnd() < 0.4,
      },
    };
    before = over;
    return row;
  });
}
{
  const days = diary(29, 56, 430);
  for (const t of F.costlyDays(days, NAMES))
    line(
      `${t.show ? 'показать ' : 'молчать  '} ${t.name}: ${signed(t.diff)} ккал к остальным дням, дней ${t.n1} из ${t.n1 + t.n0}, случайность ${pct(t.pAll, 1)}, ≈ ${signed(t.kgPerMonth, 1)} кг в месяц`,
    );
  const cafe = days.filter((d) => d.flags[NAMES[0]]);
  line(
    `за такой день в кафе и на доставку уходит ${n(F.mean(cafe.map((d) => d.cost)))} ₽, за 8 недель ${n(F.sum(cafe.map((d) => d.cost)))} ₽`,
  );

  const RUNS = 1000;
  const run = (length, effect) => {
    let found = 0;
    let extra = 0;
    for (let s = 0; s < RUNS; s++) {
      const shown = F.costlyDays(diary(1000 + s, length, effect), NAMES, { rounds: 500 }).filter(
        (t) => t.show,
      );
      if (shown.some((t) => t.name === NAMES[0])) found++;
      if (shown.some((t) => t.name !== NAMES[0])) extra++;
    }
    return { found: found / RUNS, extra: extra / RUNS };
  };
  for (const length of [28, 56, 90]) {
    const none = run(length, 0);
    const some = run(length, 300);
    const strong = run(length, 430);
    line(
      `проверка, ${length} дней: разница 430 ккал найдена в ${pct(strong.found)}, 300 ккал — в ${pct(some.found)}; ложная находка — в ${pct(Math.max(none.found + none.extra, strong.extra))}`,
    );
  }
  const twins = diary(29, 56, 430).map((d, i) => ({
    ...d,
    flags: { ...d.flags, гости: d.flags[NAMES[0]] && i !== 3 },
  }));
  line(
    `почти те же дни под другим именем: ${F.costlyDays(twins, [...NAMES, 'гости'])
      .filter((t) => t.show || t.sameAs)
      .map((t) => (t.show ? `показать «${t.name}»` : `«${t.name}» — то же, что «${t.sameAs}»`))
      .join('; ')}`,
  );
  line('плохие данные:');
  line(
    `  20 дней, дней с кафе мало → проверяются только: ${
      F.costlyDays(diary(5, 20, 430), NAMES)
        .map((t) => t.name)
        .join(', ') || 'ничего'
    }`,
  );
  line(
    `  все дни одинаковые → показано ${
      F.costlyDays(
        diary(2, 56, 0).map((d) => ({ ...d, over: 0 })),
        NAMES,
      ).filter((t) => t.show).length
    }`,
  );
}

// --------------------------------------------------------------------------------------------------
title('5. Капитал: рынок или вы');
{
  const start = [
    { account: 'card', asset: 'RUB', amount: 180000 },
    { account: 'wallet', asset: 'USDT', amount: 4000 },
    { account: 'wallet', asset: 'BTC', amount: 0.06 },
  ];
  const end = [
    { account: 'card', asset: 'RUB', amount: 256000 },
    { account: 'wallet', asset: 'USDT', amount: 3500 },
    { account: 'wallet', asset: 'BTC', amount: 0.06 },
  ];
  const p0 = { RUB: 1, USDT: 82, BTC: 45900 * 82 };
  const p1 = { RUB: 1, USDT: 80, BTC: 38000 * 80 };
  const r = F.marketOrYou({ start, end, p0, p1, ops: { earned: 210000, spent: 174000 } });
  const value = (hs, p) => F.sum(hs.map((h) => h.amount * p[h.asset]));
  line(`капитал ${n(value(start, p0))} → ${n(value(end, p1))}: ${signed(r.change)} ₽`);
  line(
    `рынок и курсы ${signed(r.market)} (${r.byAsset.map((x) => `${x.asset} ${signed(x.market)}`).join(', ')}); вы ${signed(r.you)}`,
  );
  line(
    `по операциям: пришло 210 000 − ушло 174 000 = ${signed(r.saved)}; не объяснено ${signed(r.unexplained)}`,
  );
  near(r.change, value(end, p1) - value(start, p0));

  // known answer: daily prices and daily purchases, the true split is counted day by day
  const g = gauss(F.random(21));
  const errs = [];
  for (let k = 0; k < 500; k++) {
    let [q, p, market] = [0.06, 3_700_000, 0];
    const [q0, first] = [q, p];
    for (let d = 0; d < 30; d++) {
      const next = p * Math.exp(g(0, 0.025));
      market += q * (next - p);
      p = next;
      q += d % 7 === 3 ? 0.002 : 0;
    }
    const x = F.marketOrYou({
      start: [{ account: 'w', asset: 'BTC', amount: q0 }],
      end: [{ account: 'w', asset: 'BTC', amount: q }],
      p0: { BTC: first },
      p1: { BTC: p },
    });
    errs.push([Math.abs(x.market - market), Math.abs(market)]);
  }
  line(
    `проверка: 500 месяцев с покупкой монеты раз в неделю, средний промах доли рынка ${n(F.mean(errs.map((e) => e[0])))} ₽ при среднем движении ${n(F.mean(errs.map((e) => e[1])))} ₽`,
  );

  line('плохие данные:');
  const extra = F.marketOrYou({
    start,
    end: [
      ...end,
      { account: 'new', asset: 'USDT', amount: 9000 },
      { account: 'wallet', asset: 'XYZ', amount: 5 },
    ],
    p0,
    p1,
  });
  line(
    `  новый счёт и монета без цены: не считаются (${extra.skipped.join(', ')}), итог тот же ${signed(extra.change)}`,
  );
  const stale = F.marketOrYou({ start, end: start, p0, p1 });
  line(`  новых остатков нет: вы ${n(stale.you)}, рынок ${signed(stale.market)}`);
  const lost = F.marketOrYou({ start, end, p0, p1, ops: { earned: 0, spent: 174000 } });
  line(
    `  не загружена выписка с доходом: не объяснено ${signed(lost.unexplained)} → просим выписку`,
  );
}

// --------------------------------------------------------------------------------------------------
title('6. Сколько верить часам');
{
  const g = gauss(F.random(5));
  const make = (days, trust, noise) => {
    const spent = 1780 + 640 * trust;
    return {
      bmr: 1780,
      active: 640,
      eaten: 1900,
      weights: Array.from({ length: days }, (_, d) => ({
        day: d,
        kg: 81 + (d * (1900 - spent)) / F.KCAL_PER_KG + g(0, noise),
      })),
    };
  };
  const exact = F.watchTrust(make(28, 0.8, 0));
  line(`без шума: расход ${n(exact.spent)}, доверие ${n(exact.raw)} % → поставить ${exact.set} %`);
  near(exact.raw, 80, 1e-6);
  const noisy = F.watchTrust(make(42, 0.8, 0.45));
  line(
    `42 дня, весы скачут на ±0,45 кг: ${n(noisy.raw)} % (от ${n(noisy.from)} до ${n(noisy.to)}) → ${noisy.sure ? `поставить ${noisy.set} %` : 'ещё неточно'}`,
  );
  for (const days of [21, 28, 42]) {
    const all = Array.from({ length: 1000 }, () => F.watchTrust(make(days, 0.8, 0.45)));
    line(
      `  ${days} дн.: истина внутри промежутка в ${pct(all.filter((x) => x.from <= 80 && x.to >= 80).length / 1000)}, ширина ${n(F.mean(all.map((x) => x.to - x.from)))} п. п., показали бы в ${pct(all.filter((x) => x.sure).length / 1000)}`,
    );
  }
  line(`  5 взвешиваний → ${JSON.stringify(F.watchTrust({ ...make(5, 0.8, 0.4) }))}`);
}

title('7. Покупка в днях запаса');
{
  const plan = 120000;
  line(
    `план ${n(plan)} ₽ в месяц: 24 000 ₽ = ${n(F.inDays(24000, plan), 1)} дня; месяц на 148 000 ₽ = ${n(F.inDays(148000, plan), 1)} дня вместо 30; план 0 → ${F.inDays(24000, 0)}`,
  );
}

title('8. Можно в день с учётом платежей впереди');
{
  const r = F.freePerDay({ limit: 120000, spent: 62000, daysLeft: 17, ahead: [35000, 700, 490] });
  line(`сейчас на экране ${n(r.shownNow)} ₽, свободно на самом деле ${n(r.perDay)} ₽ в день`);
  const s = F.freePerDay({ limit: 120000, spent: 98000, daysLeft: 9, ahead: [35000] });
  line(
    `не хватает на обязательные: ${n(s.short)} ₽ (сейчас на экране ${n(s.shownNow)} ₽ в день); последний день месяца → ${F.freePerDay({ limit: 1, spent: 0, daysLeft: 0, ahead: [] }).perDay}`,
  );
}

title('9. Чего не хватает неделями');
{
  const g = gauss(F.random(8));
  const make = (m, s, share, days = 24) =>
    Array.from({ length: days }, () => ({
      known: Math.max(0, g(m * share, s)),
      kcal: 2000,
      kcalKnown: 2000 * share,
    }));
  for (const [name, m, s, norm, share] of [
    ['магний, мг', 235, 60, 375, 0.86],
    ['кальций, мг', 610, 260, 800, 0.86],
    ['железо, мг', 13, 4, 14, 0.86],
    ['цинк, мг', 6, 2, 10, 0.5],
  ]) {
    const r = F.shortage(make(m, s, share), norm);
    line(
      r.ok
        ? `${name}: ${pct(r.share)} нормы, не больше ${pct(r.upper)}, данные для ${pct(r.coverage)} калорий → ${r.low ? 'мало' : 'не показываем'}`
        : `${name}: данные только для ${pct(r.coverage)} калорий → «не знаем»`,
    );
  }
  line(`9 дней → ${JSON.stringify(F.shortage(make(200, 50, 1, 9), 375))}`);
}

title('10. Что на этой неделе не как обычно');
{
  const show = (name, v, before, d = 0) => {
    const r = F.unusual(v, before);
    line(
      `${name}: ${n(v, d)} при обычных ${n(r.usual, d)} → ${r.show ? 'показать' : 'как всегда'}`,
    );
  };
  show('вода, л', 1.1, [1.9, 2.0, 1.8, 2.1, 1.9, 1.7, 2.0, 1.9], 1);
  show('такси, ₽', 4200, [1500, 1300, 1700, 1450, 900, 1600, 1550, 1200]);
  show('калории', 2130, [2040, 1980, 2100, 2070, 1950, 2010, 2090, 2060]);
  const g = gauss(F.random(4));
  for (const z of [2.5, 3.5, 5, 6]) {
    let weeks = 0;
    for (let i = 0; i < 4000; i++)
      if (
        Array.from({ length: 10 }, () =>
          F.unusual(
            g(100, 12),
            Array.from({ length: 8 }, () => g(100, 12)),
            { z },
          ),
        ).some((r) => r.show)
      )
        weeks++;
    line(
      `  порог ${z}: на обычных неделях ложный сигнал хотя бы по одному из 10 показателей в ${pct(weeks / 4000)}`,
    );
  }
}

title('11. Выровнять неделю');
{
  const a = F.evenOut({ over: [-60, 90, 610], norm: 2100, daysLeft: 4, floor: 1780 });
  line(
    `перебор недели ${n(a.debt)}: до воскресенья по ${n(a.norm)} вместо 2 100, не покроется ${n(a.restKcal)} ккал`,
  );
  const b = F.evenOut({ over: [900, 1400], norm: 2100, daysLeft: 2, floor: 1780 });
  line(
    `перебор ${n(b.debt)}, осталось 2 дня: по ${n(b.norm)}, остаток ${n(b.restKcal)} ккал ≈ ${n(b.restKcal / F.KCAL_PER_KG, 1)} кг не отыгрываем`,
  );
  line(
    `недобор: норма прежняя ${n(F.evenOut({ over: [-300, -100], norm: 2100, daysLeft: 5, floor: 1780 }).norm)}`,
  );
}

title('12. Сколько стоят обмены и комиссии');
{
  const r = F.exchangeCost([
    { date: '2026-11-08', kind: 'exchange', value: -82000 },
    { date: '2026-11-08', kind: 'exchange', value: 81200 },
    { date: '2026-11-18', kind: 'exchange', value: -123000 },
    { date: '2026-11-19', kind: 'exchange', value: 119200 },
    { date: '2026-12-04', kind: 'exchange', value: -160000 },
    { date: '2026-12-04', kind: 'exchange', value: 158700 },
    { date: '2026-12-10', kind: 'exchange', value: -50000 },
    { date: '2026-11-20', kind: 'fee', value: -640 },
    { date: '2026-12-09', kind: 'fee', value: -410 },
  ]);
  const top = [...r.pairs].sort((x, y) => y.loss / y.value - x.loss / x.value)[0];
  line(
    `обменяно ${n(r.turnover)} ₽, потеряно ${n(r.loss)} (${pct(r.share, 1)}), комиссии ${n(r.fees)}; хуже всех ${top.date}: ${pct(top.loss / top.value, 1)}; без пары ${r.alone}`,
  );
  line(`обменов нет: ${JSON.stringify(F.exchangeCost([]))}`);
}

console.log('\nВсе проверки сошлись.');

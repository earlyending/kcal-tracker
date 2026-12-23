// Direction B, «Блоки»: area is the data. One mosaic on top, plain lists below.
// Free space is white and lies on top; what is used is stacked under it; what is over the limit is striped.
{
  const NB = '\u00a0';
  const RATE = 80; // roubles for one dollar, the rate behind the demo capital (3 200 USDT = 256 000 ₽)
  const nf = new Intl.NumberFormat('ru-RU');
  const n1 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  const num = (v) => nf.format(Math.round(v)).replace('-', '−');
  const S = { cur: '₽', debt: false, water: [], base: null, own: false, basis: 0, plan: null, kinds: false, hist: null, ops: 'recent' };
  let D; // always the live window.DATA, read again on every paint
  const sync = () => {
    D = window.DATA;
    const ml = D.diary.water.ml, glass = D.diary.water.glass;
    if (S.base !== ml) { S.base = ml; S.water = [...Array(Math.floor(ml / glass)).fill(glass), ...(ml % glass ? [ml % glass] : [])]; }
    S.plan ??= D.capital.runway.plan;
  };
  const val = (v) => (S.cur === '$' ? v / RATE : v);
  const cash = (v) => num(val(v)) + NB + S.cur;
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  const ICON = {
    diary: '<path d="M2 6h4M2 10h4M2 14h4M2 18h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9.5 8h5M9.5 12H16M9.5 16H14"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    stats: '<path d="M5 21v-6M12 21V3M19 21V9"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
    less: '<path d="M12 5v14M19 12l-7 7-7-7"/>', grow: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  };
  const ic = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

  // One thing, one colour. Needs are cold, wishes are warm; money is violet, stablecoins mint, crypto hot.
  const MEAL = { breakfast: 'marigold', lunch: 'tomato', snack: 'mint', dinner: 'violet' };
  const CAT = { home: 'cobalt', food: 'mint', transport: 'sky', health: 'petrol', subs: 'violet', cafe: 'tomato', clothes: 'rose', gifts: 'marigold' };
  const SHORT = { cafe: 'Кафе', subs: 'Связь' };
  const ASSET = { rub: 'violet', usd: 'lilac', usdt: 'mint', btc: 'tomato', eth: 'marigold' };
  const GROUP = { fiat: 'violet', stable: 'mint', crypto: 'tomato' };
  const by = (list, key) => list.find((x) => x.key === key);

  // ---------- the mosaic: exact areas ----------
  const GAP = 4, PAD = 14;
  let em = () => 1; // measured text width for 1 px of font size

  // Name above number, or side by side in a low wide block, whichever lets the number be larger.
  const shape = (it, w, h, k, cap) => {
    const want = Math.min(cap, k * Math.sqrt(w * h)), low = h < 80, p = w < 66 ? 7 : w < 100 ? 10 : PAD;
    const stack = Math.min(want, (w - p * 2) / it.em, (h - (low ? 40 : 50)) / 0.72);
    const side = low ? Math.min(want, (w - PAD * 2 - it.nameW - 12) / it.em, (h - 16) / 0.72) : 0;
    return { px: Math.max(16, stack, side), side: side > stack && side >= 16, want };
  };
  // Ordered guillotine cuts. The best cut is the one where every number can be as large as its block deserves.
  const plan = (items, W, H, k, cap, force) => {
    const leaf = (it, w, h) => {
      const { px, want } = shape(it, w - GAP, h - GAP, k, cap);
      const lost = Math.max(0, 1 - px / want);
      const thin = Math.max(0, Math.max(w / h, h / w) - 2.4);
      const tight = Math.max(0, it.nameW + 14 - (w - GAP)) + Math.max(0, 46 - (h - GAP)) + Math.max(0, px * it.em + 18 - (w - GAP));
      return { cost: (0.25 + it.share) * (lost * lost + thin * thin * 0.05) + tight * 0.3, it };
    };
    const best = (a, b, w, h, only) => {
      if (b - a === 1) return leaf(items[a], w, h);
      const all = sum(items.slice(a, b).map((i) => i.w));
      let top = null, part = 0;
      for (let m = a + 1; m < b; m++) {
        part += items[m - 1].w;
        const f = part / all;
        for (const row of only ? [only === 'row'] : [true, false]) {
          const l = row ? best(a, m, w * f, h) : best(a, m, w, h * f);
          if (top && l.cost >= top.cost) continue;
          const r = row ? best(m, b, w * (1 - f), h) : best(m, b, w, h * (1 - f));
          if (!top || l.cost + r.cost < top.cost) top = { cost: l.cost + r.cost, row, l, r };
        }
      }
      return top;
    };
    return best(0, items.length, W, H, force);
  };
  const weight = (n) => (n.it ? n.it.w : weight(n.l) + weight(n.r));
  const place = (t, x, y, w, h) => {
    if (t.it) { Object.assign(t.it, { x, y, bw: w - GAP, bh: h - GAP }); return; }
    const f = weight(t.l) / (weight(t.l) + weight(t.r));
    if (t.row) { place(t.l, x, y, w * f, h); place(t.r, x + w * f, y, w * (1 - f), h); }
    else { place(t.l, x, y, w, h * f); place(t.r, x, y + h * f, w, h * (1 - f)); }
  };

  // The answer («осталось 962», «перебор +168») always stands at the top, in the same place.
  // While there is room it stands inside the white block; when the white gets thin it steps out above the mosaic.
  const layout = (box, animate) => {
    box.style.height = '';
    const W = box.clientWidth; let H0 = box.clientHeight;
    if (!W) return;
    const k = +box.dataset.k, free = box.querySelector('.free'), strip = box.querySelector('.strip'), hatch = box.querySelector('.hatch');
    const blocks = [...box.querySelectorAll('.blk')], used = sum(blocks.map((n) => +n.dataset.v));
    const left = free ? +box.dataset.left : 0, all = used + Math.max(0, left);
    // Many small blocks need more room: the smallest one must still hold its name and number.
    if (blocks.length) { const least = Math.min(...blocks.map((n) => +n.dataset.v)) / all; H0 = Math.max(H0, Math.min(2700 / (least * W), H0 + (+box.dataset.grow || 0))); box.style.height = `${H0}px`; }
    const inside = left > 0 && (left / all) * H0 >= +box.dataset.min;
    let y0 = 0, main = Infinity, H = H0;
    const freePx = (w, h) => {
      const cs = getComputedStyle(free), pads = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), number = em(free.querySelector('.num').textContent, 'num');
      const tall = free.classList.contains('tall'), roomy = free.classList.contains('roomy'), beside = tall ? 0 : sum([...free.querySelectorAll(roomy ? '.acts' : '.acts,.side-text')].map((n) => n.offsetWidth)) + 28;
      const high = h - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (h > 120 ? 32 : 23) - (tall ? 90 : 0);
      return Math.min((w - pads - beside) / number, high / 0.72, roomy ? 96 : +box.dataset.max);
    };
    if (free) {
      const share = left / all;
      free.className = `free ${inside ? 'in c-paper' : 'out'}`; free.style.cssText = '';
      free.classList.toggle('tall', inside && +box.dataset.max > 100 && share * H0 > 250);
      free.classList.toggle('roomy', inside && +box.dataset.max < 100 && share * H0 > 100);
      if (inside) main = freePx(W, share * H0 - GAP);
      else { main = freePx(W, 900); free.style.cssText = `--fs:${main.toFixed(1)}px;left:0;top:0;width:100%`; y0 = free.offsetHeight; H = H0 + (+box.dataset.more || 0); box.style.height = `${H}px`; }
      strip.hidden = inside || left <= 0; hatch.hidden = left >= 0;
    }
    const h = H - y0, HH = h + GAP, WW = W + GAP, cap = box.dataset.max > 100 ? main * 0.8 : Infinity, area = W * h;
    const items = blocks.map((el) => ({ el, share: +el.dataset.v / all, em: em(el.querySelector('.num').textContent, 'num'), nameW: em(el.querySelector('.nm').textContent, 'nm') * 15 }));
    const rest = left > 0 ? { el: inside ? free : strip, share: left / all, rest: true } : null;
    const every = rest ? [rest, ...items] : items;
    every.forEach((i) => { i.w = (Math.sqrt(i.share * area) + GAP) ** 2; });
    if (rest) rest.w = rest.share * area + GAP * WW;
    let tree = null;
    if (items.length) {
      const room = (HH * sum(items.map((i) => i.w))) / sum(every.map((i) => i.w));
      const find = (list) => plan(list, WW, room, k, cap, box.dataset.cut);
      // A block that comes and goes (the debt) may stand anywhere, the others keep their order.
      const guest = items.find((i) => i.el.dataset.key === 'debt'), hosts = items.filter((i) => i !== guest);
      const tries = guest ? hosts.map((_, i) => find([...hosts.slice(0, i + 1), guest, ...hosts.slice(i + 1)])) : [find(items)];
      tree = tries.sort((a, b) => a.cost - b.cost)[0];
    }
    if (rest) tree = tree ? { row: false, l: { it: rest }, r: tree } : { it: rest };
    // The gaps steal more from small blocks, so the cuts move until the visible areas are proportional again.
    for (let i = 0; i < 80; i++) {
      place(tree, 0, 0, WW, HH);
      const seen = sum(every.map((t) => t.bw * t.bh));
      every.forEach((t) => { t.w *= t.share / ((t.bw * t.bh) / seen); });
    }
    place(tree, 0, 0, WW, HH);
    box.classList.toggle('moving', !!animate);
    const spill = left < 0 ? (-left / all) * h : 0; // the part of the stack above the limit
    if (spill) hatch.style.cssText = `top:${y0}px;height:${spill.toFixed(1)}px`;
    const at = (a, b) => Math.abs(a - b) < 1;
    for (const t of every) {
      const { el, x, y, bw, bh } = t;
      const r = (cx, cy) => (cx && cy ? `min(var(--r-out), ${(Math.min(bw, bh) * 0.4).toFixed(1)}px)` : `min(var(--r-in), ${(Math.min(bw, bh) * 0.4).toFixed(1)}px)`);
      const L = at(x, 0), T = at(y, 0), R = at(x + bw, W), B = at(y + bh, h);
      const under = Math.max(0, spill - y), pushed = bh - under > 56 ? under : 0; // stripes cover this much of the block
      el.style.cssText = `left:${x.toFixed(2)}px;top:${(y0 + y).toFixed(2)}px;width:${bw.toFixed(2)}px;height:${bh.toFixed(2)}px;border-radius:${r(L, T)} ${r(R, T)} ${r(R, B)} ${r(L, B)};`;
      if (t.rest) { if (inside) el.style.setProperty('--fs', `${freePx(bw, bh).toFixed(1)}px`); continue; }
      const see = bh - pushed, s = shape(t, bw, see, k, cap);
      el.style.setProperty('--fs', `${s.px.toFixed(1)}px`); el.style.setProperty('--cut', `${pushed.toFixed(1)}px`);
      el.classList.toggle('side', s.side); el.classList.toggle('deep', under > 0 && !pushed); el.classList.toggle('low', see < 80); el.classList.toggle('flat', see < 46 && !s.side); el.classList.toggle('mini', bw < 100); el.classList.toggle('tiny', bw < 66);
      const sub = el.querySelector('.sub');
      if (sub) {
        const subW = em(sub.textContent, 'nm') * 15, wide = bw >= PAD * 2 + t.nameW + 14 + subW + (s.side ? s.px * t.em + 16 : 0);
        const below = !wide && see - s.px * 0.72 > 66 && bw - PAD * 2 >= subW;
        sub.hidden = !wide && !below; el.classList.toggle('under', below);
      }
    }
  };

  const blk = (key, colour, v, name, text, label, sub = '') => `<button class="blk c-${colour}" data-key="${key}" data-v="${v}" aria-label="${label}"><span class="line"><span class="nm">${name}</span>${sub && `<span class="sub">${sub}</span>`}</span><span class="num">${text}</span></button>`;
  const freeHTML = ({ over, unit = '', note = '', text, side = '', acts }) => `<div class="free"><p class="line"><span class="nm">${over ? '<i class="tape"></i>Перебор' : 'Осталось'}${unit && `<span class="wide">, ${unit}</span>`}</span>${note && `<span class="note2">${note}</span>`}</p><span class="num">${over ? '+' : ''}${text}</span>${side}<div class="acts">${acts}</div></div><div class="strip c-paper" hidden></div><div class="hatch" hidden></div>`;

  // ---------- shared parts ----------
  const NAV = [['diary', 'Дневник', 'diary'], ['', 'Добавить', 'plus'], ['', 'Статистика', 'stats'], ['spending', 'Деньги', 'wallet'], ['', 'Профиль', 'user']];
  const nav = (on) => `<nav class="bar" aria-label="Разделы">${NAV.map(([go, name, icon]) => `<button ${go ? `data-go="${go}"` : 'data-soon'} ${on === icon ? 'aria-current="page"' : ''}><i>${ic(icon, 24)}</i><span>${name}</span></button>`).join('')}</nav>`;
  const moneyTabs = (on) => `<div class="tabs" role="navigation" aria-label="Деньги">${on === 'spending' ? '<h1><button data-go="spending" aria-current="page">Траты</button></h1>' : '<button data-go="spending">Траты</button>'}<button data-soon>Бюджет</button>${on === 'capital' ? '<h1><button data-go="capital" aria-current="page">Капитал</button></h1>' : '<button data-go="capital">Капитал</button>'}</div>`;
  const curBtn = () => `<button class="cur" data-act="cur" aria-label="Валюта: ${S.cur === '₽' ? 'рубли' : 'доллары'}. Сменить"><b ${S.cur === '₽' ? 'class="on"' : ''}>₽</b><b ${S.cur === '$' ? 'class="on"' : ''}>$</b></button>`;
  const big = (v) => `<div class="big"><span>${num(val(v))}</span><small>${S.cur}</small></div>`;
  const pct = (v) => `${v}${NB}%`;
  const dated = (d, name, note, v) => `<li><button data-soon><span class="d">${d}</span><span class="n">${name}${note && `<small>${note}</small>`}</span><b class="v">${cash(v)}</b></button></li>`;

  // ---------- diary ----------
  const MEALS = ['breakfast', 'lunch', 'snack', 'dinner']; // as the day goes
  const meals = () => MEALS.map((k) => by(D.diary.meals, k));
  const next = () => { const main = ['breakfast', 'lunch', 'dinner'], last = main.findLastIndex((k) => by(D.diary.meals, k).kcal > 0); return by(D.diary.meals, main[last + 1] || 'snack'); };
  const macroRow = (m) => {
    const f = { protein: 'p', fat: 'f', carbs: 'c' }[m.key];
    const parts = meals().map((x) => [x, sum(x.items.map((i) => i[f]))]).filter(([, v]) => v > 0);
    const left = m.target - m.eaten;
    return `<div class="macro"><span>${m.name}</span><div class="slab" role="img" aria-label="${parts.map(([x, v]) => `${x.name} ${n1.format(v)} г`).concat(left >= 0 ? `осталось ${num(left)} г` : `перебор ${num(-left)} г`).join(', ')}">${parts.map(([x, v]) => `<i class="c-${MEAL[x.key]}" style="flex-grow:${v}"></i>`).join('')}${left > 0 ? `<i class="c-paper" style="flex-grow:${left}"></i>` : left < 0 ? `<u class="hatch" style="width:${(-left / m.eaten) * 100}%"></u>` : ''}</div><span class="r"><b>${num(m.eaten)}</b> из ${m.target}${NB}г</span></div>`;
  };
  const waterHTML = () => {
    const ml = sum(S.water), { goal, glass } = D.diary.water; const cells = goal / glass;
    return `<div class="head t-sky"><h2>Вода</h2><span class="hnum">${num(ml)}</span><span class="unit">из ${num(goal)} мл</span></div>
      <div class="cells" role="img" aria-label="Выпито ${num(ml)} из ${num(goal)} мл">${Array.from({ length: cells }, (_, i) => `<i style="--p:${Math.max(0, Math.min(1, ml / glass - i)) * 100}%"></i>`).join('')}</div>
      <div class="acts"><button class="pill c-sky" data-act="water">${ic('plus', 20)}250 мл</button><button class="pill edge" data-act="own" aria-expanded="${S.own}">Свой объём</button><button class="round" data-act="undo" aria-label="Отменить последнюю воду" ${S.water.length ? '' : 'disabled'}>${ic('undo')}</button></div>
      ${S.own ? `<form class="own" data-act="own-add"><label>Сколько выпито<span class="field"><input inputmode="numeric" name="ml" aria-label="Сколько выпито, мл" value="330" autocomplete="off"><em>мл</em></span></label><button class="pill c-sky">Добавить</button></form>` : ''}`;
  };
  const entry = (i) => `<li><button data-soon><span class="n">${i.name}</span><b class="v">${num(i.kcal)}</b><span class="meta"><span>${i.amount}</span><span>Б ${n1.format(i.p)}</span><span>Ж ${n1.format(i.f)}</span><span>У ${n1.format(i.c)}</span></span></button></li>`;
  const mealHTML = (m) => {
    const c = MEAL[m.key], low = m.name.toLowerCase(), first = !m.items.length && m === next();
    const need = D.diary.eaten > 0 ? D.diary.macros.map((x) => [x.name[0], x.target - x.eaten]).filter(([, v]) => v >= 1) : [];
    return `<section class="sec meal" data-part="${m.key}"><div class="head t-${c}"><h2>${m.name}</h2>${m.items.length ? `<span class="hnum">${num(m.kcal)}</span>` : ''}<span class="unit">${m.items.length ? `в ${m.time}` : 'пока пусто'}</span><button class="round more" data-act="menu" aria-expanded="false" aria-label="${m.name}: другие действия">${ic('more')}</button>${first ? '' : `<button class="round add c-${c}" data-soon aria-label="Добавить: ${low}">${ic('plus')}</button>`}</div>
      <div class="menu" hidden><button data-soon>Как вчера</button><button data-soon>Скопировать</button><button data-soon>Сохранить как набор</button><button data-soon>Очистить</button></div>
      ${m.items.length ? `<ul class="rows">${m.items.map(entry).join('')}</ul>` : ''}${first ? `${need.length ? `<p class="say">До цели: ${need.map(([a, v]) => `${a} ${num(v)}${NB}г`).join(', ')}</p>` : ''}<div class="acts"><button class="pill c-${c}" data-soon>${ic('plus', 20)}Записать ${low}</button><button class="pill edge" data-soon>Как вчера</button></div>` : ''}</section>`;
  };
  const diary = () => {
    sync(); const d = D.diary, n = next();
    return `<header class="top"><div><h1>${D.today.title}</h1><p>${D.today.sub}</p></div><button class="round" data-soon aria-label="Предыдущий день">${ic('left', 24)}</button><button class="round" data-soon aria-label="Следующий день">${ic('right', 24)}</button><button class="round" data-soon aria-label="Действия с днём">${ic('more', 24)}</button></header>
      <div class="mosaic m-diary" data-k="0.62" data-left="${d.left}" data-grow="40" data-min="130" data-max="190" data-more="24">${freeHTML({ over: d.left < 0, unit: 'ккал', note: `съедено ${num(d.eaten)} из ${num(d.target)}`, text: num(Math.abs(d.left)), acts: `<button class="pill c-${MEAL[n.key]}" data-soon aria-label="Записать ${n.name.toLowerCase()}">${ic('plus', 22)}${n.name}</button>${d.eaten ? '' : '<button class="pill edge" data-soon>Как вчера</button>'}` })}
        ${meals().filter((m) => m.kcal).reverse().map((m) => blk(m.key, MEAL[m.key], m.kcal, m.name, num(m.kcal), `${m.name}, ${num(m.kcal)} ккал. Показать записи`, m.time)).join('')}</div>
      <section class="macros">${d.macros.map(macroRow).join('')}</section>
      <button class="go" data-soon><span>Витамины и минералы</span>${ic('right')}</button>
      <section class="sec" data-part="water">${waterHTML()}</section>
      <button class="go" data-soon><span><b class="t-rose">Активность ${num(d.activity.kcal)} ккал</b><small>${d.activity.kcal ? 'с Apple Watch, уже учтена в цели' : 'с Apple Watch, сегодня данных ещё нет'}</small></span>${ic('right')}</button>
      ${meals().map(mealHTML).join('')}${nav('diary')}`;
  };

  // ---------- spending ----------
  const ops = (n) => `${n}${NB}${plural(n, 'операция', 'операции', 'операций')}`;
  const opsOf = (c) => { const seen = new Set(); return [...D.spending.recent, ...D.spending.largest].filter((o) => o.category === c.name && !seen.has(o.date + o.name) && seen.add(o.date + o.name)); };
  const barRow = (key, colour, part, tag, attrs, name, note, v, more = '') => `<div class="stair" data-part="${key}"><${tag} ${attrs}><i class="c-${colour}" style="width:${(part * 70).toFixed(1)}px"></i><span class="n">${name}<small>${note}</small></span><b class="v">${cash(v)}</b></${tag}>${more}</div>`;
  const catRow = (c, _, all) => { const list = opsOf(c), left = c.count - list.length;
    return barRow(c.key, CAT[c.key], c.sum / all[0].sum, 'button', 'data-act="cat" aria-expanded="false"', c.name, `${pct(c.share)}, <u>${ops(c.count)}</u>`, c.sum,
      `<ul class="rows dated" hidden>${list.map((o) => dated(o.date, o.name, '', o.sum)).join('')}${left > 0 ? `<li><button class="link" data-soon>${list.length ? 'Ещё' : 'Показать'} ${ops(left)}</button></li>` : ''}</ul>`); };
  const op = (o) => { const c = D.spending.categories.find((x) => x.name === o.category); return dated(o.date, o.name, `<i class="dot c-${CAT[c.key]}"></i>${o.category}`, o.sum); };
  const opsHTML = () => `<div class="head mid"><h2>Операции</h2><span class="flip" role="group" aria-label="Порядок операций">${[['recent', 'Последние'], ['largest', 'Крупные']].map(([k, t]) => `<button data-act="ops" data-k="${k}" aria-pressed="${S.ops === k}">${t}</button>`).join('')}</span></div><ul class="rows dated">${D.spending[S.ops].map(op).join('')}</ul>`;
  const spending = () => {
    sync(); const s = D.spending, b = s.budget, over = b.left < 0; const order = ['home', 'transport', 'food', 'subs', 'health', 'cafe', 'gifts', 'clothes'].map((k) => by(s.categories, k)); const top = Math.max(...s.months.map((m) => Math.max(m.earned, m.spent)));
    const days = `${b.daysLeft}${NB}${plural(b.daysLeft, 'день', 'дня', 'дней')}`, pay = s.recurring.items[0];
    return `${moneyTabs('spending')}
      <div class="when"><button class="round" data-soon aria-label="Предыдущий месяц">${ic('left', 24)}</button><button class="period" data-act="kinds" aria-expanded="${S.kinds}">${s.period}${ic('down', 18)}</button><button class="round" data-soon aria-label="Следующий месяц">${ic('right', 24)}</button>${curBtn()}</div>
      <div class="kinds" data-kinds ${S.kinds ? '' : 'hidden'}><button aria-pressed="true" data-act="kinds">Месяц</button><button aria-pressed="false" data-soon>Год</button><button aria-pressed="false" data-soon>Всё время</button></div>
      ${big(s.spent)}
      <p class="cap"><span>Потрачено, <button class="hot" data-soon aria-label="Данные по ${s.coveredTo}. Загрузить новый файл">данные по ${s.coveredTo}</button></span><span>лимит ${cash(b.limit)}</span></p>
      <div class="mosaic m-spending" data-k="0.31" data-cut="row" data-left="${b.left}" data-grow="130" data-min="66" data-max="50" data-more="44">${freeHTML({ over, text: num(val(Math.abs(b.left))), side: `<p class="side-text">${over ? `<span>до конца</span><span>ещё ${days}</span>` : `<span>на ${days}</span><span>по ${cash(b.perDay)}</span>`}</p>`, acts: `<button class="pill c-ink" data-soon aria-label="Записать трату или доход">${ic('plus', 20)}<span>Записать</span></button>` })}
        ${order.map((c) => blk(c.key, CAT[c.key], c.sum, SHORT[c.key] || c.name, num(val(c.sum)), `${c.name}, ${cash(c.sum)}, ${c.share} %. Показать операции`, pct(c.share))).join('')}</div>
      <div class="quick"><p>${ic(s.change.percent < 0 ? 'less' : 'grow', 20)}<span>${s.change.text[0].toUpperCase() + s.change.text.slice(1)}</span></p>
        <button data-act="jump" data-to="regular"><span class="d">${pay.next}</span><span class="n">${pay.name}<small>следующий платёж</small></span><b class="v">${cash(pay.sum)}</b></button></div>
      <section class="sec flush"><div class="head"><h2>Куда ушло</h2></div>${s.categories.map(catRow).join('')}</section>
      <section class="sec" data-part="ops">${opsHTML()}</section>
      <button class="go" data-soon><span>Все ${ops(s.opsCount)}</span>${ic('right')}</button>
      <section class="sec"><div class="head"><h2>Заработано</h2><span class="hnum">${num(val(s.earned))}</span><span class="unit">${S.cur}</span></div>
        <div class="twin">${[s.income.map((i) => ['stone', `${i.name}, ${i.date.replace(' ', NB)}`, num(val(i.sum)), pct(i.share), i.sum]), [['stone2', 'Потрачено', num(val(s.spent)), pct(100 - s.savings), s.spent], ['paper', 'Разница', `+${num(val(s.net))}`, `${pct(s.savings)} дохода`, s.net]]].map((col) => `<div>${col.map(([c, name, n, note, v]) => `<div class="c-${c}" style="--h:${v / s.earned}"><span>${name}</span><p><b>${n}</b><small>${note}</small></p></div>`).join('')}</div>`).join('')}</div></section>
      <section class="sec"><div class="head"><h2>По месяцам</h2></div>
        <div class="months">${s.months.map((m) => `<button data-soon ${m.current ? 'aria-current="true"' : ''} aria-label="${m.name}: доход ${cash(m.earned)}, траты ${cash(m.spent)}"><b>${num(val(m.earned) / (S.cur === '$' ? 1 : 1000))}</b><span class="col" style="height:${(m.earned / top) * 116}px"><i class="c-paper" style="flex-grow:${m.earned - m.spent}"></i><i class="c-stone2" style="flex-grow:${m.spent}">${S.cur === '$' ? num(val(m.spent)) : n1.format(m.spent / 1000)}</i></span><em>${m.name}</em></button>`).join('')}</div>
        <p class="key"><span>Сверху доход${S.cur === '$' ? ', $' : ', тыс. ₽'}</span><span><i class="c-stone2"></i>траты</span><span><i class="c-paper"></i>разница</span></p>
        <p class="say">В среднем траты ${cash(s.average.spent)}, доходы ${cash(s.average.earned)}</p></section>
      <section class="sec" data-part="regular"><div class="head"><h2>Регулярные</h2><span class="hnum">${num(val(s.recurring.perMonth))}</span><span class="unit">${S.cur} в месяц</span></div><p class="say">За год ${cash(s.recurring.perYear)}, слева дата следующего платежа</p><ul class="rows dated thin">${s.recurring.items.map((i) => dated(i.next, i.name, '', i.sum)).join('')}</ul></section>
      <button class="go tall" data-soon><span>Раз в месяц<small>Загрузить файл, инструкция для Claude, начало учёта</small></span>${ic('right')}</button>${nav('wallet')}`;
  };

  // ---------- capital ----------
  const total = () => D.capital.total + (S.debt ? D.capital.debt : 0);
  const debtBlk = () => blk('debt', 'paper', D.capital.debt, 'Долг', num(val(D.capital.debt)), `Долг вам, ${cash(D.capital.debt)}`);
  const GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const life = (m) => { const y = Math.floor(m / 12), r = Math.floor(m % 12 + 1e-9); if (y) return `${y}${NB}${plural(y, 'год', 'года', 'лет')}${r ? ` ${r}${NB}мес` : ''}`; const t = Math.floor(m * 10) / 10; return `${n1.format(t)}${NB}${t % 1 ? 'месяца' : plural(t, 'месяц', 'месяца', 'месяцев')}`; };
  const until = (m) => { const d = new Date(2026, 11 + Math.floor(m), 23); return `до ${GEN[d.getMonth()]} ${d.getFullYear()}`; };
  const full = () => D.spending.months.filter((m) => !m.current).map((m) => m.spent);
  const spend = () => { const n = [0, 3, 6, 12][S.basis], f = full().slice(-n); return n ? sum(f) / f.length : S.plan; };
  const scenes = () => { const g = Object.fromEntries(D.capital.groups.map((x) => [x.key, x.sum])), per = spend(); if (!(per > 0)) return null;
    return D.capital.runway.rows.map((r, i) => { const p = [['fiat', g.fiat + (S.debt ? D.capital.debt : 0)], ['stable', g.stable], ['crypto', g.crypto * [1, 0.7, 0.5, 0][i]]].filter(([, v]) => v); return { name: r.name.replace(' %', `${NB}%`), p, m: sum(p.map(([, v]) => v)) / per }; }); };
  const cells = (r, max) => { const step = max > 40 ? 12 : 1; return `<div class="slab cut" style="width:${(r.m / max) * 100}%" aria-hidden="true">${r.p.map(([k, v]) => `<i class="c-${GROUP[k]}" style="flex-grow:${v}"></i>`).join('')}${Array.from({ length: Math.ceil(r.m / step) - 1 }, (_, i) => `<u style="left:${(((i + 1) * step) / r.m) * 100}%"></u>`).join('')}</div>`; };
  const lifeHTML = () => { const s = scenes(); if (!s) return '<div class="head"><h2>На сколько хватит</h2></div><p class="say">Введите сумму в месяц, и здесь появится срок.</p>';
    return `<div class="head"><h2>Хватит на</h2><span class="hnum">${life(s[0].m)}</span></div><p class="say">${until(s[0].m)}, если не зарабатывать</p>${cells(s[0], s[0].m)}`; };
  const rowsHTML = () => { const s = scenes(); if (!s) return '';
    return s.slice(1).map((r) => `<div class="life"><span class="n">${r.name}<small>${until(r.m)}</small></span><b>${life(r.m)}</b>${cells(r, s[0].m)}</div>`).join('') + `<p class="key"><span><i class="c-violet"></i>деньги</span><span><i class="c-mint"></i>стейблкоины</span><span><i class="c-tomato"></i>крипта</span>${s[0].m > 40 ? '<span>одно деление: год</span>' : ''}</p>`; };
  const basisHTML = () => { const r = D.capital.runway, few = full().length, n = [0, 3, 6, 12][S.basis];
    return `${n ? `<p class="field still"><span>Трачу в месяц</span><b>${num(spend())}</b><em>₽</em></p>` : `<label class="field"><span>Трачу в месяц</span><input inputmode="numeric" data-act="plan" aria-label="Трачу в месяц, рублей" value="${num(S.plan)}" autocomplete="off"><em>₽</em></label>`}
      <div class="kinds">${r.basis.map((b, i) => `<button aria-pressed="${S.basis === i}" data-act="basis" data-i="${i}">${b}</button>`).join('')}</div>${n ? `<p class="say">Среднее за ${Math.min(n, few)} ${plural(Math.min(n, few), 'полный месяц', 'полных месяца', 'полных месяцев')}${n > few ? ', больше истории пока нет' : ''}</p>` : `<p class="say">Обычно уходит ${cash(r.usual)}</p>`}`; };
  const time = (d) => +new Date(d);
  const hist = () => { const h = D.capital.history, a = time(h[0][0]), z = time(h[h.length - 1][0]), max = Math.max(...h.map((x) => x[1])); return h.map(([d, v]) => ({ d, v, x: ((time(d) - a) / (z - a)) * 100, y: 100 - (v / max) * 100 })); };
  const histHead = () => { const h = hist(), p = h[S.hist ?? h.length - 1], t = new Date(p.d), dv = p.v - h[0].v; return `<b>${cash(p.v)}</b><span>${t.getUTCDate()} ${GEN[t.getUTCMonth()]}${dv ? `, ${dv > 0 ? '+' : '−'}${cash(Math.abs(dv))} с 1 августа` : ''}</span>`; };
  const histHTML = () => { const h = hist(), p = h[S.hist ?? h.length - 1]; const line = h.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' '), a = time(h[0].d), z = time(h[h.length - 1].d);
    const months = ['авг', 'сен', 'окт', 'ноя', 'дек'].map((m, i) => [m, ((Date.UTC(2026, 7 + i, 1) - a) / (z - a)) * 100]);
    return `<div class="hist" role="img" aria-label="Капитал с 1 августа по 23 декабря: вырос с ${cash(h[0].v)} до ${cash(h[h.length - 1].v)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,100 ${line} 100,100"/><polyline points="${line}" vector-effect="non-scaling-stroke"/></svg><i style="left:${p.x}%;top:${p.y}%"></i></div><p class="axis">${months.map(([m, x]) => `<span style="left:${x.toFixed(1)}%">${m}</span>`).join('')}</p>`; };
  const capital = () => {
    sync(); const c = D.capital, most = Math.max(...c.assets.map((a) => a.sum)); const order = ['rub', 'usd', 'usdt', 'btc', 'eth'].map((k) => by(c.assets, k));
    return `${moneyTabs('capital')}
      <div class="when"><button class="period" data-act="prices">${ic('refresh', 20)}Цены на ${c.pricesAt}</button>${curBtn()}</div>
      <div data-part="total">${big(total())}</div>
      <p class="cap"><span>Остатки на ${c.balancesAt}</span><span class="up">${ic(c.change.delta < 0 ? 'less' : 'grow', 18)}<b>${cash(Math.abs(c.change.delta))}</b> с ${c.change.since}, ${pct(c.change.percent)}</span></p>
      <div class="mosaic m-capital" data-k="0.4" data-grow="40" data-cut="row">${order.map((a) => blk(a.key, ASSET[a.key], a.sum, a.name, num(val(a.sum)), `${a.name}, ${cash(a.sum)}, ${a.share} %. Показать в списке`, a.key === 'rub' ? pct(a.share) : a.amount)).join('')}${S.debt ? debtBlk() : ''}</div>
      <button class="switch" role="switch" aria-checked="${S.debt}" data-act="debt"><span>Считать долг вам<small>${cash(c.debt)}</small></span><i></i></button>
      <section class="sec first" data-part="runway"><div data-life>${lifeHTML()}</div><div data-basis>${basisHTML()}</div><div data-rows>${rowsHTML()}</div></section>
      <section class="sec flush"><div class="head"><h2>Из чего состоит</h2></div><p class="groups">${c.groups.map((g) => `<span><b class="t-${GROUP[g.key]}">${g.name}</b> ${pct(g.share)}</span>`).join('')}</p>${c.assets.map((a) => barRow(a.key, ASSET[a.key], a.sum / most, 'div', '', a.name, a.key === 'rub' ? pct(a.share) : `${a.amount.replaceAll(' ', NB)}, ${pct(a.share)}`, a.sum)).join('')}</section>
      <section class="sec"><div class="head"><h2>История</h2></div><p class="hist-head" aria-live="polite">${histHead()}</p><div data-hist>${histHTML()}</div></section>
      <section class="sec"><div class="head"><h2>Счета и кошельки</h2></div><ul class="rows">${c.accounts.map((a) => `<li><button data-soon><span class="n">${a.name}<small>${a.holds.includes('₽') ? a.kind : a.holds.replace(/(\d) /g, `$1${NB}`)}</small></span><b class="v">${cash(a.sum)}</b></button></li>`).join('')}</ul></section>${nav('wallet')}`;
  };

  const screens = { diary, spending, capital };
  let watch, onFonts;

  const mount = (root, screen) => {
    sync(); root.lang = 'ru';
    const $ = (q) => root.querySelector(q);
    // measuring: the width of a string for 1 px of font size
    const cache = new Map();
    em = (text, cls) => { const id = cls + text; if (!cache.has(id)) { const p = document.createElement('span'); p.className = `probe ${cls}`; p.textContent = text; root.append(p); cache.set(id, p.getBoundingClientRect().width / 100); p.remove(); } return cache.get(id); };
    const fitAll = (animate) => {
      root.classList.toggle('narrow', root.clientWidth < 372);
      const b = $('.big'); if (b) { const s = b.querySelector('span').textContent; const w = root.clientWidth - 40; b.style.setProperty('--fs', `${Math.min(124, w / (em(s, 'num') + 0.4)).toFixed(1)}px`); }
      const m = $('.mosaic'); if (m) layout(m, animate);
    };
    fitAll();
    watch?.disconnect(); let last = root.clientWidth;
    watch = new ResizeObserver(() => { if (root.clientWidth !== last) { last = root.clientWidth; fitAll(); } }); watch.observe(root);
    if (onFonts) document.fonts.removeEventListener('loadingdone', onFonts);
    onFonts = () => { cache.clear(); fitAll(); }; document.fonts.addEventListener('loadingdone', onFonts); document.fonts.ready.then(onFonts);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const go = (el) => el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    const repaint = () => { const y = scrollY; root.innerHTML = screens[screen](); mount(root, screen); scrollTo(0, y); };
    const paint = (q, html) => { const el = $(q); el.innerHTML = html; bind(el); };

    let timer;
    const light = (b) => {
      const box = b.closest('.mosaic'); clearTimeout(timer); box.classList.add('picked'); box.querySelectorAll('.lit').forEach((x) => x.classList.remove('lit')); b.classList.add('lit');
      const to = $(`[data-part="${b.dataset.key}"]`); timer = setTimeout(() => { box.classList.remove('picked'); b.classList.remove('lit'); }, 1500);
      if (!to) return; const cat = to.querySelector('[data-act=cat]'); if (cat && cat.getAttribute('aria-expanded') === 'false') act.cat(cat);
      setTimeout(() => go(to), 220);
    };
    const water = () => paint('[data-part=water]', waterHTML());
    const forecast = () => { $('[data-life]').innerHTML = lifeHTML(); $('[data-rows]').innerHTML = rowsHTML(); };
    const act = {
      water: () => { S.water.push(D.diary.water.glass); water(); }, undo: () => { S.water.pop(); water(); }, own: () => { S.own = !S.own; water(); if (S.own) $('.own input').select(); },
      menu: (b) => { const m = b.closest('.sec').querySelector('.menu'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', !m.hidden); },
      cat: (b) => { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', open); b.nextElementSibling.hidden = !open; },
      cur: () => { S.cur = S.cur === '₽' ? '$' : '₽'; repaint(); },
      kinds: () => { S.kinds = !S.kinds; $('[data-kinds]').hidden = !S.kinds; $('.period').setAttribute('aria-expanded', S.kinds); },
      ops: (b) => { S.ops = b.dataset.k; paint('[data-part=ops]', opsHTML()); },
      jump: (b) => go($(`[data-part="${b.dataset.to}"]`)),
      prices: (b) => { b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); },
      debt: (b) => { S.debt = !S.debt; b.setAttribute('aria-checked', S.debt); const m = $('.mosaic'); if (S.debt) m.insertAdjacentHTML('beforeend', debtBlk()); else m.querySelector('[data-key=debt]').remove(); $('[data-part=total]').innerHTML = big(total()); forecast(); fitAll(true); },
      basis: (b) => { S.basis = +b.dataset.i; paint('[data-basis]', basisHTML()); forecast(); },
    };
    const bind = (el) => {
      el.querySelectorAll('button[data-act]').forEach((b) => { const f = act[b.dataset.act]; if (f) b.onclick = () => f(b); });
      const own = el.querySelector('form.own'); if (own) own.onsubmit = (e) => { e.preventDefault(); const v = parseInt(own.ml.value, 10); if (v > 0) S.water.push(v); S.own = false; water(); };
      const p = el.querySelector('input[data-act=plan]'); if (p) p.oninput = () => { S.plan = +p.value.replace(/\D/g, ''); forecast(); };
    };
    bind(root);
    $('.mosaic').onclick = (e) => { const b = e.target.closest('button.blk'); if (b) light(b); };
    const h = $('[data-hist]'); if (h) { const pick = (e) => { const r = h.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 100, pts = hist(); S.hist = pts.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(pts[best].x - x) ? i : best), 0); const m = h.querySelector('i'), p = pts[S.hist]; m.style.left = `${p.x}%`; m.style.top = `${p.y}%`; $('.hist-head').innerHTML = histHead(); }; h.onpointerdown = pick; h.onpointermove = (e) => { if (e.buttons || e.pointerType === 'mouse') pick(e); }; }
  };

  window.DIRECTIONS = window.DIRECTIONS || {};
  window.DIRECTIONS.b = {
    page: '#000000', scheme: 'dark',
    fonts: 'https://fonts.googleapis.com/css2?family=Alumni+Sans:wght@900&family=Rubik:wght@400;500;600&family=Sofia+Sans+Extra+Condensed:wght@900&display=swap',
    screens, mount,
  };
}

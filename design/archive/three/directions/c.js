// Direction C, «Сейчас». Time runs down the page, one line marks now.
// Grammar of all three screens: filled = has happened, hollow = still possible.
{
  const D = window.DATA; // the same object for every hour of the day: read its values only while drawing
  const NB = '\u00a0';
  const nf = (v, d = 0, min = 0) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: min }).format(v).replace(/\s/g, NB).replace('-', '−');
  const r1 = (v) => Math.round(v * 10) / 10;
  const sumOf = (list, f) => list.reduce((a, b) => a + f(b), 0);

  /* ---------- icons: lucide, ISC ---------- */
  const PATHS = {
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7"/>',
    watch: '<path d="M12 10v2.2l1.6 1"/><path d="m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05"/><path d="m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05"/><circle cx="12" cy="12" r="6"/>',
    pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7"/><path d="m8.5 8.5 7 7"/>',
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    food: '<path d="m15 11-1 9"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4"/><path d="M4.5 15.5h15"/><path d="m5 11 4-7"/><path d="m9 11 1 9"/>',
    cafe: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7"/>',
    transport: '<path d="M4 6 2 7"/><path d="M10 6h4"/><path d="m22 7-2-1"/><rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M8 15h.01"/><path d="M16 15h.01"/><path d="M6 19v2"/><path d="M18 21v-2"/>',
    health: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
    clothes: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23"/>',
    gifts: '<path d="M12 7v14"/><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/><rect x="3" y="7" width="18" height="4" rx="1"/>',
    subs: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    diary: '<path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9.5 8h5"/><path d="M9.5 12H16"/><path d="M9.5 16H14"/>',
    stats: '<path d="M5 21v-6"/><path d="M12 21V3"/><path d="M19 21V9"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    btc: '<path d="M11.767 19.089c4.924.868 6.14-6.025 1.216-6.894m-1.216 6.894L5.86 18.047m5.908 1.042-.347 1.97m1.563-8.864c4.924.869 6.14-6.025 1.215-6.893m-1.215 6.893-3.94-.694m5.155-6.2L8.29 4.26m5.908 1.042.348-1.97M7.48 20.364l3.126-17.727"/>',
    eth: '<path d="m12 2 6.5 10L12 22 5.5 12z"/><path d="m5.5 12 6.5 3 6.5-3"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    file: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  };
  const icon = (n, size = 24) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

  /* ---------- money: one place, so ₽ and $ switch without a new render ---------- */
  const usd = () => { const a = D.capital.assets.find((x) => x.key === 'usd'); return a.sum / parseFloat(a.amount.replace(/\s/g, '')); };
  const state = { cur: '₽', debt: false, plan: null, basis: 0 };
  const moneyText = (v, o = '') => {
    const x = state.cur === '$' ? v / usd() : v;
    const cents = state.cur === '$' && Math.abs(x) < 100 && !o.includes('n') ? 2 : 0; const s = nf(Math.abs(x), o.includes('n') && state.cur === '$' && Math.abs(x) < 10 ? 1 : cents, cents);
    const sign = v < 0 ? '−' : o.includes('+') ? '+' : '';
    return sign + s + (o.includes('n') ? '' : NB + state.cur);
  };
  const m = (v, o = '') => `<span class="m" data-v="${v}" data-o="${o}">${moneyText(v, o)}</span>`;

  // One capsule for the state at this moment: filled parts, then the hollow rest.
  // Over the limit the capsule is full and a striped piece sticks out of it.
  const slice = (parts, rest, label, cls = '') => {
    const all = parts.reduce((a, p) => a + p.v, 0); const capsule = capsuleOf(parts, rest, label, cls);
    return rest < 0 ? `<div class="burst"><div style="flex:${all + rest} 1 0">${capsule}</div><u style="flex:${-rest} 1 0"></u></div>` : capsule;
  };
  const capsuleOf = (parts, rest, label, cls) => `<div class="slice ${cls}" role="img" aria-label="${label}">${parts.map((p) => `<i ${p.a} style="flex:${p.v} 1 0">${p.t || ''}</i>`).join('')}${rest > 0 ? `<s style="flex:${rest} 1 0"></s>` : ''}</div>`;
  const today = () => { const [, day, month] = D.today.sub.match(/(\d+) ([а-я]+)/); return { day: +day, short: `${day}${NB}${month.slice(0, 3)}` }; };
  const nowLine = (when) => `<div class="line"><span class="cap cap-now">${when}<span>сейчас</span></span></div>`;

  const bar = (active) => `
    <nav class="bar" aria-label="Разделы">
      ${[['diary', 'Дневник', 'data-go="diary"'], ['plus', 'Добавить', 'data-soon'], ['stats', 'Статистика', 'data-soon'], ['wallet', 'Деньги', 'data-go="spending"'], ['user', 'Профиль', 'data-soon']]
        .map(([i, t, a]) => `<button type="button" ${a}${i === active ? ' aria-current="page"' : ''}>${icon(i, 25)}<span>${t}</span></button>`).join('')}
    </nav>`;

  /* ================= Diary ================= */
  const diary = () => {
    const d = D.diary; const w = d.water;
    const past = d.meals.filter((x) => x.items.length).sort((a, b) => a.time.localeCompare(b.time));
    const order = ['breakfast', 'lunch', 'snack', 'dinner'];
    const open = d.meals.filter((x) => !x.items.length).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    const lower = (t) => t[0].toLowerCase() + t.slice(1);
    const entry = (e) => `
      <button type="button" class="entry" data-soon>
        <span class="name">${e.name}</span><span class="num">${nf(e.kcal)}</span>
        <span class="facts"><span>${e.amount.replace(/ /g, NB)}</span><span>Б${NB}${nf(e.p, 1)}</span><span>Ж${NB}${nf(e.f, 1)}</span><span>У${NB}${nf(e.c, 1)}</span></span>
      </button>`;
    const brief = (e, i) => `<b>${i ? lower(e.name) : e.name}</b> ${e.amount.split(', ').pop().replace(/ /g, NB)}`;
    // Every meal is written twice: full rows and one short text. mountDiary() picks what fits above the line.
    const meal = (x) => `
      <section class="ev meal" data-meal="${x.key}" data-level="2">
        <time class="cap">${x.time}</time>
        <div class="body">
          <div class="mhead"><button type="button" class="fold" aria-expanded="false"><h2>${x.name}</h2><span class="sum">${nf(x.kcal)} ккал</span>${icon('down', 18)}</button>
            <button type="button" class="ib" data-soon aria-label="Добавить в ${lower(x.name)}">${icon('plus', 22)}</button>
            <button type="button" class="ib" data-soon aria-label="Меню: ${lower(x.name)}">${icon('dots', 22)}</button></div>
          <div class="short"><p class="all">${x.items.map(brief).join(', ')}</p><p class="one">${brief(x.items[0], 0)}</p>${x.items.length > 1 ? `<span class="one" aria-label="и ещё ${x.items.length - 1}">+${x.items.length - 1}</span>` : ''}${icon('down', 18)}</div>
          <div class="entries">${x.items.map(entry).join('')}</div>
        </div>
      </section>`;
    const macro = (x) => { const left = r1(x.target - x.eaten); return `
      <div class="macro"><span class="mn">${x.name}</span>
        <span class="mv"><small>${left < 0 ? 'сверх' : 'ещё'}</small> ${nf(Math.abs(left), 1)}<small>${NB}г</small></span>
        <span class="tube${left < 0 ? ' full' : ''}"><i style="width:${Math.min(x.eaten / x.target, x.target / x.eaten) * 100}%"></i></span>
        <span class="ms">${nf(x.eaten, 1)} из ${x.target}</span></div>`; };
    const over = d.left < 0; const figure = (over ? '+' : '') + nf(Math.abs(d.left));
    const chip = (x, first, next) => `<button type="button" class="btn${first && next ? '' : ' slot'}" data-meal="${x.key}" data-soon aria-label="Добавить ${lower(x.name)}">${first ? icon('plus', 20) : ''}${x.name}</button>`;
    const adds = open.length ? open : [d.meals.find((x) => x.key === 'snack')];
    return `
      <div class="upper">
        <header class="top">
          <div class="tt"><h1>${D.today.title}</h1><p>${D.today.sub}</p></div>
          <button type="button" class="rb" data-soon aria-label="Предыдущий день">${icon('left')}</button>
          <button type="button" class="rb" data-soon aria-label="Следующий день">${icon('right')}</button>
          <button type="button" class="rb" data-soon aria-label="Меню дня">${icon('dots')}</button>
        </header>
        <div class="past">${past.length ? past.map(meal).join('') : `<div class="blank"><p>Сегодня записей ещё нет.<br>Съеденное встанет над линией.</p><button type="button" class="btn line-btn" data-soon>${adds[0].name} как вчера</button></div>`}</div>
      </div>
      <section class="now" aria-label="Сейчас">
        ${nowLine(D.today.now)}
        <div class="body">
          <div class="big" data-size="${figure.length > 5 ? 's' : figure.length > 3 ? 'm' : 'l'}"><b>${figure}</b><p>${over ? `<span class="warn">${icon('alert', 18)}Перебор</span>` : 'ккал осталось'}<small>съедено ${nf(d.eaten)}<br>из ${nf(d.target)}${over ? ' ккал' : ''}</small></p></div>
          ${slice(past.map((x) => ({ v: x.kcal, a: `data-meal="${x.key}"` })), d.left, `Съедено ${d.eaten} из ${d.target} ккал`)}
        </div>
      </section>
      <div class="macros">${d.macros.map(macro).join('')}</div>
      <div class="ahead">
        <div class="slots${adds.length > 2 ? ' many' : ''}">${adds.map((x, i) => chip(x, i === 0, open.length)).join('')}${open.length && open.length < 3 ? `<button type="button" class="btn slot plain" data-soon aria-label="${open[0].name} как вчера">Как вчера</button>` : ''}</div>
        <section class="ev water">
          <span class="cap hollow">${icon('drop', 18)}</span>
          <div class="body">
            <div class="wrow"><h2>Вода<small data-w="sum"></small></h2>
              <button type="button" class="ib" data-w="undo" aria-label="Отменить последнюю воду">${icon('undo', 22)}</button>
              <button type="button" class="btn slot" data-w="add">${icon('plus', 20)}${w.glass} мл</button></div>
            <div class="glasses" data-w="row" role="img"></div>
            <div class="wrow"><p class="note" data-w="text"></p><button type="button" class="btn slot plain" data-soon>Свой объём</button></div>
          </div>
        </section>
      </div>
      <section class="calm plain">
        <h2>За весь день</h2>
        <button type="button" class="row" data-soon>${icon('watch')}<span class="grow">Активность<small>Apple Watch, уже в цели</small></span><b>${d.activity.kcal} ккал</b></button>
        <button type="button" class="row" data-soon>${icon('pill')}<span class="grow">Витамины и минералы</span>${icon('right', 20)}</button>
      </section>
      ${bar('diary')}`;
  };

  // The line stays at one height all day. The room above it is fixed, so older meals shrink first:
  // full rows, a short text, the first dish, the name only. A tap opens any of them.
  let watcher = null;
  const roomAbove = (root) => { const up = root.querySelector('.upper'); const past = up.querySelector('.past'); const cs = getComputedStyle(past);
    return parseFloat(getComputedStyle(up).minHeight) - up.querySelector('.top').offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom); };
  const keepFit = (root, fit) => { watcher?.disconnect(); let width = 0;
    watcher = new ResizeObserver(() => { if (root.clientWidth !== width) { width = root.clientWidth; fit(); } }); watcher.observe(root); fit(); document.fonts?.ready.then(fit); };

  const mountDiary = (root) => {
    const meals = [...root.querySelectorAll('.meal[data-level]')]; let touched = false;
    const set = (el, l) => { el.dataset.level = l; el.querySelector('.fold').setAttribute('aria-expanded', String(l === 0)); };
    const fit = () => { if (touched || !meals.length) return; const room = roomAbove(root); const height = () => meals.reduce((a, x) => a + x.offsetHeight, 0);
      meals.forEach((x) => set(x, 3));
      for (const l of [2, 1, 0]) for (const x of [...meals].reverse()) { const was = +x.dataset.level; if (was !== l + 1) return; set(x, l); if (height() > room) { set(x, was); return; } } };
    meals.forEach((x) => { const flip = () => { const open = +x.dataset.level === 0; if (!open) x.dataset.fit = x.dataset.level; touched = true; set(x, open ? +(x.dataset.fit || 2) : 0); }; x.querySelector('.fold').addEventListener('click', flip); x.querySelector('.short').addEventListener('click', flip); });
    keepFit(root, fit);

    const w = D.diary.water; const drunk = Array(Math.round(w.ml / w.glass)).fill(w.glass);
    const $ = (k) => root.querySelector(`[data-w="${k}"]`);
    $('row').innerHTML = Array.from({ length: Math.ceil(w.goal / w.glass) }, () => '<i></i>').join('');
    const draw = () => {
      const ml = sumOf(drunk, (x) => x); const left = w.goal - ml;
      $('sum').textContent = left > 0 ? `ещё ${nf(left)} мл` : 'выполнено';
      $('row').setAttribute('aria-label', `Выпито ${ml} из ${w.goal} мл`);
      [...$('row').children].forEach((g, i) => g.classList.toggle('on', i < Math.round(ml / w.glass)));
      $('text').textContent = `${nf(ml)} из ${nf(w.goal)} мл`;
      $('undo').disabled = !drunk.length;
    };
    $('add').addEventListener('click', () => { drunk.push(w.glass); draw(); });
    $('undo').addEventListener('click', () => { drunk.pop(); draw(); });
    draw();
  };

  /* ================= Money, shared ================= */
  const moneyTop = (active, second) => `
    <header class="top money">
      <h1 class="tabs"><button type="button" data-go="spending"${active === 'spending' ? ' aria-current="page"' : ''}>Траты</button><button type="button" data-soon>Бюджет</button><button type="button" data-go="capital"${active === 'capital' ? ' aria-current="page"' : ''}>Капитал</button></h1>
      <div class="sub">${second}<div class="cur" role="group" aria-label="Валюта">${['₽', '$'].map((c) => `<button type="button" data-cur="${c}" aria-pressed="${state.cur === c}" aria-label="${c === '₽' ? 'Рубли' : 'Доллары'}">${c}</button>`).join('')}</div></div>
    </header>`;

  const moreOps = (n) => `ещё ${n} ${plural(n, 'операция', 'операции', 'операций')}`;
  const catKey = (name) => D.spending.categories.find((c) => c.name === name)?.key;

  /* ================= Spending ================= */
  const spending = () => {
    const s = D.spending; const b = s.budget;
    const days = [...new Set(s.recent.map((o) => o.date))].reverse();
    const over = b.left < 0; const more = s.opsCount - s.recent.length;
    const names = [...s.categories].sort((a, z) => z.sum - a.sum);
    const top = Math.max(...s.months.map((x) => x.earned));
    return `
      <div class="upper">
        ${moneyTop('spending', `<button type="button" class="ib" data-soon aria-label="Предыдущий месяц">${icon('left', 22)}</button><b>${s.period}</b><button type="button" class="ib" disabled aria-label="Следующий месяц">${icon('right', 22)}</button>`)}
        <div class="past">
          <button type="button" class="earlier" data-soon><time>раньше</time><span data-k="more">${moreOps(more)}</span><b>Все ${s.opsCount}${icon('right', 16)}</b></button>
          ${days.map((x) => `<section class="ev day"><time class="cap">${x}</time><div class="body">${s.recent.filter((o) => o.date === x).map((o) => `<button type="button" class="op" data-soon><span class="name">${o.name}</span><span class="num">${m(o.sum)}</span><span class="cat"><i class="dot" data-cat="${catKey(o.category)}"></i>${o.category}</span></button>`).join('')}</div></section>`).join('')}
        </div>
      </div>
      <section class="now" aria-label="Сейчас">
        ${nowLine(today().short)}
        <div class="body">
          <p class="big mid"><b>${m(s.spent)}</b></p>
          <p class="cap-line">потрачено, данные по ${s.coveredTo.replace(' ', NB)}<br>${s.change.text}</p>
          ${slice(s.categories.map((c) => ({ v: c.sum, a: `data-cat="${c.key}"` })), b.left, `Потрачено ${s.spent} из лимита ${b.limit}`)}
          <p class="cap-line right">${over ? `<span class="warn">${icon('alert', 17)}Перерасход ${m(-b.left)}</span>` : `осталось <b>${m(b.left)}</b> из ${m(b.limit)}`}</p>
        </div>
      </section>
      <div class="names" style="--rows:${Math.ceil(names.length / 2)}">${names.map((c) => `<p><i class="dot" data-cat="${c.key}"></i><span>${c.name}</span><b>${m(c.sum, 'n')}</b></p>`).join('')}</div>
      <div class="ahead">
        <section class="ev">
          <span class="cap hollow">${b.daysLeft} ${plural(b.daysLeft, 'день', 'дня', 'дней')}</span>
          <div class="body">
            <div class="mhead"><h2>${over ? `Лимит ${m(b.limit)} потрачен` : `По ${m(b.perDay)} в день`}</h2></div>
            <div class="days" aria-hidden="true">${Array.from({ length: b.daysLeft }, (_, i) => `<i>${today().day + i}</i>`).join('')}</div>
            <div class="acts wide"><button type="button" class="btn" data-soon>${icon('plus', 20)}Записать трату или доход</button></div>
          </div>
        </section>
        <div class="known">
          <div class="mhead"><h2>Известные платежи</h2></div>
          <p class="note">${m(s.recurring.perMonth)} в месяц, ${m(s.recurring.perYear)} в год</p>
          ${s.recurring.items.map((x) => `<button type="button" class="ev pay" data-soon><span class="cap hollow">${x.next}</span><span class="body"><span class="name">${x.name}</span><span class="num">${m(x.sum)}</span></span></button>`).join('')}
        </div>
      </div>
      <section class="calm">
        <h2>Куда ушли деньги</h2>
        ${s.categories.map((c) => `<button type="button" class="catrow" data-soon><span class="disc" data-cat="${c.key}">${icon(c.key, 20)}</span><span class="cn">${c.name}<small>${c.count} ${plural(c.count, 'операция', 'операции', 'операций')}</small></span><span class="end"><b>${m(c.sum)}</b><small>${c.share}${NB}%</small></span><span class="share"><i data-cat="${c.key}" style="width:${(c.sum / s.spent) * 100}%"></i></span></button>`).join('')}
      </section>
      <section class="calm">
        <h2>Крупные траты</h2>
        ${s.largest.map((o) => `<button type="button" class="row big-op" data-soon><i class="dot" data-cat="${catKey(o.category)}"></i><span class="grow">${o.name}<small>${o.date}, ${o.category[0].toLowerCase() + o.category.slice(1)}</small></span><b>${m(o.sum)}</b></button>`).join('')}
      </section>
      <section class="calm">
        <h2>Пришло ${m(s.earned)}</h2>
        ${slice([{ v: s.spent, a: 'class="ink"' }, { v: s.net, a: 'data-cat="income"' }], 0, `Потрачено ${100 - s.savings} %, разница ${s.savings} %`)}
        <div class="pair"><p><b>${m(s.spent)}</b><small>потрачено</small></p><p class="r"><b>${m(s.net, '+')}</b><small>разница, ${s.savings} % дохода</small></p></div>
        ${s.income.map((i) => `<div class="row"><i class="dot" data-cat="income"></i><span class="grow">${i.name}<small>${i.date}</small></span><span class="end"><b>${m(i.sum)}</b><small>${i.share} %</small></span></div>`).join('')}
      </section>
      <section class="calm">
        <h2>По месяцам</h2>
        <div class="chips" role="group" aria-label="Период"><button type="button" aria-pressed="true">Месяц</button><button type="button" data-soon aria-pressed="false">Год</button><button type="button" data-soon aria-pressed="false">Всё время</button></div>
        <div class="legend"><span><i class="ink"></i>Потрачено</span><span><i data-cat="income"></i>Заработано</span>${b.left / b.limit > 0.06 ? '<span><i class="ring"></i>До лимита</span>' : ''}</div>
        <div class="months">${s.months.map((x) => { const cap = x.current && b.left / b.limit > 0.06 ? b.limit : x.spent; const part = (x.spent / cap) * 100; return `<button type="button" data-soon${x.current ? ' class="cur-m"' : ''} aria-label="${x.name}: потрачено ${nf(x.spent)}, заработано ${nf(x.earned)}"><span class="cols"><span class="col" style="height:${(cap / top) * 100}%">${cap > x.spent ? `<em style="bottom:${part}%"></em>` : ''}<i class="ink" style="height:${part}%"></i>${cap > x.spent ? `<small class="in-bar" style="bottom:calc(${part}% - 22px)">${m(x.spent / 1000, 'n')}</small><small>${m(cap / 1000, 'n')}</small>` : `<small>${m(x.spent / 1000, 'n')}</small>`}</span><span class="col" style="height:${(x.earned / top) * 100}%"><i data-cat="income"></i><small>${m(x.earned / 1000, 'n')}</small></span></span><span class="mname">${x.name}</span></button>`; }).join('')}</div>
        <p class="note">На графике тысячи <span class="cur-sign">${state.cur}</span>. В среднем за ${s.average.months} полных месяца потрачено ${m(s.average.spent)}, заработано ${m(s.average.earned)}.</p>
      </section>
      <section class="calm plain">
        <button type="button" class="row" data-soon>${icon('file')}<span class="grow">Раз в месяц<small>Загрузить файл, инструкция для Claude, начало учёта</small></span>${icon('right', 20)}</button>
      </section>
      ${bar('wallet')}`;
  };

  // The same fixed line on this screen: operations that do not fit above it are counted in «раньше».
  const mountSpending = (root) => {
    const ops = [...root.querySelectorAll('.day .op')]; const days = [...root.querySelectorAll('.day')]; const head = root.querySelector('.earlier');
    const base = D.spending.opsCount - ops.length;
    const fit = () => { const room = roomAbove(root); const height = () => head.offsetHeight + days.reduce((a, x) => a + (x.hidden ? 0 : x.offsetHeight), 0);
      const hide = (n) => { ops.forEach((o, i) => { o.hidden = i < n; }); days.forEach((x) => { x.hidden = [...x.querySelectorAll('.op')].every((o) => o.hidden); }); head.querySelector('[data-k="more"]').textContent = moreOps(base + n); };
      hide(0); for (let n = 1; n < ops.length && height() > room; n++) hide(n); };
    keepFit(root, fit);
  };

  /* ================= Capital ================= */
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const UNTIL = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
  const GROUPS = () => D.capital.groups.map((g) => ({ ...g, sum: g.sum + (g.key === 'fiat' && state.debt ? D.capital.debt : 0) }));
  const total = () => D.capital.total + (state.debt ? D.capital.debt : 0);
  const life = (mo) => { const y = Math.floor(mo / 12); const r = Math.floor(mo) - y * 12;
    return y ? `${y} ${plural(y, 'год', 'года', 'лет')}${r ? ` ${r} мес` : ''}` : tenth(mo); };
  const tenth = (mo) => { const v = Math.floor(mo * 10) / 10; return `${nf(v, 1)} ${v % 1 ? 'месяца' : plural(v, 'месяц', 'месяца', 'месяцев')}`; };
  // The forecast counts whole months from the last point of the history.
  const start = () => { const [y, mo] = D.capital.history.at(-1)[0].split('-'); return y * 12 + (mo - 1); };
  const until = (n) => `${UNTIL[(start() + n) % 12]} ${Math.floor((start() + n) / 12)}`;

  const nowSlice = () => { const T = total();
    return slice(GROUPS().map((g) => ({ v: g.sum, a: `data-g="${g.key}"`, t: `${Math.round((g.sum / T) * 100)}${NB}%` })), 0, 'Деньги, стейблкоины и крипта', 'tall')
      + `<div class="legend">${GROUPS().map((g) => `<span><i data-g="${g.key}"></i>${g.name}</span>`).join('')}</div>`; };

  const future = () => {
    const T = total(); const plan = Math.max(state.plan, T / 120); const cr = GROUPS().find((g) => g.key === 'crypto').sum;
    const cases = [['без крипты', T - cr], [`при крипте −50${NB}%`, T - cr / 2], [`при крипте −30${NB}%`, T - cr * 0.3], ['со всем капиталом', T]].map(([name, v]) => ({ name, mo: v / plan }));
    // A row per month, or per 2, 3... months when the money lasts long; the months where a case ends always get their own row.
    const last = Math.floor(cases[3].mo); const step = Math.ceil(last / 15) || 1; const out = []; const stops = cases.map((c) => Math.floor(c.mo));
    const list = [...new Set([...Array.from({ length: Math.floor(last / step) }, (_, i) => (i + 1) * step).filter((n) => stops.every((x) => x === n || Math.abs(x - n) >= step / 2)), ...stops])].filter((n) => n > 0).sort((a, z) => a - z);
    let year = Math.floor(start() / 12);
    list.forEach((n, row) => { const left = Math.max(T - plan * n, 0);
      let skip = plan * n; const segs = GROUPS().map((g) => { const cut = Math.min(skip, g.sum); skip -= cut; return { key: g.key, v: g.sum - cut }; }).filter((g) => g.v > 0);
      const ends = cases.filter((c) => Math.floor(c.mo) === n); const yy = Math.floor((start() + n) / 12); const mi = (start() + n) % 12; const w = (left / T) * 100;
      out.push(`<div class="mrow${ends.length ? ' stop' : ''}"><span class="mon">${MONTHS[mi]}${yy !== year ? ` ${yy}` : ''}</span><span class="track"><span class="rest" style="width:${w}%">${segs.map((g) => `<i data-g="${g.key}" style="flex:${g.v}"></i>`).join('')}</span>${!ends.length && row % 3 === 0 && w < 76 && w > 20 ? `<span class="left">${m(left, 'n')}</span>` : ''}${ends.length ? `<span class="ends">${ends.map((e) => `<span><b>${life(e.mo)}</b> ${e.name}</span>`).join('')}</span>` : ''}</span></div>`); year = yy; });
    return { rows: out.join(''), head: last < 1 ? 'Меньше чем на месяц' : state.plan < T / 120 ? 'Больше чем на 10 лет' : `Хватит до ${until(last)}` };
  };

  const capital = () => {
    state.plan ??= D.capital.runway.plan; const c = D.capital; const T = total();
    const since = c.history.find(([, v]) => v === c.total - c.change.delta);
    const hist = c.history.filter(([d]) => d.endsWith('-01') || d === since?.[0]).map(([d, v]) => `<span class="mrow hist"><span class="mon">${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}</span><span class="track"><span class="rest" style="width:${(v / c.total) * 100}%"><span class="v">${m(v, 'n')}</span></span></span></span>`).join('');
    const sign = { rub: '₽', usd: '$', usdt: '₮', btc: icon('btc', 21), eth: icon('eth', 21) };
    const f = future();
    return `
      ${moneyTop('capital', `<span class="asof">Остатки на ${c.balancesAt}</span>`)}
      <div class="past"><button type="button" class="chart" data-soon aria-label="Вся история капитала с 1 августа">${hist}</button></div>
      <section class="now" aria-label="Сейчас">
        ${nowLine(today().short)}
        <div class="body">
          <p class="big mid"><b data-k="total">${m(T)}</b></p>
          <p class="cap-line">${m(c.change.delta, '+')} с ${c.change.since}, это ${c.change.percent}${NB}%</p>
          <div data-k="slice">${nowSlice()}</div>
        </div>
      </section>
      <div class="ahead">
        <div class="ask"><h2 data-k="head">${f.head}</h2>
          <label>по <span class="field"><input type="text" inputmode="numeric" data-k="plan" value="${nf(state.plan)}" aria-label="Сумма в месяц"><span class="cur-sign">${state.cur}</span></span> в месяц без доходов</label></div>
        <div class="chart" data-k="rows">${f.rows}</div>
        <div class="basis"><p class="note">Сумма в месяц: своя или средняя. Полных месяцев пока ${D.spending.average.months}, поэтому 6 и 12 дают одно число.</p>
          <div class="chips" role="group" aria-label="Основа расчёта">${c.runway.basis.map((b, i) => `<button type="button" data-basis="${i}" aria-pressed="${i === state.basis}">${b}</button>`).join('')}</div></div>
      </div>
      <section class="calm">
        <h2>Из чего состоит</h2>
        ${c.assets.map((a) => `<div class="row"><span class="disc" data-g="${a.group}">${sign[a.key]}</span><span class="grow">${a.name}<small>${a.amount.replace(/ /g, NB)}</small></span><span class="end"><b>${m(a.sum)}</b><small>${a.share} %</small></span></div>`).join('')}
        <label class="row debt"><span class="disc hollow-disc">${icon('user', 20)}</span><span class="grow">Считать долг вам<small>${m(c.debt)}</small></span><input type="checkbox" role="switch" data-k="debt"${state.debt ? ' checked' : ''} aria-label="Считать долг вам"></label>
        <div class="row prices"><span class="grow"><small>Цены на ${c.pricesAt}</small></span><button type="button" class="btn line-btn" data-soon>${icon('refresh', 18)}Обновить</button></div>
      </section>
      <section class="calm">
        <h2>Счета и кошельки</h2>
        ${c.accounts.map((a) => `<button type="button" class="row" data-soon><span class="grow">${a.name}<small>${a.kind}, ${a.holds.replace(/(\d) (?=[\d₽$UE])/g, `$1${NB}`)}</small></span><b>${m(a.sum)}</b>${icon('right', 20)}</button>`).join('')}
      </section>
      ${bar('wallet')}`;
  };

  const mountCapital = (root) => {
    const c = D.capital; const $ = (k) => root.querySelector(`[data-k="${k}"]`); const inp = $('plan');
    const draw = () => { const f = future(); $('rows').innerHTML = f.rows; $('head').textContent = f.head; $('slice').innerHTML = nowSlice(); $('total').innerHTML = m(total());
      root.querySelectorAll('[data-basis]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.basis === state.basis))); };
    const fit = () => { const d = inp.value.replace(/[^0-9]/g, '').length; inp.style.width = `${Math.max(d, 3) + (inp.value.length - d) * 0.35 + 0.25}ch`; };
    const show = () => { inp.value = nf(state.cur === '$' ? state.plan / usd() : state.plan); fit(); };
    const full = D.spending.months.filter((x) => !x.current); const avg = (n) => { const l = full.slice(-n); return Math.round(sumOf(l, (x) => x.spent) / l.length); };
    inp.addEventListener('input', () => { fit(); const v = +inp.value.replace(/[^\d]/g, ''); if (!v) return; state.plan = state.cur === '$' ? v * usd() : v; state.basis = 0; draw(); });
    inp.addEventListener('blur', show);
    root.querySelectorAll('[data-basis]').forEach((b) => b.addEventListener('click', () => { state.basis = +b.dataset.basis; state.plan = [c.runway.plan, avg(3), avg(6), avg(12)][state.basis]; show(); draw(); }));
    show();
    $('debt').addEventListener('change', (e) => { state.debt = e.target.checked; draw(); });
    return show;
  };

  window.DIRECTIONS = window.DIRECTIONS || {};
  window.DIRECTIONS.c = {
    page: '#ffffff',
    scheme: 'light',
    fonts: 'https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700&display=swap',
    screens: { diary, spending, capital },
    mount(root, screen) {
      let after = () => {};
      if (screen === 'diary') mountDiary(root);
      if (screen === 'spending') mountSpending(root);
      if (screen === 'capital') after = mountCapital(root);
      root.querySelectorAll('[data-cur]').forEach((b) => b.addEventListener('click', () => {
        state.cur = b.dataset.cur;
        root.querySelectorAll('[data-cur]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        root.querySelectorAll('.m').forEach((x) => { x.textContent = moneyText(+x.dataset.v, x.dataset.o); });
        root.querySelectorAll('.cur-sign').forEach((x) => { x.textContent = state.cur; });
        after();
      }));
    },
  };
}

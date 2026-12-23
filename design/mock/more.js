// «Пульт», the second part: «Добавить», the portion, «Разбор трат», «Бюджет», «Статистика». The parts come from pult.js (window.PULT).
{
  const P = window.PULT, D = window.DATA, { NB, N, S, CAT, MEAL, ORDER, TOP, ic, n, n1, m, plural, glue, calm, strip, soon, fold, tray, big, segs, few, unit, brief, nav, moneyTabs, hero, nextMeal, portion, mealSay, lead, above, acts, titled, turn, periods, date, changed, on } = P;
  Object.assign(P.ICON, {
    'search': '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    'minus': '<path d="M5 12h14"/>',
    'scan-barcode': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 7v10"/><path d="M12 7v10"/><path d="M17 7v10"/>',
    'star': '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
    'zap': '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
    'cooking-pot': '<path d="M2 12h20"/><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="m4 8 16-4"/><path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8"/>',
    'package': '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
    'coffee': '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    'arrow-left-right': '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    'circle-question-mark': '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>',
    'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    'dumbbell': '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
    'scale': '<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>',
    'soup': '<path d="M11.248 3c.273.1.808.53.747 1.36-.05.83-.938 1.2-.989 2.02-.06.78.333 1.24.727 1.62"/><path d="M16.252 3c.268.1.794.53.745 1.36-.06.83-.923 1.2-.993 2.02-.05.78.338 1.24.725 1.62"/><path d="M19.5 12 22 6"/><path d="M4 12a1 1 0 0 0-.99 1.133A9 9 0 0 0 12 21a9 9 0 0 0 8.99-7.867A1 1 0 0 0 20 12z"/><path d="M6.252 3c.268.1.794.53.745 1.36-.06.83-.923 1.2-.993 2.02-.05.78.338 1.24.735 1.62"/><path d="M7 21h10"/>',
  });
  const g = (v) => `${n(v)}${NB}г`;
  const IN = { breakfast: ['завтрак', 'в завтрак'], lunch: ['обед', 'в обед'], dinner: ['ужин', 'в ужин'], snack: ['перекус', 'в перекус'] };
  const back = (to, name, acts = '') => `<header class="top back"><button type="button" class="link" data-go="${to}">${ic('chevron-left', '', 22)}${name}</button>${acts ? `<div class="acts">${acts}</div>` : ''}</header>`;

  // ---- «Добавить» -------------------------------------------------------------------------------------------
  const dishes = () => D.usual[S.meal];
  const eat = (d, amount) => ({ name: d.name, amount: `${amount} г`, kcal: Math.round((d.kcal * amount) / 100), p: (d.p * amount) / 100, f: (d.f * amount) / 100, c: (d.c * amount) / 100 });
  const dishBody = (d) => {
    const x = eat(d, S.grams), day = D.diary, left = day.left - x.kcal, meal = day.meals.find((y) => y.key === S.meal), goal = day.target;
    const item = { ...x, p: +n1(x.p).replace(',', '.'), f: +n1(x.f).replace(',', '.'), c: +n1(x.c).replace(',', '.') };
    return `<div class="bju3">${[['protein', 'Белки', x.p], ['fat', 'Жиры', x.f], ['carbs', 'Углеводы', x.c]].map(([k, t, v]) => `<span><b>${n1(v)}${NB}г</b><small><i class="key" style="--c:var(--${k})"></i>${t}</small></span>`).join('')}</div>
      <div class="macro"><p><span>После этого</span><b${left < 0 ? ' class="no"' : ''}>${left < 0 ? `перебор ${n(-left)}` : `останется ${n(left)}`}${NB}ккал</b></p>${segs({ parts: [{ c: 'time', v: day.eaten }, { c: MEAL[S.meal].c, v: x.kcal }], goal, n: Math.round(goal / unit(goal)), grow: true })}</div>
      ${mealSay(S.meal, [...meal.items, x], true)}
      <button type="button" class="wide" data-save='${JSON.stringify({ meal: S.meal, item })}' data-into="${IN[S.meal][1]}" data-go="diary"${x.kcal ? '' : ' disabled'}>Записать ${IN[S.meal][1]}</button>`;
  };
  const add = () => {
    S.meal ??= nextMeal();
    const day = D.diary, by = Object.fromEntries(day.meals.map((x) => [x.key, x]));
    return `<div class="scr">${titled('Добавить', `<span class="w">${D.today.title.toLowerCase()}, </span>${date()}`, `<button type="button" class="icon" ${soon('Другой день')} aria-label="Записать за другой день">${ic('calendar-days', '', 22)}</button>`)}
      <div class="cells pick" role="group" aria-label="Приём пищи">${ORDER.map((k) => `<button type="button" class="cell" data-pick="${k}" aria-pressed="${S.meal === k}">${ic(MEAL[k].i, MEAL[k].c, 18)}<span>${by[k].name}</span></button>`).join('')}</div>
      <div class="find">${ic('search', 'mute', 20)}<input type="search" enterkeyhint="search" autocomplete="off" placeholder="Гречка, яйцо, молоко" aria-label="Поиск продукта"><button type="button" class="icon" ${soon('Сканер')} aria-label="Сканировать штрихкод">${ic('scan-barcode', 'accent', 22)}</button></div>
      <section class="panel cats" aria-label="Обычно на ${IN[S.meal][0]}">${strip(MEAL[S.meal].i, `Обычно на ${IN[S.meal][0]}`, '', '', MEAL[S.meal].c)}
        ${(({ list, kcal }) => `<button type="button" class="row again" data-save='${JSON.stringify({ meal: S.meal, items: list })}' data-into="${IN[S.meal][1]}" data-go="diary" aria-label="Как вчера: ${list.map((y) => y.name).join(', ')}, ${kcal} ккал. Записать ${IN[S.meal][1]}">${ic('plus', 'accent', 18)}<b>Как вчера</b><small data-clip>${list.map((y) => y.name.toLowerCase()).join(', ')}</small><b class="sum">${n(kcal)}</b></button>`)({ list: D.yesterday[S.meal], kcal: D.yesterday[S.meal].reduce((a, y) => a + y.kcal, 0) })}
        ${dishes().map((d, i) => { const open = S.dish === i; return `<div class="cat${open ? ' on' : ''}" style="--c:var(--${MEAL[S.meal].c})"><button type="button" class="row" data-dish="${i}" aria-expanded="${open}"><span class="t"><b>${d.name.replace(/\S+(\s%)?$/, '<span class="nb">$&')}${d.star ? `<i class="fav" role="img" aria-label="в избранном">${ic('star', 'warn', 14)}</i>` : ''}<i class="dn in">${ic('chevron-down', 'dim', 16)}</i></span></b><small>${g(d.g)}</small></span>${open ? '' : `<b class="sum">${eat(d, d.g).kcal}</b>`}</button>
        ${open ? `<div class="dish"><div class="amount"><button type="button" class="pill round" data-step="-10" aria-label="Меньше на 10 г">${ic('minus', '', 20)}</button><label class="box"><input inputmode="numeric" enterkeyhint="done" autocomplete="off" data-grams value="${S.grams}" aria-label="Сколько граммов"><span>г</span></label><button type="button" class="pill round" data-step="10" aria-label="Больше на 10 г">${ic('plus', '', 20)}</button><b class="num" data-kcal></b></div><div data-dishbody>${dishBody(d)}</div></div>` : ''}</div>`; }).join('')}</section>
      <nav class="panel ways" aria-label="Другие способы">${[['zap', 'breakfast', 'Быстрая запись'], ['layers', 'dinner', 'Наборы'], ['cooking-pot', 'lunch', 'Рецепты'], ['package', 'water', 'Мои продукты']].map(([i, c, t]) => `<button type="button" class="row" ${soon(t)}>${ic(i, c, 20)}<span class="t"><b>${t}</b></span></button>`).join('')}</nav>
      ${nav('add')}</div>`;
  };
  on.add = ({ $, $$, again, reveal }) => {
    const list = dishes(), d = list[S.dish];
    $$('[data-pick]').forEach((b) => { b.onclick = () => { S.meal = b.dataset.pick; S.dish = null; again(`[data-pick="${S.meal}"]`); }; });
    $$('[data-dish]').forEach((b) => { b.onclick = () => { const i = +b.dataset.dish; S.dish = S.dish === i ? null : i; if (S.dish !== null) S.grams = list[i].g; again(`[data-dish="${i}"]`); const box = document.querySelector('.cat.on'); if (box) box.dispatchEvent(new CustomEvent('shown')); }; });
    const box = $('.cat.on'); if (box) box.addEventListener('shown', () => reveal(box));
    if (!d) return;
    const field = $('[data-grams]'), draw = () => { $('[data-kcal]').innerHTML = `${n(eat(d, S.grams).kcal)}<small>ккал</small>`; $('[data-dishbody]').innerHTML = dishBody(d); };
    const set = (v) => { S.grams = Math.min(3000, Math.max(0, v)); draw(); };
    $$('[data-step]').forEach((b) => { b.onclick = () => { set(S.grams + +b.dataset.step); field.value = S.grams; }; });
    field.onfocus = () => field.select(); field.oninput = () => set(parseInt(field.value.replace(/\D/g, ''), 10) || 0); field.onkeydown = (e) => { if (e.key === 'Enter') field.blur(); }; field.onblur = () => { field.value = S.grams; };
    draw();
  };

  // ---- the portion for one meal ------------------------------------------------------------------------------
  const RU = { protein: 'Белки', fat: 'Жиры', carbs: 'Углеводы' };
  const portionScreen = () => {
    const x = portion(), s = S.portion, any = Object.values(s.own).some(Boolean), changed = any || s.meals !== 3 || !s.snack;
    const row = (k) => `<div class="macro"><p><span><i class="key" style="--c:var(--${k})"></i>${RU[k]}</span><small>из ${x.norm[k]}${NB}г за день</small><b>${x.meal[k]}${NB}г</b></p>${segs({ parts: [{ c: k, v: x.meal[k] }], goal: x.norm[k] })}${k === 'protein' && x.range ? `<p class="cap">Обычно хватает ${x.from}\u2060–\u2060${x.to}${NB}г, больше тоже усвоится</p>` : ''}</div>`;
    return `<div class="scr">${back('profile', 'Профиль')}
      <div class="title one"><h1>Порция за один раз</h1></div>
      <section class="panel macros large" aria-label="Порция">${Object.keys(RU).map(row).join('')}</section>
      <section class="panel lines">
        <div class="row quiet"><span class="t"><b>Приёмов в день</b></span><div class="seg" role="group" aria-label="Сколько раз в день">${[1, 2, 3].map((k) => `<button type="button" data-meals="${k}" aria-pressed="${s.meals === k}">${k}</button>`).join('')}</div></div>
        <label class="row switch"><span class="t"><b>Перекусываю</b><small>${s.snack ? `половина приёма: Б${NB}${x.small.protein}, Ж${NB}${x.small.fat}, У${NB}${x.small.carbs}${NB}г` : 'всё делится на основные приёмы'}</small></span><input type="checkbox" role="switch" data-snack${s.snack ? ' checked' : ''} aria-label="Перекусываю"><i class="track" aria-hidden="true"></i></label>
        ${fold('t-own', '', '', 'Своя порция', '', `<small>${any ? 'задана' : 'по расчёту'}</small>`)}
        ${tray('t-own', `<div class="owns">${Object.keys(RU).map((k) => `<label><small>${RU[k]}, г</small><input inputmode="numeric" enterkeyhint="done" autocomplete="off" data-mine="${k}" aria-label="${RU[k]} на приём, г" placeholder="${any && s.own[k] ? '' : x.meal[k]}" value="${s.own[k] ?? ''}"></label>`).join('')}</div>${changed ? `<button type="button" class="link" data-reset>${ic('undo-2', '', 18)}Вернуть расчёт</button>` : ''}`)}
        ${fold('t-how', '', '', 'Как посчитано')}
        ${tray('t-how', '<p class="say">Норма за день разделена поровну между приёмами. Предела, после которого еда «не усваивается», исследования не нашли, а белок за весь день важнее порции.</p>')}</section>
      <p class="cap src">Это не медицинский совет: при болезни почек или диабете порцию определяет врач.</p>
      ${nav('profile')}</div>`;
  };
  on.portion = ({ $, $$, again }) => {
    const s = S.portion;
    $$('[data-meals]').forEach((b) => { b.onclick = () => { s.meals = +b.dataset.meals; again(`[data-meals="${s.meals}"]`); }; });
    $('[data-snack]').onchange = (e) => { s.snack = e.target.checked; again('[data-snack]'); };
    $$('[data-mine]').forEach((f) => { f.onchange = () => { const v = parseInt(f.value.replace(/\D/g, ''), 10), k = f.dataset.mine; if (v > 0 && v <= 500) s.own[k] = v; else delete s.own[k]; again(); }; f.onkeydown = (e) => { if (e.key === 'Enter') f.blur(); }; });
    const r = $('[data-reset]'); if (r) r.onclick = () => { S.portion = { meals: 3, snack: true, own: {} }; again(); };
  };

  // ---- «Разбор трат»: design/ideas/spending-review.md. Nothing is red here and nothing scolds. ------------------------------
  const cat = (key, list = D.spending.categories) => list.find((c) => c.key === key);
  const ofReview = () => D.review.categories ?? D.spending.categories; // on the first days of a month it is still about the finished one
  const times = (k) => `${k}${NB}${plural(k, 'раз', 'раза', 'раз')}`;
  // What goes to Claude: the prompt and the sums. No shop, name, account or balance leaves the phone.
  const forClaude = () => {
    const s = D.spending, r = D.review, all = ofReview(), YM = { авг: '2026-08', сен: '2026-09', окт: '2026-10', ноя: '2026-11', дек: '2026-12' }, day = (t) => `2027-01-${t.split(' ')[0].padStart(2, '0')}`;
    const seen = []; const who = (name, kind) => { if (!seen.includes(name)) seen.push(name); return `получатель ${seen.indexOf(name) + 1}${kind ? ` (${kind})` : ''}`; };
    const usual = (c) => r.normal[c.key] ?? r.much.find((x) => x.key === c.key)?.usual ?? 0, word = (c) => (r.months < 2 ? 'не хватает данных' : r.much.some((x) => x.key === c.key) ? 'много' : r.fresh.includes(c.key) ? 'раньше не было' : 'нормально');
    const kind = (x, i) => (i === 0 ? 'Жильё' : 'Связь и подписки');
    return `${window.PROMPT}\n\nСВОДКА ИЗ ТРЕКЕРА, рубли, данные по ${r.until}\n\nМЕСЯЦЫ\nмесяц | потрачено | заработано\n${s.months.map((x) => `${YM[x.name]}${x.current ? ' по 22 число' : ''} | ${x.spent} | ${x.earned}`).join('\n')}\n
КАТЕГОРИИ, ${r.days}\nкатегория | сумма | покупок\n${all.map((c) => `${c.name} | ${c.sum} | ${c.count}`).join('\n')}\n
ОЦЕНКА ТРЕКЕРА, без регулярных\nкатегория | сейчас | обычно за те же дни | оценка\n${all.filter((c) => !['home', 'subs'].includes(c.key)).map((c) => `${c.name} | ${c.sum} | ${usual(c)} | ${word(c)}`).join('\n')}\n${r.little.map((x) => `${x.name} | ${x.now} | ${x.usual} | мало`).join('\n')}\n
РЕГУЛЯРНЫЕ ПЛАТЕЖИ\nполучатель | категория | в месяц | следующий\n${s.recurring.items.map((x, i) => `${who(x.name)} | ${kind(x, i)} | ${x.sum} | ${day(x.next)}`).join('\n')}\n
МЕЛКИЕ ЧАСТЫЕ, каждая до 700\n${r.small.map((x) => `${who(x.name, x.kind)} | ${cat(x.key).name} | ${x.count} | ${x.sum}`).join('\n')}\n
ОБМЕНЫ, этот месяц\nобменяно ${r.exchange.turned}, потеря ${r.exchange.lost}\n\nЛИМИТЫ НА МЕСЯЦ\nвсе траты: ${s.budget.limit}\n\nКОНЕЦ СВОДКИ`;
  };
  const review = () => {
    const s = D.spending, r = D.review, all = ofReview(), few2 = r.months < 2, over = (x) => x.now - x.top, size = 250, row = Math.max(N, ...r.much.map((x) => Math.round(x.now / size))), k = r.much.length, change = r.change ?? s.change, less = change.percent < 0;
    const top = back('spending', 'Траты', turn('Предыдущий месяц', 'Следующий месяц'));
    // Two facts that are true together: the month is cheaper, yet these categories are dearer than ever. One base for both numbers of a category, its dearest month.
    const what = `${k === 1 ? 'одна категория' : `${['', '', 'две', 'три'][k]} категории`} дороже, чем ${r.full ? `в${NB}любом из трёх прошлых месяцев` : `в${NB}те же дни трёх прошлых месяцев`}.`;
    const phrase = `Всего ушло ${changed(change)}. ${less ? `Но ${what}` : what[0].toUpperCase() + what.slice(1)}`;
    const answer = few2 ? '<section class="panel empty none"><p>Сравнивать пока не с чем: нужны два полных месяца с выписками, сейчас есть один. Здесь появится, где вы тратите больше обычного.</p></section>'
      : `<section class="inst" aria-label="Ответ"><div class="read"><div class="main"><span class="lab">Можно было сэкономить около</span><p class="of">${big(r.could)}</p></div></div><p class="phrase">${phrase}</p>
        <div class="panel runs much">${r.much.map((x) => `<button type="button" class="run" ${soon('Операции категории')}><span class="t"><b>${ic(CAT[x.key], `c-${x.key}`, 20)}${cat(x.key, all).name}</b></span><b class="sum">+${m(over(x))}</b>${segs({ parts: [{ c: `c-${x.key}`, v: x.now }], goal: x.top, n: Math.round(x.top / size), grow: true, mark: 'text', total: row, cls: 'open' })}<span class="why2">${m(x.now)}, раньше не больше ${m(x.top)}</span><span class="why2 b">${x.why === 'чаще' ? `Чаще: ${times(x.count)} вместо ${x.was}` : `Дороже: ${m(Math.round(x.now / x.count))} за раз вместо ${n(P.conv(Math.round(x.usual / x.was)))}`}</span></button>`).join('')}</div></section>`;
    const sub = r.subs.map((name) => s.recurring.items.find((x) => x.name === name)).sort((a, c) => c.sum - a.sum), news = sub.filter((x) => x.name === r.raised.name || x.name === r.ask), same = sub.filter((x) => !news.includes(x));
    const line = (icon, color, title, note, sum, attrs = '') => `<button type="button" class="op" ${attrs || soon('Операции')}>${icon ? ic(icon, color, 20) : ''}<span class="t"><b>${title}</b><small>${note}</small></span><b class="sum">${sum}</b></button>`;
    const list = (rows) => `<ul>${rows.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    return `<div class="scr">${top}<div class="title one"><h1>Разбор трат</h1><p>${glue(r.days)}</p></div>
      ${answer}
      <button type="button" class="wide" data-claude aria-expanded="${S.claude}">${ic('copy', 'accent', 20)}Спросить Claude</button>
      ${S.claude ? `<section class="panel" data-sheet>${strip('copy', 'Что будет скопировано', '', '')}<p class="note2">Сначала задание, ниже суммы. Магазины и люди заменены номерами, счетов и остатков здесь нет.</p><pre class="sheet" tabindex="0" aria-label="Текст для Claude">${forClaude().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace('СВОДКА ИЗ ТРЕКЕРА', '<b data-sum>СВОДКА ИЗ ТРЕКЕРА</b>')}</pre><div class="pills"><button type="button" class="pill solid grow" data-copy>${ic('copy', '', 18)}<span>Скопировать</span></button></div></section>` : ''}
      <section class="panel">${strip('coffee', 'Уходит понемногу', '', '', 'c-cafe')}
        ${list([...r.small.map((x) => line(CAT[x.key], `c-${x.key}`, x.name, few2 ? times(x.count) : `${times(x.count)}, обычно ${x.was}`, m(x.sum))), line('arrow-left-right', 'mute', 'Потери на обмене', `${n(r.exchange.percent)}${NB}% от ${m(r.exchange.turned)}`, m(r.exchange.lost))])}</section>
      <section class="panel subs">${strip('repeat', 'Подписки', 'за год', m(r.subsPerYear), 'c-subs')}
        ${list(news.map((x) => line('', '', x.name, x.name === r.raised.name ? `подорожало: ${m(x.sum)} в месяц, было ${n(P.conv(r.raised.was))}` : `${m(x.sum)} в месяц. Ещё пользуетесь?`, m(x.sum * 12), soon('Регулярный платёж'))))}
        ${fold('t-subs', '', '', `Ещё ${same.length} без изменений`, '', m(same.reduce((a, x) => a + x.sum * 12, 0)))}
        ${tray('t-subs', `<ul class="sched">${same.map((x) => `<li><button type="button" ${soon('Регулярный платёж')}><span>${x.name}</span><small>${m(x.sum)} в${NB}месяц</small><b class="sum">${m(x.sum * 12)}</b></button></li>`).join('')}</ul><p class="say after">Жильё и связь отдельно: ${m(r.homePerYear)} в год</p>`)}</section>
      ${few2 ? '' : `<section class="panel">${strip('circle-question-mark', 'Не как обычно', '', '')}
        ${list([...r.little.map((x) => line('dumbbell', 'mute', x.name, `обычно ${m(x.usual)}. Всё записано?`, m(x.now), soon('Записать трату'))), ...r.fresh.map((q) => line(CAT[q], `c-${q}`, cat(q, all).name, 'раньше не было', m(cat(q, all).sum)))])}
        <p class="foot cap">Как обычно: ${Object.keys(r.normal).map((q) => cat(q).name.toLowerCase()).join(', ')}</p></section>`}
      ${nav('money')}</div>`;
  };
  on.review = ({ $, again, reveal }) => {
    $('[data-claude]').onclick = () => { S.claude = !S.claude; again('[data-claude]'); document.querySelector('[data-sheet]')?.dispatchEvent(new CustomEvent('shown')); };
    const sheet = $('[data-sheet]'); if (!sheet) return;
    const pre = sheet.querySelector('.sheet'); pre.scrollTop = pre.querySelector('[data-sum]').getBoundingClientRect().top - pre.getBoundingClientRect().top - 40; // the sums first, the prompt is above them
    sheet.addEventListener('shown', () => reveal(sheet));
    $('[data-copy]').onclick = async (e) => {
      const t = e.currentTarget.querySelector('span');
      try { await navigator.clipboard.writeText(pre.textContent); t.textContent = 'Скопировано, вставьте в чат с Claude'; }
      catch { getSelection().selectAllChildren(pre); t.textContent = 'Текст выделен, скопируйте его'; }
    };
  };

  // ---- «Бюджет» -----------------------------------------------------------------------------------------------
  const budget = () => {
    const s = D.spending, b = s.budget, x = D.budget, over = b.left < 0, days = `ещё ${b.daysLeft}${NB}${plural(b.daysLeft, 'день', 'дня', 'дней')}`;
    const field = (value, name, what) => `<div class="amount"><label class="box"><input inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${n(P.conv(value))}" aria-label="Лимит на месяц: ${name}"><span>${S.cur}</span></label><button type="button" class="pill solid" data-say="Лимит изменён: ${what}" data-back>Сохранить</button><button type="button" class="pill" data-red data-say="Лимит убран: ${what}" data-back>Убрать</button></div>`;
    // One answer in a row: «ещё» or «сверх». What is spent and the limit itself stand in its tray, only a warning stays in sight.
    const limit = (l) => {
      const c = cat(l.key), left = l.limit - c.sum, lack = Math.round(((c.sum / x.day) * x.days - l.limit) / 100) * 100, warn = c.sum && left >= 0 && lack > 0;
      return `<div class="cat" data-k="${l.key}" style="--c:var(--c-${l.key})"><button type="button" class="run" data-open="${l.key}" aria-expanded="false"><span class="t"><b class="nm2">${ic(CAT[l.key], `c-${l.key}`, 20)}<span>${brief(c.name)}</span><i class="dn">${ic('chevron-down', 'dim', 16)}</i></b></span><span class="of2">${left < 0 ? 'сверх' : 'ещё'} <b class="sum${left < 0 ? ' no' : ''}">${m(Math.abs(left))}</b></span>${segs({ parts: [{ c: `c-${l.key}`, v: c.sum }], goal: l.limit })}${warn ? `<small>при таком темпе не хватит около ${m(lack)}</small>` : ''}</button>
        <div class="sub" hidden><p class="say">Потрачено ${m(c.sum)}, лимит:</p>${field(l.limit, c.name, c.name)}</div></div>`;
    };
    return `<div class="scr">${moneyTabs('budget')}<h1 class="vh">Бюджет</h1>
      ${hero('Бюджет месяца', over, `<div class="main${over ? ' end left' : ''}"><p class="lab ends2"><span>${over ? `Сверх лимита ${m(b.limit)}` : 'Осталось'}</span><span class="diff">${over ? days : `${m(b.perDay)} в день, ${days}`}</span></p><p class="of">${over ? big(-b.left).replace('>', '>+') : `${big(b.left)}<span>из ${m(b.limit)}</span>`}</p></div>`,
        segs({ cls: 'tall', parts: [{ c: 'spent', v: s.spent }], goal: b.limit, n: Math.round(b.limit / unit(b.limit)), grow: true }), '', 'hero')}
      <section class="panel cats">${strip('flag', 'Лимиты на категории')}${x.limits.map(limit).join('')}</section>
      <section class="panel lines">${fold('t-limits', 'sliders-horizontal', 'mute', 'Настроить лимиты')}
        ${tray('t-limits', `<p class="say">Лимит на все траты за месяц:</p>${field(b.limit, 'все траты', 'все траты')}${acts([['Ещё категория', soon('Новый лимит')], ['По обычным тратам', 'data-say="Лимиты расставлены по обычным тратам" data-back']])}`)}</section>
      ${nav('money')}</div>`;
  };
  on.budget = ({ $$ }) => { $$('.amount input').forEach((f) => { f.onfocus = () => f.select(); }); };

  // ---- «Статистика» -------------------------------------------------------------------------------------------
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const statTabs = () => `<div class="tabs"><nav class="tablist" aria-label="Статистика">${[['food', 'Питание', 'utensils'], ['weight', 'Вес', 'scale'], ['total', 'Итоги', 'calendar-days']].map(([k, t, i]) => `<button type="button" class="tab" data-stat="${k}"${S.stat === k ? ' aria-current="page"' : ''}>${ic(i, '', 18)}${t}</button>`).join('')}</nav></div>`;
  const dates = (w) => glue(w.name);
  const stateOf = (v, goal) => (v > goal * 1.05 ? 'перебор' : v < goal * 0.9 ? 'недобор' : '');
  const statFood = () => {
    const w = D.stats.weeks[S.statWeek], goal = D.diary.target, tot = w.days.map((d) => sum(d[2])), avg = Math.round(sum(tot) / tot.length), max = Math.max(goal, ...tot), mean = ORDER.map((k, i) => sum(w.days.map((d) => d[2][i])) / tot.length), bal = sum(tot) - goal * tot.length, signed = (v) => `${v > 0 ? '+' : ''}${n(v)}`;
    // Only a day that is not as usual has a word: «перебор», «недобор», «ещё идёт».
    const day = ([d, k, v], i) => { const t = tot[i], say = S.statWeek === 0 && i === w.days.length - 1 ? 'ещё идёт' : stateOf(t, goal), bad = say === 'перебор'; return `<li><button type="button" ${soon('День')} aria-label="${d}, ${k}: ${n(t)} ккал${say ? `, ${say}` : ''}"><span class="dn">${d} <small>${k}</small></span>${segs({ parts: ORDER.map((o, j) => ({ c: MEAL[o].c, v: v[j] })), goal, n: Math.round(goal / 100), grow: true, mark: bad ? 'over' : null, total: Math.round(max / 100) })}<span class="v"><b class="sum">${n(t)}</b>${say ? `<small${bad ? ' class="no"' : ''}>${say}</small>` : ''}</span></button></li>`; };
    return `${titled('Неделя', dates(w), turn('Предыдущая неделя', 'Следующая неделя', S.statWeek ? soon('Неделя') : 'data-sw="1"', `data-sw="-1"${S.statWeek ? '' : ' disabled'}`), 't-weeks')}
      ${periods('t-weeks', ['Неделя', 'Месяц'], `Цель на день ${n(goal)}${NB}ккал: норма вместе с активностью Apple Watch. Баланс за ${tot.length}${NB}${plural(tot.length, 'день', 'дня', 'дней')}: ${signed(bal)}${NB}ккал, это около ${signed(Math.round(bal / 77) / 100)}${NB}кг`)}
      ${hero('Калории за неделю', false, `<div class="main"><p class="lab ends2"><span>В среднем за день, ккал</span>${S.statWeek ? '' : '<span class="diff">сегодня ещё идёт</span>'}</p><p class="of"><b class="big">${n(avg)}</b><span${avg > goal * 1.05 ? ' class="no"' : ''}>из ${n(goal)}</span></p></div>`,
        segs({ cls: 'tall', parts: ORDER.map((k, i) => ({ c: MEAL[k].c, v: mean[i] })), goal, n: Math.round(goal / unit(goal)), grow: true }),
        `<div class="cells">${ORDER.map((k, i) => `<div class="cell" role="img" aria-label="${D.diary.meals.find((x) => x.key === k).name}, в среднем ${n(Math.round(mean[i]))} ккал">${ic(MEAL[k].i, MEAL[k].c, 20)}<b>${n(Math.round(mean[i]))}</b></div>`).join('')}</div>`, 'hero')}
      <section class="panel">${strip('chart-no-axes-column', 'По дням')}<ul class="days">${w.days.map(day).join('')}</ul></section>
      <section class="panel macros" aria-label="Белки, жиры, углеводы в среднем за день">${D.diary.macros.map((x, i) => `<div class="macro"><p><span><i class="key" style="--c:var(--${x.key})"></i>${x.name}</span><span class="of2"><b class="sum">${w.macros[i]}</b> из ${x.target}${NB}г</span></p>${segs({ parts: [{ c: x.key, v: w.macros[i] }], goal: x.target, mark: null })}</div>`).join('')}</section>
      <section class="panel lines">${fold('t-foods', 'soup', 'mute', 'Откуда калории')}
        ${tray('t-foods', `<p class="say">Доля в калориях недели</p><div class="assets">${D.stats.foods.map(([t, v]) => `<div class="row line"><span class="t"><b>${t}</b>${few('time', v)}</span><b class="sum">${v}${NB}%</b></div>`).join('')}</div>`)}</section>`;
  };
  const statWeight = () => {
    const w = D.stats.weight, list = [...w.list].reverse(), v = list.map((x) => x[1]), lo = Math.floor(Math.min(...v) - 0.5), hi = Math.ceil(Math.max(...v)), Y = (k) => (1 - (k - lo) / (hi - lo)) * 100, X = (i) => (i / (list.length - 1)) * 100, b = D.stats.burn, diff = w.now - v[0];
    return `${titled('Месяц', glue('с 23 ноября'), '', 't-span')}
      ${periods('t-span', ['Месяц', '3 месяца', 'Всё время'])}
      <section class="inst hero" aria-label="Вес"><div class="read"><div class="main">${above(`Вес ${glue(w.list[0][0])}`, diff > 0, diff > 0 === w.goal > w.now, `${n1(diff)}${NB}кг за месяц`)}<p class="of"><b class="big">${n(w.now)}</b><span>кг, цель ${n(w.goal)}</span></p></div></div></section>
      <button type="button" class="wide" ${soon('Записать вес')}>${ic('plus', 'accent', 20)}Записать вес</button>
      <section class="panel">${fold('t-pace', 'trending-down', 'mute', 'Тренд и цель', '', `${n(w.trend)}<small>кг</small>`)}
        ${tray('t-pace', `<p class="say">Темп ${n(w.pace)}${NB}кг в неделю, до цели ${n1(w.now - w.goal)}${NB}кг</p><button type="button" class="pill" ${soon('Целевой вес')}>Изменить целевой вес</button>`)}
        <div class="hist kg"><div class="plot">${Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((k) => `<span class="gl" style="top:${Y(k)}%"><i>${k}</i></span>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${v.map((k, i) => `${X(i)},${Y(k)}`).join(' ')}" fill="none" stroke="var(--text)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg><span class="dot" style="left:100%;top:${Y(w.now)}%"></span></div>
          <div class="hx" aria-hidden="true">${[0, 4, 8].map((i) => `<span style="left:${X(i)}%">${list[i][0].replace(' ', NB)}</span>`).join('')}</div></div></section>
      <section class="panel lines">${strip('scale', 'Взвешивания')}${w.list.slice(0, 5).map(([d, k]) => `<button type="button" class="row quiet" ${soon('Взвешивание')}><span class="t"><b>${d.replace(' ', NB)}</b></span><b class="sum">${n(k)}</b></button>`).join('')}<div class="foot"><button type="button" class="link" ${soon('Все взвешивания')}>Все ${w.list.length} ${plural(w.list.length, 'взвешивание', 'взвешивания', 'взвешиваний')}</button></div></section>
      <section class="panel lines">${fold('t-burn', 'calculator', 'mute', 'Настоящий расход', '', `${n(b.real)}<small>ккал</small>`)}
        ${tray('t-burn', `<p class="say">По весу и дневнику за ${b.days} дня. Формула даёт ${n(b.formula)}, разница ${n(b.real - b.formula)}. Норма сама не меняется.</p><button type="button" class="pill" ${soon('Обновить норму')}>Поставить норму по расходу</button>`)}</section>`;
  };
  // The week in one panel. Its answer is the days within the goal, the average stands on «Питание», the weight on «Вес».
  const statTotal = () => {
    const now = S.statWeek === 0, w = D.stats.weeks[S.statWeek], t = D.stats.totals[S.statWeek], goal = D.diary.target, tot = w.days.map((d) => sum(d[2])), k = (word) => tot.filter((v, i) => !(now && i === tot.length - 1) && stateOf(v, goal) === word).length, days = (v) => `${v}${NB}${plural(v, 'день', 'дня', 'дней')}`;
    const line = (icon, color, title, note, val, un) => `<li><div class="op">${ic(icon, color, 20)}<span class="t"><b>${title}</b>${note ? `<small>${note}</small>` : ''}</span><b class="sum">${val}<small>${un}</small></b></div></li>`;
    return `${titled('Неделя', dates(w), turn('Предыдущая неделя', 'Следующая неделя', now ? 'data-sw="1"' : soon('Неделя'), `data-sw="-1"${now ? ' disabled' : ''}`))}
      <section class="inst hero" aria-label="Итог недели"><div class="read"><div class="main"><p class="lab ends2"><span>Калории в норме</span>${now ? '<span class="diff">сегодня ещё идёт</span>' : ''}</p><p class="of"><b class="big">${k('')}</b><span>из ${tot.length}${NB}${plural(tot.length, 'дня', 'дней', 'дней')}</span></p></div></div></section>
      <section class="panel" aria-label="Неделя в числах"><ul>
        ${line('utensils', 'breakfast', 'Калории за день', [['перебор', k('перебор')], ['недобор', k('недобор')]].filter((x) => x[1]).map(([a, v]) => `${a}${NB}${v}`).join(', '), n(Math.round(sum(tot) / tot.length)), 'ккал')}
        ${line('droplet', 'water', 'Вода за день', `норма была ${days(t.waterDays)}`, n(t.waterAvg), 'л')}
        ${line('scale', 'mute', 'Вес, тренд', `${n(t.trendChange)}${NB}кг за неделю`, n(t.trend), 'кг')}
        ${line('book-open-text', 'good', 'Дневник без пропусков', '', D.stats.streak, plural(D.stats.streak, 'день', 'дня', 'дней'))}</ul></section>`;
  };
  const stats = () => `<div class="scr">${statTabs()}${{ food: statFood, weight: statWeight, total: statTotal }[S.stat]()}${nav('stats')}</div>`;
  on.stats = ({ $$, again }) => {
    $$('[data-stat]').forEach((b) => { b.onclick = () => { S.stat = b.dataset.stat; again(`[data-stat="${S.stat}"]`); scrollTo(0, 0); }; });
    $$('[data-sw]').forEach((b) => { b.onclick = () => { S.statWeek = b.dataset.sw === '1' ? 1 : 0; again('[data-sw]:not(:disabled)'); }; });
  };

  Object.assign(window.DIRECTIONS.pult.screens, { add, portion: portionScreen, review, budget, stats });
}

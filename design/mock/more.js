// «Пульт», the second part: «Добавить», the portion, «Разбор трат», «Бюджет», «Статистика». The parts come from pult.js (window.PULT).
{
  const P = window.PULT, D = window.DATA, { NB, N, S, CAT, MEAL, ORDER, TOP, ic, n, n1, m, plural, glue, calm, strip, soon, next, cells, segs, few, unit, shares, brief, keys, nav, moneyTabs, hero, spendRow, nextMeal, portion, mealSay, on } = P;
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
  const arrows = (what, attrs = [soon('Раньше'), soon('Позже')]) => `<button type="button" class="icon" ${attrs[0]} aria-label="${what[0]}">${ic('chevron-left', '', 22)}</button><button type="button" class="icon" ${attrs[1]} aria-label="${what[1]}">${ic('chevron-right', '', 22)}</button>`;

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
    return `<div class="scr"><header class="top"><div><h1>Добавить</h1><p>${D.today.title}, ${D.today.sub.replace(/ (?=\S+$)/, NB)}</p></div><div class="acts"><button type="button" class="icon" ${soon('Другой день')} aria-label="Записать за другой день">${ic('calendar-days', '', 22)}</button></div></header>
      <div class="cells pick" role="group" aria-label="Приём пищи">${ORDER.map((k) => `<button type="button" class="cell" data-pick="${k}" aria-pressed="${S.meal === k}">${ic(MEAL[k].i, MEAL[k].c, 22)}<span>${by[k].name}</span><small>${by[k].kcal ? `${n(by[k].kcal)}<span class="w">${NB}ккал</span>` : 'пусто'}</small></button>`).join('')}</div>
      <div class="find">${ic('search', 'mute', 20)}<input type="search" enterkeyhint="search" autocomplete="off" placeholder="Гречка, яйцо, молоко" aria-label="Поиск продукта"><button type="button" class="icon" ${soon('Сканер')} aria-label="Сканировать штрихкод">${ic('scan-barcode', 'accent', 22)}</button></div>
      <section class="panel cats" aria-label="Обычно на ${IN[S.meal][0]}">${strip(MEAL[S.meal].i, `Обычно на ${IN[S.meal][0]}`, '', '<small>ккал</small>', MEAL[S.meal].c)}
        ${dishes().map((d, i) => { const open = S.dish === i; return `<div class="cat${open ? ' on' : ''}" style="--c:var(--${MEAL[S.meal].c})"><button type="button" class="row" data-dish="${i}" aria-expanded="${open}"><span class="t"><b>${d.name}${d.star ? `<i class="fav" role="img" aria-label="в избранном">${ic('star', 'warn', 14)}</i>` : ''}</b><small>обычно ${g(d.g)}</small></span>${open ? '' : `<b class="sum">${eat(d, d.g).kcal}</b>`}${ic('chevron-down', 'dim', 18)}</button>
        ${open ? `<div class="dish"><div class="amount"><button type="button" class="pill round" data-step="-10" aria-label="Меньше на 10 г">${ic('minus', '', 20)}</button><label class="box"><input inputmode="numeric" enterkeyhint="done" autocomplete="off" data-grams value="${S.grams}" aria-label="Сколько граммов"><span>г</span></label><button type="button" class="pill round" data-step="10" aria-label="Больше на 10 г">${ic('plus', '', 20)}</button><b class="num" data-kcal></b></div><div data-dishbody>${dishBody(d)}</div></div>` : ''}</div>`; }).join('')}</section>
      <nav class="panel ways" aria-label="Другие способы">${[['zap', 'breakfast', 'Быстрая запись', 'только калории'], ['layers', 'dinner', 'Наборы', 'сразу несколько'], ['cooking-pot', 'lunch', 'Рецепты', 'своё блюдо'], ['package', 'water', 'Мои продукты', 'и избранное']].map(([i, c, t, s]) => `<button type="button" class="row" ${soon(t)}>${ic(i, c, 22)}<span class="t"><b>${t}</b><small>${s}</small></span></button>`).join('')}</nav>
      <p class="cap src">Данные о продуктах: Open Food Facts (ODbL), USDA FoodData Central</p>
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
    const note = (k) => (k === 'protein' ? (x.range ? `Обычно хватает ${x.from}\u2060–\u2060${x.to}${NB}г за раз. Это не предел: больше тоже усвоится.` : '') : k === 'carbs' ? 'Для жиров и углеводов предела за раз нет. Это ваша дневная норма, разделённая поровну.' : '');
    return `<div class="scr">${back('profile', 'Профиль')}
      <div class="title"><h1>Порция за один раз</h1><p>Сколько получается на завтрак, обед или ужин</p></div>
      <section class="panel macros large" aria-label="Порция">${Object.keys(RU).map((k) => `<div class="macro"><p><span><i class="key" style="--c:var(--${k})"></i>${RU[k]}</span><small>из ${x.norm[k]}${NB}г за день</small><b>${x.meal[k]}${NB}г</b></p>${segs({ parts: [{ c: k, v: x.meal[k] }], goal: x.norm[k] })}${note(k) ? `<p class="cap">${note(k)}</p>` : ''}</div>`).join('')}</section>
      <section class="panel">${strip('utensils', 'Как вы едите', '', '')}
        <div class="row"><span class="t"><b>Приёмов в день</b></span><div class="seg" role="group" aria-label="Сколько раз в день">${[1, 2, 3].map((k) => `<button type="button" data-meals="${k}" aria-pressed="${s.meals === k}">${k}</button>`).join('')}</div></div>
        <label class="row switch"><span class="t"><b>Перекусываю</b><small>${s.snack ? `половина приёма: Б${NB}${x.small.protein}, Ж${NB}${x.small.fat}, У${NB}${x.small.carbs}${NB}г` : 'всё делится на основные приёмы'}</small></span><input type="checkbox" role="switch" data-snack${s.snack ? ' checked' : ''} aria-label="Перекусываю"><i class="track" aria-hidden="true"></i></label></section>
      <section class="panel">${strip('sliders-horizontal', 'Своя порция', any ? '' : 'пусто: по расчёту', '')}
        <div class="owns">${Object.keys(RU).map((k) => `<label><small>${RU[k]}, г</small><input inputmode="numeric" enterkeyhint="done" autocomplete="off" data-mine="${k}" aria-label="${RU[k]} на приём, г" placeholder="${any && s.own[k] ? '' : x.meal[k]}" value="${s.own[k] ?? ''}"></label>`).join('')}</div>
        ${changed ? `<div class="foot"><button type="button" class="link" data-reset>${ic('undo-2', '', 18)}Вернуть расчёт</button></div>` : ''}</section>
      <p class="cap src">Предела, после которого еда «не усваивается», исследования не нашли, а белок за весь день важнее порции. Это не медицинский совет: при болезни почек или диабете порцию определяет врач.</p>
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
  const cat = (key) => D.spending.categories.find((c) => c.key === key);
  const times = (k) => `${k}${NB}${plural(k, 'раз', 'раза', 'раз')}`;
  // What goes to Claude: the prompt and the sums. No shop, name, account or balance leaves the phone.
  const forClaude = () => {
    const s = D.spending, r = D.review, YM = { авг: '2026-08', сен: '2026-09', окт: '2026-10', ноя: '2026-11', дек: '2026-12' }, day = (t) => `2027-01-${t.split(' ')[0].padStart(2, '0')}`;
    const seen = []; const who = (name, kind) => { if (!seen.includes(name)) seen.push(name); return `получатель ${seen.indexOf(name) + 1}${kind ? ` (${kind})` : ''}`; };
    const usual = (c) => r.normal[c.key] ?? r.much.find((x) => x.key === c.key)?.usual ?? 0, word = (c) => (r.months < 2 ? 'не хватает данных' : r.much.some((x) => x.key === c.key) ? 'много' : r.fresh.includes(c.key) ? 'раньше не было' : 'нормально');
    const kind = (x, i) => (i === 0 ? 'Жильё' : 'Связь и подписки');
    return `${window.PROMPT}\n\nСВОДКА ИЗ ТРЕКЕРА, рубли, данные по 2026-12-22\n\nМЕСЯЦЫ\nмесяц | потрачено | заработано\n${s.months.map((x) => `${YM[x.name]}${x.current ? ' по 22 число' : ''} | ${x.spent} | ${x.earned}`).join('\n')}\n
КАТЕГОРИИ, 1–22 декабря\nкатегория | сумма | покупок\n${s.categories.map((c) => `${c.name} | ${c.sum} | ${c.count}`).join('\n')}\n
ОЦЕНКА ТРЕКЕРА, без регулярных\nкатегория | сейчас | обычно за те же дни | оценка\n${s.categories.filter((c) => !['home', 'subs'].includes(c.key)).map((c) => `${c.name} | ${c.sum} | ${usual(c)} | ${word(c)}`).join('\n')}\n${r.little.map((x) => `${x.name} | ${x.now} | ${x.usual} | мало`).join('\n')}\n
РЕГУЛЯРНЫЕ ПЛАТЕЖИ\nполучатель | категория | в месяц | следующий\n${s.recurring.items.map((x, i) => `${who(x.name)} | ${kind(x, i)} | ${x.sum} | ${day(x.next)}`).join('\n')}\n
МЕЛКИЕ ЧАСТЫЕ, каждая до 700\n${r.small.map((x) => `${who(x.name, x.kind)} | ${cat(x.key).name} | ${x.count} | ${x.sum}`).join('\n')}\n
ОБМЕНЫ, этот месяц\nобменяно ${r.exchange.turned}, потеря ${r.exchange.lost}\n\nЛИМИТЫ НА МЕСЯЦ\nвсе траты: ${s.budget.limit}\n\nКОНЕЦ СВОДКИ`;
  };
  const review = () => {
    const s = D.spending, r = D.review, b = s.budget, few2 = r.months < 2, over = (x) => x.now - x.top, size = 250;
    const top = back('spending', 'Траты', arrows(['Предыдущий месяц', 'Следующий месяц']));
    const answer = few2 ? `<section class="inst" aria-label="Ответ"><div class="read"><div class="main"><span class="lab">Потрачено за ${r.days}</span><b class="big money">${m(s.spent)}</b></div></div></section>
        <section class="panel empty"><p class="alone">Где много, а где мало, пока сказать нельзя. Нужны два полных месяца с выписками, сейчас есть один.</p></section>`
      : `${hero('Можно было не тратить', false, `<div class="main"><span class="lab">Можно было не тратить, до</span><b class="big money">${m(r.could)}</b></div>`, segs({ cls: 'tall', parts: r.much.map((x) => ({ c: `c-${x.key}`, v: over(x) })), goal: r.much.reduce((a, x) => a + over(x), 0) }),
        r.much.map((x) => ({ icon: CAT[x.key], color: `c-${x.key}`, value: m(over(x)), name: brief(cat(x.key).name), note: x.why })))}
      <section class="panel">${strip('trending-up', 'Где много', '', '<small>за 1\u2060–\u206022 дек</small>')}
        <div class="runs bare2">${r.much.map((x) => `<button type="button" class="run" ${soon('Операции категории')}><span class="t"><b>${cat(x.key).name}</b><small>обычно ${m(x.usual)}</small></span><b class="sum">${m(x.now)}</b>${segs({ parts: [{ c: `c-${x.key}`, v: x.now }], goal: x.top, n: Math.round(x.top / size), grow: true, mark: 'text', total: N, cls: 'open' })}<span class="why2">${x.why === 'чаще' ? `Чаще: ${times(x.count)} вместо ${x.was}` : `Дороже за раз: ${m(Math.round(x.now / x.count))} вместо ${n(P.conv(Math.round(x.usual / x.was)))}`}</span></button>`).join('')}</div>
        <p class="keys"><span><i class="under"></i>выше самого дорогого месяца из трёх</span></p></section>`;
    const sub = r.subs.map((name) => s.recurring.items.find((x) => x.name === name)).sort((a, c) => c.sum - a.sum), free = b.left;
    const line = (icon, color, title, note, sum, attrs = '') => `<button type="button" class="row line" ${attrs || soon('Операции')}>${ic(icon, color, 22)}<span class="t"><b>${title}</b><small>${note}</small></span><b class="sum">${sum}</b>${next()}</button>`;
    return `<div class="scr">${top}<div class="title"><h1>Разбор трат</h1><p>${few2 ? glue(r.days) : `1\u2060–\u206022${NB}декабря против тех же дней ${r.base}`}</p></div>
      ${answer}
      <section class="panel">${strip('coffee', 'Уходит понемногу', '', '', 'c-cafe')}
        ${r.small.map((x) => line(CAT[x.key], `c-${x.key}`, x.name, `${times(x.count)}, обычно ${x.was}`, m(x.sum))).join('')}
        ${line('arrow-left-right', 'mute', 'Потери на обмене', `обменяли ${m(r.exchange.turned)}, это ${n(r.exchange.percent)}${NB}%`, m(r.exchange.lost))}</section>
      <section class="panel cats">${strip('repeat', 'Подписки', 'за год', m(r.subsPerYear), 'c-subs')}
        ${sub.map((x) => `<button type="button" class="row line" ${soon('Регулярный платёж')}><span class="t"><b>${x.name}</b>${few('c-subs', (x.sum * 12) / 400)}<small>${m(x.sum)} в месяц${x.name === r.raised.name ? `, было ${n(P.conv(r.raised.was))}` : x.name === r.ask ? '. Ещё пользуетесь?' : ''}</small></span><b class="sum">${m(x.sum * 12)}</b>${next()}</button>`).join('')}
        <p class="foot cap">Жильё и связь отдельно: ${m(r.homePerYear)} в год</p></section>
      <section class="panel">${strip('flag', 'До конца месяца', '', '', 'accent')}${line('calendar-clock', 'mute', free > 0 ? `Свободно ${m(b.perDay)} в день` : `Не хватает ${m(-free)}`, `ещё ${b.daysLeft} ${plural(b.daysLeft, 'день', 'дня', 'дней')}, регулярных платежей больше нет`, '', 'data-go="budget"')}</section>
      ${few2 ? '' : `<section class="panel">${strip('circle-question-mark', 'Где мало', '', '')}
        ${r.little.map((x) => line('dumbbell', 'mute', `${x.name}: обычно ${m(x.usual)}`, 'в этот раз ничего. Всё записано?', m(x.now), soon('Записать трату'))).join('')}
        ${r.fresh.map((k) => line(CAT[k], `c-${k}`, cat(k).name, 'в прошлые месяцы не было', m(cat(k).sum))).join('')}
        <p class="foot cap">Как обычно: ${Object.keys(r.normal).map((k) => cat(k).name.toLowerCase()).join(', ')}</p></section>`}
      <button type="button" class="wide" data-claude aria-expanded="${S.claude}">${ic('copy', 'accent', 20)}Разбор трат для Claude</button>
      ${S.claude ? `<section class="panel" data-sheet>${strip('copy', 'Что будет скопировано', '', '')}<p class="note2">Сначала задание, ниже суммы. Магазины и люди заменены номерами, счетов и остатков здесь нет.</p><pre class="sheet" tabindex="0" aria-label="Текст для Claude">${forClaude().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace('СВОДКА ИЗ ТРЕКЕРА', '<b data-sum>СВОДКА ИЗ ТРЕКЕРА</b>')}</pre><div class="pills"><button type="button" class="pill solid grow" data-copy>${ic('copy', '', 18)}<span>Скопировать</span></button></div></section>` : ''}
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
    const limit = (l) => {
      const c = cat(l.key), left = l.limit - c.sum, will = Math.round((c.sum / x.day) * x.days / 100) * 100, warn = left >= 0 && will > l.limit;
      return `<div class="cat" data-k="${l.key}" style="--c:var(--c-${l.key})"><button type="button" class="row lim" data-open="${l.key}" aria-expanded="false">${ic(CAT[l.key], `c-${l.key}`, 22)}<span class="t"><span class="ln"><b>${brief(c.name)}</b><b class="sum${left < 0 ? ' no' : ''}">${left < 0 ? `на ${m(-left)} больше` : `ещё ${m(left)}`}</b></span>${segs({ parts: [{ c: `c-${l.key}`, v: c.sum }], goal: l.limit, n: 36 })}<small>${m(c.sum)} из ${m(l.limit)}${warn ? `, к концу месяца выйдет около ${m(will)}` : ''}</small></span>${ic('chevron-down', 'dim', 18)}</button>
        <div class="sub" hidden><div class="amount"><label class="box"><input inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${n(P.conv(l.limit))}" aria-label="Лимит на месяц: ${c.name}"><span>${S.cur}</span></label><button type="button" class="pill solid" data-say="Лимит изменён: ${c.name}">Сохранить</button><button type="button" class="pill" data-say="Лимит убран: ${c.name}">Убрать</button></div></div></div>`;
    };
    return `<div class="scr">${moneyTabs('budget')}<h1 class="vh">Бюджет</h1>
      ${hero('Бюджет месяца', over, `<div class="main${over ? ' end left' : ''}"><span class="lab">${over ? 'Перерасход за декабрь' : 'Можно ещё потратить'}</span><b class="big money">${over ? '+' : ''}${m(Math.abs(b.left))}</b></div><div class="side end"><span class="lab">${days}</span>${over ? '' : `<b class="mid">${m(b.perDay)}</b><span class="lab">в день</span>`}</div>`,
        `${segs({ cls: 'tall', ...spendRow() })}<p class="ends"><span>потрачено ${m(s.spent)}</span><span>лимит ${m(b.limit)}</span></p>`, [])}
      <button type="button" class="wide" ${soon('Лимит на все траты')}>Изменить лимит месяца</button>
      <section class="panel cats">${strip('flag', 'Лимиты на категории', '', '')}${x.limits.map(limit).join('')}
        <div class="foot"><button type="button" class="link" ${soon('Новый лимит')}>${ic('plus', '', 18)}Добавить лимит</button><button type="button" class="link pad" data-say="Лимиты расставлены по обычным тратам">По обычным тратам</button></div></section>
      <p class="cap src">Данные по ${glue(s.coveredTo)}, впереди ${b.daysLeft} ${plural(b.daysLeft, 'день', 'дня', 'дней')}</p>
      ${nav('money')}</div>`;
  };
  on.budget = ({ $$ }) => { $$('.sub input').forEach((f) => { f.onfocus = () => f.select(); }); };

  // ---- «Статистика» -------------------------------------------------------------------------------------------
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const statTabs = () => `<div class="tabs"><nav class="tablist" aria-label="Статистика">${[['food', 'Питание', 'utensils'], ['weight', 'Вес', 'scale'], ['total', 'Итоги', 'calendar-days']].map(([k, t, i]) => `<button type="button" class="tab" data-stat="${k}"${S.stat === k ? ' aria-current="page"' : ''}>${ic(i, '', 18)}${t}</button>`).join('')}</nav></div><h1 class="vh">Статистика</h1>`;
  const weekBar = (w, seg = '') => `<div class="period"><button type="button" class="icon" data-sw="1" aria-label="Предыдущая неделя"${S.statWeek ? ' disabled' : ''}>${ic('chevron-left', '', 22)}</button><b>${glue(w.name.replace('–', '\u2060–\u2060'))}</b><button type="button" class="icon" data-sw="-1" aria-label="Следующая неделя"${S.statWeek ? '' : ' disabled'}>${ic('chevron-right', '', 22)}</button>${seg}</div>`;
  const statFood = () => {
    const w = D.stats.weeks[S.statWeek], goal = D.diary.target, tot = w.days.map((d) => sum(d[2])), avg = Math.round(sum(tot) / tot.length), diff = goal - avg, per = unit(goal), max = Math.max(goal, ...tot);
    const state = (v, now) => (now ? ['', 'ещё идёт'] : v > goal * 1.1 ? ['no', 'перебор'] : v < goal * 0.9 ? ['', 'недобор'] : ['yes', 'в норме']);
    return `${weekBar(w, `<div class="seg text" role="group" aria-label="Период"><button type="button" aria-pressed="true">Неделя</button><button type="button" aria-pressed="false" ${soon('Месяц')}>Месяц</button></div>`)}
      ${hero('Калории за неделю', false, `<div class="main"><span class="lab">В среднем за день, ккал</span><b class="big">${n(avg)}</b></div><div class="side end"><span class="lab">${diff >= 0 ? 'ниже цели на' : 'выше цели на'}</span><b class="mid">${n(Math.abs(diff))}</b><span class="lab">цель ${n(goal)}</span></div>`,
        segs({ cls: 'tall', parts: ORDER.map((k, i) => ({ c: MEAL[k].c, v: sum(w.days.map((d) => d[2][i])) / tot.length })), goal, n: Math.round(goal / per), grow: true }),
        ORDER.map((k, i) => ({ icon: MEAL[k].i, color: MEAL[k].c, name: D.diary.meals.find((x) => x.key === k).name, value: n(Math.round(sum(w.days.map((d) => d[2][i])) / tot.length)) })))}
      <section class="panel">${strip('chart-no-axes-column', 'По дням', '', '<small>ккал</small>')}<ul class="days">${w.days.map(([d, k, v], i) => { const t = tot[i], [c, say] = state(t, S.statWeek === 0 && i === w.days.length - 1); return `<li><button type="button" ${soon('День')} aria-label="${d}, ${k}: ${n(t)} ккал, ${say}"><span class="dn">${d}<small>${k}</small></span>${segs({ parts: ORDER.map((o, j) => ({ c: MEAL[o].c, v: v[j] })), goal, n: Math.round(goal / 100), grow: true, mark: c === 'no' ? 'over' : null, total: Math.round(max / 100) })}<span class="v"><b>${n(t)}</b><small class="${c}">${say}</small></span></button></li>`; }).join('')}</ul></section>
      <section class="panel macros" aria-label="Белки, жиры, углеводы в среднем">${D.diary.macros.map((x, i) => { const v = w.macros[i], left = x.target - v; return `<div class="macro"><p><span><i class="key" style="--c:var(--${x.key})"></i>${x.name}</span><small>${v} из ${x.target}<span class="w">${NB}г</span></small><b>${left > 0 ? `меньше на ${left}${NB}г` : left ? `больше на ${-left}${NB}г` : 'ровно'}</b></p>${segs({ parts: [{ c: x.key, v }], goal: x.target, mark: null })}</div>`; }).join('')}</section>
      <section class="panel cats">${strip('soup', 'Откуда калории', '', '<small>доля</small>')}${D.stats.foods.map(([t, v]) => `<div class="row line"><span class="t"><b>${t}</b>${few('time', v)}</span><b class="sum">${v}${NB}%</b></div>`).join('')}</section>
      <p class="cap src">Цель дня: норма вместе с активностью Apple Watch</p>`;
  };
  const statWeight = () => {
    const w = D.stats.weight, list = [...w.list].reverse(), v = list.map((x) => x[1]), lo = Math.floor(Math.min(...v) - 0.5), hi = Math.ceil(Math.max(...v)), Y = (k) => (1 - (k - lo) / (hi - lo)) * 100, X = (i) => (i / (list.length - 1)) * 100, b = D.stats.burn;
    return `<div class="period"><b class="lead">С 23${NB}ноября</b><div class="seg text" role="group" aria-label="Период"><button type="button" aria-pressed="true">Месяц</button><button type="button" aria-pressed="false" ${soon('3 месяца')}>3${NB}мес</button><button type="button" aria-pressed="false" ${soon('Всё время')}>Всё</button></div></div>
      <section class="inst" aria-label="Вес"><div class="read"><div class="main"><span class="lab">Вес, ${glue(w.list[0][0])}</span><b class="big">${n(w.now)}<small class="un">кг</small></b></div><div class="side end"><span class="lab">за месяц</span><b class="mid">${n1(w.now - v[0])}${NB}кг</b><span class="lab">план: ${w.plan}</span></div></div></section>
      <button type="button" class="wide" ${soon('Записать вес')}>${ic('plus', 'accent', 20)}Записать вес</button>
      <section class="panel">${strip('trending-down', 'График', '', `${n(w.trend)}<small>кг, тренд</small>`)}
        <div class="hist"><div class="plot">${Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((k) => `<span class="gl" style="top:${Y(k)}%"><i>${k}${NB}кг</i></span>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${v.map((k, i) => `${X(i)},${Y(k)}`).join(' ')}" fill="none" stroke="var(--text)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg><span class="dot" style="left:100%;top:${Y(w.now)}%"></span></div>
          <div class="hx" aria-hidden="true">${[0, 4, 8].map((i) => `<span style="left:${X(i)}%">${list[i][0].replace(' ', NB)}</span>`).join('')}</div></div>
        <dl class="facts top2"><div><dt>Темп</dt><dd>${n(w.pace)}${NB}кг в неделю</dd></div><div><dt>Целевой вес</dt><dd>${n(w.goal)}${NB}кг, осталось ${n1(w.now - w.goal)}</dd></div></dl>
        <div class="foot"><button type="button" class="link" ${soon('Целевой вес')}>Изменить целевой вес</button></div></section>
      <section class="panel">${strip('calculator', 'Настоящий расход', '', `${n(b.real)}<small>ккал</small>`)}<p class="body cap">По весу и дневнику за ${b.days} дня. Формула даёт ${n(b.formula)}, разница ${n(b.real - b.formula)}. Норма сама не меняется.</p><div class="foot"><button type="button" class="link" ${soon('Обновить норму')}>Поставить норму по расходу</button></div></section>
      <section class="panel">${strip('scale', 'Взвешивания', '', String(w.list.length))}${w.list.slice(0, 5).map(([d, k], i) => { const was = w.list[i + 1]?.[1], diff = was ? k - was : 0; return `<button type="button" class="row line slim" ${soon('Взвешивание')}><span class="t"><b>${d.replace(' ', NB)}</b></span><small>${diff ? `${diff > 0 ? '+' : ''}${n1(diff)}` : ''}</small><b class="sum">${n(k)}${NB}кг</b>${next()}</button>`; }).join('')}<div class="foot"><button type="button" class="link" ${soon('Все взвешивания')}>Все взвешивания</button></div></section>`;
  };
  const statTotal = () => {
    const w = D.stats.weeks[1], t = D.stats.totals, goal = D.diary.target, tot = w.days.map((d) => sum(d[2])), avg = Math.round(sum(tot) / 7), good = tot.filter((v) => v <= goal * 1.1 && v >= goal * 0.9).length, more = tot.filter((v) => v > goal * 1.1).length;
    const box = (icon, color, title, val, un, note, row = '') => `<section class="panel tot">${strip(icon, title, '', `${val}<small>${un}</small>`, color)}<div class="body">${row}<p class="cap">${note}</p></div></section>`;
    S.statWeek = 1;
    return `${weekBar(w)}
      ${box('utensils', 'breakfast', 'Калории за день', n(avg), 'ккал', `В норме ${good} ${plural(good, 'день', 'дня', 'дней')} из 7, перебор ${more}`, segs({ parts: ORDER.map((k, i) => ({ c: MEAL[k].c, v: sum(w.days.map((d) => d[2][i])) / 7 })), goal, n: 43, grow: true }))}
      ${box('droplet', 'water', 'Вода за день', n(t.waterAvg), 'л', `Норма 2,25${NB}л была ${t.waterDays} ${plural(t.waterDays, 'день', 'дня', 'дней')} из 7`, segs({ parts: [{ c: 'water', v: t.waterAvg }], goal: 2.25 }))}
      ${box('scale', 'mute', 'Вес', n(D.stats.weight.trend), 'кг', `За неделю ${n(t.trendChange)}${NB}кг, это сглаженный вес`)}
      ${box('book-open-text', 'good', 'Дневник', String(t.streak), 'день', 'Столько дней подряд есть записи')}`;
  };
  const stats = () => `<div class="scr">${statTabs()}${{ food: statFood, weight: statWeight, total: statTotal }[S.stat]()}${nav('stats')}</div>`;
  on.stats = ({ $$, again }) => {
    $$('[data-stat]').forEach((b) => { b.onclick = () => { S.stat = b.dataset.stat; if (S.stat === 'food') S.statWeek = 0; again(`[data-stat="${S.stat}"]`); scrollTo(0, 0); }; });
    $$('[data-sw]').forEach((b) => { b.onclick = () => { S.statWeek = b.dataset.sw === '1' ? 1 : 0; if (S.stat === 'total') S.statWeek = 1; again('[data-sw]:not(:disabled)'); }; });
  };

  Object.assign(window.DIRECTIONS.pult.screens, { add, portion: portionScreen, review, budget, stats });
}

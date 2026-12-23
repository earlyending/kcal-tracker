{
  const $ = (id) => document.getElementById(id);
  const T = window.TEXTS, DIRS = window.DIRECTIONS;
  const SCREENS = [['diary', 'Дневник'], ['spending', 'Траты'], ['capital', 'Капитал']];
  const KEYS = ['a', 'b', 'c'];
  const wide = matchMedia('(min-width: 1000px)');
  const STATES = { morning: 'Дневник утром', evening: 'Дневник вечером', over: 'Дневник при переборе' };
  let dir = 'a', screen = 'diary', state = '';

  // The directions read window.DATA when a screen is drawn, so another hour is the same object with other values
  const DAY = JSON.stringify(window.DATA);
  function setState(name) { const d = JSON.parse(DAY); for (const k of Object.keys(window.DATA)) delete window.DATA[k]; Object.assign(window.DATA, d); if (name) window.applyState(name); }

  // Fonts of the directions
  for (const k of KEYS) if (DIRS[k]?.fonts) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = DIRS[k].fonts; document.head.append(l);
  }

  $('list').innerHTML = KEYS.map((k) => `
    <article>
      <div class="words"><h2>${T[k].name}</h2><p class="idea">${T[k].idea}</p></div>
      <div class="shots">${[...SCREENS, ...Object.entries(STATES).map(([s, n]) => [`diary-${s}`, n])].map(([s, n]) => `<button type="button" data-open="${k}-${s}"><img src="img/${k}-${s}.jpg" alt="${T[k].name}: ${n.toLowerCase()}" loading="lazy"><span>${n}</span></button>`).join('')}</div>
      <div class="words"><dl><div><dt>Чем рискуем</dt><dd>${T[k].risk}</dd></div><div><dt>Какие старые запреты нарушены</dt><dd>${T[k].broke}</dd></div></dl>
      <button class="open" type="button" data-open="${k}-diary">Открыть «${T[k].name}»</button></div>
    </article>`).join('') + `
    <section class="choice words"><h2>Что выбрал бы я</h2>${T.choice.map((p) => `<p>${p}</p>`).join('')}
    <button class="open" type="button" data-open="now-diary">Посмотреть, как сейчас</button></section>`;

  $('dirs').innerHTML = [...KEYS.map((k) => [k, T[k].name]), ['now', 'Как есть']].map(([k, n]) => `<button type="button" data-dir="${k}"><span>${n}</span></button>`).join('');
  $('scr').innerHTML = SCREENS.map(([s, n]) => `<button type="button" data-scr="${s}"><span>${n}</span></button>`).join('');

  function column(k) {
    const box = document.createElement('section');
    const title = document.createElement('h2'); title.textContent = k === 'now' ? 'Как есть' : T[k].name; box.append(title);
    if (k === 'now') {
      const img = new Image(); img.src = `img/now-${screen}.jpg`; img.alt = 'Нынешний вид этого экрана, картинка';
      if (!wide.matches) { const tabs = document.createElement('div'); tabs.className = 'shell-tabs'; tabs.innerHTML = SCREENS.map(([s, n]) => `<button type="button" data-scr="${s}" aria-pressed="${s === screen}"><span>${n}</span></button>`).join(''); box.append(tabs); }
      box.append(img);
      return box;
    }
    const d = DIRS[k], root = document.createElement('div');
    root.className = `dir-${k}`; root.dataset.screen = screen; root.style.colorScheme = d.scheme;
    root.innerHTML = d.screens[screen](); box.append(root);
    queueMicrotask(() => d.mount?.(root, screen));
    return box;
  }

  function show() {
    $('home').hidden = true; $('viewer').hidden = false;
    const now = dir === 'now';
    const list = wide.matches ? (now ? ['now', 'a', 'b', 'c'] : KEYS) : [dir];
    $('stage').replaceChildren(...list.map(column));
    document.body.style.background = wide.matches ? '' : now ? '#09090b' : DIRS[dir].page;
    // «Как сейчас» is a picture: its own buttons do not work, so the screens are switched in the bar
    for (const b of $('dirs').children) b.setAttribute('aria-pressed', String(b.dataset.dir === dir));
    for (const b of $('scr').children) b.setAttribute('aria-pressed', String(b.dataset.scr === screen));
    if (!wide.matches) $('dirs').querySelector('[aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function route() {
    const m = /^#(a|b|c|now)-(diary|spending|capital)(?:-(morning|evening|over))?$/.exec(location.hash);
    if (!m) { $('viewer').hidden = true; $('home').hidden = false; document.body.style.background = ''; $('stage').replaceChildren(); return; }
    [, dir, screen, state = ''] = m; setState(state); show();
  }
  const go = (d, s, st = state) => { const h = `#${d}-${s}${st && d !== 'now' ? '-' + st : ''}`; if (location.hash === h) route(); else location.hash = h; scrollTo(0, 0); };

  let timer, homeY = 0;
  function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 2200); }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open],[data-dir],[data-scr],[data-go],[data-soon],#back'); if (!t) return;
    if (t.id === 'back') { location.hash = ''; requestAnimationFrame(() => scrollTo(0, homeY)); }
    else if (t.dataset.open) { homeY = scrollY; const [d, x, st = ''] = t.dataset.open.split('-'); go(d, x, st); }
    else if (t.dataset.dir) go(t.dataset.dir, screen);
    else if (t.dataset.scr) go(dir, t.dataset.scr);
    else if (t.dataset.go) go(dir, t.dataset.go);
    else { e.preventDefault(); toast('На макете есть только «Дневник», «Траты» и «Капитал»'); }
  });
  addEventListener('hashchange', route);
  wide.addEventListener('change', route);
  route();
}

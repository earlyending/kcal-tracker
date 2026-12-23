// «Пульт»: diary, spending, capital, profile, vitamins. Every length on every screen is one thing: a row of small segments, segs().
// The rules: design/system.md. Icons: lucide (ISC), plus those drawn here (tether, ether and the bottom bar).
{
  let D = window.DATA; // read again before every render: the page switches moments of the day
  window.DIRECTIONS = window.DIRECTIONS || {};

  const ICON = {
    'sunrise': '<path d="M12 3v6"/><path d="M16 17a4 4 0 0 0-8 0"/><path d="m19.07 9.93-1.41 1.41"/><path d="M2 17h2"/><path d="M20 17h2"/><path d="M22 21H2"/><path d="m4.93 9.93 1.41 1.41"/><path d="m9 6 3-3 3 3"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'moon': '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    'apple': '<path d="M12 6.528V3a1 1 0 0 1 1-1"/><path d="M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21"/>',
    'watch': '<path d="M12 10v2.2l1.6 1"/><path d="m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05"/><path d="m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05"/><circle cx="12" cy="12" r="6"/>',
    'droplet': '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7"/>',
    'pill': '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7"/><path d="m8.5 8.5 7 7"/>',
    'house': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'shopping-basket': '<path d="m15 11-1 9"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4"/><path d="M4.5 15.5h15"/><path d="m5 11 4-7"/><path d="m9 11 1 9"/>',
    'utensils': '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7"/>',
    'bus': '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2s-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
    'heart-pulse': '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
    'shirt': '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23"/>',
    'gift': '<path d="M12 7v14"/><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/><rect x="3" y="7" width="18" height="4" rx="1"/>',
    'wifi': '<path d="M12 20h.01"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.859a10 10 0 0 1 14 0"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/>',
    'smartphone': '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
    'repeat': '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    'wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    'credit-card': '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/><path d="M6 14h2"/>',
    'banknote': '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    'piggy-bank': '<path d="M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z"/><path d="M16 10h.01"/><path d="M2 8v1a2 2 0 0 0 2 2h1"/>',
    'snowflake': '<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="m14 20 1.25-2.5L18 18"/><path d="m14 4 1.25 2.5L18 6"/><path d="m17 21-3-6h-4"/><path d="m17 3-3 6 1.5 3"/><path d="M2 12h6.5L10 9"/><path d="m20 10-1.5 2 1.5 2"/><path d="M22 12h-6.5L14 15"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h4"/>',
    'hourglass': '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    'landmark': '<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'undo-2': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'ellipsis': '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chart-no-axes-column': '<path d="M5 21v-6"/><path d="M12 21V3"/><path d="M19 21V9"/>',
    'user-round': '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    'bitcoin': '<path d="M11.767 19.089c4.924.868 6.14-6.025 1.216-6.894m-1.216 6.894L5.86 18.047m5.908 1.042-.347 1.97m1.563-8.864c4.924.869 6.14-6.025 1.215-6.893m-1.215 6.893-3.94-.694m5.155-6.2L8.29 4.26m5.908 1.042.348-1.97M7.48 20.364l3.126-17.727"/>',
    'russian-ruble': '<path d="M4 16h6"/><path d="M7 20V5a1 1 0 0 1 1-1h6a4 4 0 0 1 0 8H4"/>',
    'dollar-sign': '<path d="M12 3v18"/><path d="M17 5H9.5a1 1 0 0 0 0 7h5a1 1 0 0 1 0 7H6"/>',
    'receipt-text': '<path d="M13 16H8"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"/>',
    'layers': '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    'file-up': '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M12 12v6"/><path d="m15 15-3-3-3 3"/>',
    'hand-coins': '<path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="m2 16 6 6"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3"/>',
    'trending-up': '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    'trending-down': '<path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/>',
    'flag': '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    'arrow-down-left': '<path d="M17 7 7 17"/><path d="M17 17H7V7"/>',
    'shapes': '<path d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z"/><rect x="3" y="14" width="7" height="7" rx="1"/><circle cx="17.5" cy="17.5" r="3.5"/>',
    'tether': '<circle cx="12" cy="12" r="10"/><path d="M8 7.5h8"/><path d="M12 7.5v9.5"/><path d="M12 10.6c-3 0-5 .6-5 1.5s2 1.5 5 1.5 5-.6 5-1.5-2-1.5-5-1.5"/>',
    'ether': '<path d="m12 2 6.5 10.2L12 16l-6.5-3.8z"/><path d="m5.5 12.2 6.5-2.9 6.500 2.9"/><path d="M6.500 16 12 22l5.500-6"/>',
    'user-pen': '<path d="M11.5 15H7a4 4 0 0 0-4 4v2"/><path d="M21.378 16.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/><circle cx="10" cy="7" r="4"/>',
    'sliders-horizontal': '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
    'database-backup': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 12a9 3 0 0 0 5 2.69"/><path d="M21 9.3V5"/><path d="M3 5v14a9 3 0 0 0 6.47 2.88"/><path d="M12 12v4h4"/><path d="M13 20a5 5 0 0 0 9-3 4.5 4.5 0 0 0-4.5-4.5c-1.33 0-2.54.54-3.41 1.41L12 16"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'flask-conical': '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>',
    'clipboard-paste': '<path d="M12 14h8"/><path d="M16 4h2a2 2 0 0 1 2 2v2.37"/><path d="m17 17 3-3-3-3"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-.37"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
    'book-open-text': '<path d="M12 5v16"/><path d="M16 13h2"/><path d="M16 9h2"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/><path d="M6 13h2"/><path d="M6 9h2"/>',
    'calendar-days': '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
    'calendar-clock': '<path d="M16 2v3"/><path d="M17 15.5v1.7l1 .625"/><path d="M21 8.936V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.935"/><path d="M3 9h9.873"/><path d="M8 2v3"/><circle cx="17" cy="17" r="5"/>',
    'calculator': '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  };
  const ic = (n, c = '', s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${c ? ` style="color:var(--${c})"` : ''}>${ICON[n]}</svg>`;

  const NB = '\u00a0';
  const nf = new Intl.NumberFormat('ru-RU');
  const n = (v) => nf.format(v).replace(/\s/g, NB).replace('-', '−');
  const n1 = (v) => n(Math.round(v * 10) / 10);
  const RATE = 80; // demo rate: 1 500 $ = 120 000 ₽ in data.js
  const S = { cur: '₽', debt: false, plan: null, basis: 0, ops: 'recent', week: 0, portion: { meals: 3, snack: true, own: {} }, meal: null, dish: null, stat: 'food', statWeek: 0, claude: false };
  const conv = (v) => (S.cur === '₽' ? v : Math.round(v / RATE));
  const m = (v) => `${n(conv(v))}${NB}${S.cur}`;
  const short = (v) => {
    const x = conv(v);
    if (x >= 1e6) return `${n(x / 1e6)}${NB}млн`;
    return S.cur === '₽' && x >= 1000 ? `${n(x / 1000)}${NB}тыс.` : n(x);
  };
  const plural = (k, a, b, c) => { const d = k % 10, h = k % 100; return h > 10 && h < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
  const ops = (k) => `${k}${NB}${plural(k, 'операция', 'операции', 'операций')}`;
  const glue = (s) => s.replace(/ (%|₽|дек|янв|ноября|г|мг|мкг)(?=[\s,.]|$)/g, `${NB}$1`).replace('–', '\u2060–\u2060');
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const plan = () => S.plan ?? D.capital.runway.plan;
  const pc = (v) => +(v * 100).toFixed(3);

  // ---- small parts ----------------------------------------------------------------------------------------
  const strip = (icon, title, note, value, color = '') => `<header class="strip">${ic(icon, color, 20)}<h2>${title}</h2>${note ? `<span class="note">${note}</span>` : ''}${value ? `<b class="ans">${value}</b>` : ''}</header>`;
  const soon = (what) => `data-soon="${what}"`;
  const next = () => ic('chevron-right', 'dim', 18);
  // Equal cells: icon or colour, value, name. Under a row they are its legend.
  const cells = (list) => `<div class="cells">${list.map((x) => { const tag = x.attrs ? 'button type="button"' : 'div'; return `<${tag} class="cell"${x.attrs ? ` ${x.attrs}` : ''}>${x.icon ? ic(x.icon, x.color, 22) : `<i class="key" style="--c:var(--${x.color})"></i>`}${x.value ? `<b>${x.value}</b>` : ''}<span>${x.name}</span>${x.note ? `<small>${x.note}</small>` : ''}</${tag.split(' ')[0]}>`; }).join('')}</div>`;
  // ---- the row of segments ----------------------------------------------------------------------------------
  // One colour is one thing, the colours stand side by side, what is left is dark.
  const N = 45; // a full row
  // Whole segments: the borders between the parts are rounded, so the sum is right and equal parts stand under each other in every row.
  // Whatever exists gets at least one, and while something is left at least one stays dark.
  const count = (parts, goal, n, grow) => {
    const sum = parts.reduce((a, p) => a + p.v, 0), over = sum > goal * 1.0001, per = (over && !grow ? sum : goal) / n;
    let at = 0, end = 0;
    const each = parts.map((p) => { if (p.v <= 0) return 0; at += p.v / per; const from = end; end = Math.max(from + 1, Math.round(at)); return end - from; });
    const lit = over ? (grow ? Math.max(n + 1, end) : n) : sum < goal * 0.9999 ? Math.min(end, n - 1) : n;
    if (end !== lit) each[each.indexOf(Math.max(...each))] += lit - end;
    return { each, lit, upTo: over && !grow ? Math.min(n - 1, Math.round(goal / per)) : n };
  };
  // parts [{ c, v }] against `goal` in `n` segments. `grow`: the goal keeps its n segments and the excess is added; otherwise all fits into n.
  // Every colour keeps its full length; what lies past the goal stands after a small gap with a thin line under it. `mark` is the colour of this line, null means no line. `total` pads a shorter row, so that rows under each other match.
  const segs = ({ parts, goal, n = N, grow = false, mark = 'over', total = 0, cls = '' }) => {
    const { each, upTo, lit } = count(parts, goal, n, grow), colours = parts.flatMap((p, i) => Array(each[i]).fill(p.c));
    return `<span class="segs ${cls}" aria-hidden="true">${Array.from({ length: Math.max(upTo, lit, total) }, (_, i) => { const more = i >= upTo && mark; return `<i${i < lit ? ` class="on${i === upTo ? ' past' : ''}${more ? ' more' : ''}" style="--c:var(--${colours[i]});--i:${i}${more ? `;--m:var(--${mark})` : ''}"` : ''}></i>`; }).join('')}</span>`;
  };
  // A short row in a list: as many segments as this thing has in the large row above it.
  const few = (c, k) => `<span class="segs low few" aria-hidden="true">${`<i class="on" style="--c:var(--${c})"></i>`.repeat(Math.max(1, Math.round(k)))}</span>`;
  // A round amount for one segment, so that a full row has about 40 to 50 of them.
  const unit = (goal) => { for (let p = 1; ; p *= 10) for (const k of [1, 2, 2.5, 5]) if (goal / (p * k) <= 50) return p * k; };
  // Shares in whole percent that make exactly 100: the largest remainders are rounded up.
  const shares = (list) => {
    const all = list.reduce((a, v) => a + v, 0), raw = list.map((v) => (v / all) * 100), out = raw.map(Math.floor), miss = 100 - out.reduce((a, v) => a + v, 0);
    raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, miss).forEach(([, i]) => { out[i] += 1; });
    return out;
  };
  const keys = (list) => `<p class="keys">${list.map(([c, t]) => `<span><i class="key" style="--c:var(--${c})"></i>${t}</span>`).join('')}</p>`;

  // The bottom bar: one set, drawn on a 24 grid. A line icon at rest, the same shape filled when the tab is open.
  const BAR = {
    diary: ['<path d="M12 6.3C10.3 4.9 8.2 4.2 5.2 4.2 4 4.2 3 5.1 3 6.3v10.3c0 1.2.9 2.1 2.1 2.1 3 0 5.2.6 6.9 2 1.7-1.4 3.9-2 6.9-2 1.2 0 2.1-.9 2.1-2.1V6.3c0-1.2-1-2.1-2.2-2.1-3 0-5.1.7-6.8 2.1Z"/><path d="M12 6.3v14.4"/>', '<path class="f" d="M12 6.3C10.3 4.9 8.2 4.2 5.2 4.2 4 4.2 3 5.1 3 6.3v10.3c0 1.2.9 2.1 2.1 2.1 3 0 5.2.6 6.9 2 1.7-1.4 3.9-2 6.9-2 1.2 0 2.1-.9 2.1-2.1V6.3c0-1.2-1-2.1-2.2-2.1-3 0-5.1.7-6.8 2.1Z"/><path class="k" d="M12 7v13"/>'],
    stats: ['<rect x="2.9" y="12.4" width="3.9" height="8.3" rx="1.95"/><rect x="10.05" y="3.3" width="3.9" height="17.4" rx="1.95"/><rect x="17.2" y="8" width="3.9" height="12.7" rx="1.95"/>', '<rect class="f" x="2.9" y="12.4" width="3.9" height="8.3" rx="1.95"/><rect class="f" x="10.05" y="3.3" width="3.9" height="17.4" rx="1.95"/><rect class="f" x="17.2" y="8" width="3.9" height="12.7" rx="1.95"/>'],
    money: ['<circle cx="12" cy="12" r="8.9"/><path d="M10.2 16.8V7.3h2.9a2.7 2.7 0 0 1 0 5.4H8.4M8.4 14.9h4.3"/>', '<circle class="f" cx="12" cy="12" r="8.9"/><path class="k" d="M10.2 16.8V7.3h2.9a2.7 2.7 0 0 1 0 5.4H8.4M8.4 14.9h4.3"/>'],
    profile: ['<circle cx="12" cy="7.2" r="4"/><path d="M4 18.9c.6-2.9 3.7-4.5 8-4.5s7.4 1.6 8 4.5c.2 1-.5 1.8-1.6 1.8H5.6c-1.1 0-1.8-.8-1.6-1.8Z"/>', '<circle class="f" cx="12" cy="7.2" r="4"/><path class="f" d="M4 18.9c.6-2.9 3.7-4.5 8-4.5s7.4 1.6 8 4.5c.2 1-.5 1.8-1.6 1.8H5.6c-1.1 0-1.8-.8-1.6-1.8Z"/>'],
  };
  const nav = (on) => `<nav class="bar" aria-label="Разделы">${[
    ['diary', 'Дневник', 'data-go="diary"'], ['add', 'Добавить', 'data-go="add"'], ['stats', 'Статистика', 'data-go="stats"'], ['money', 'Деньги', 'data-go="spending"'], ['profile', 'Профиль', 'data-go="profile"'],
  ].map(([k, t, a]) => `<button type="button" ${a}${k === on ? ' aria-current="page"' : ''}${k === 'add' ? ' class="add"' : ''}>${k === 'add' ? `<i class="disc">${ic('plus', '', 22)}</i>`
    : `<svg class="ic" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BAR[k][k === on ? 1 : 0]}</svg>`}<span>${t}</span></button>`).join('')}</nav>`;
  // All money tabs share this row. The file button stands between «Капитал» and the currency: a slip opens a harmless menu.
  const moneyTabs = (on) => {
    const f = D.spending.file, other = S.cur === '₽' ? 'долларах' : 'рублях';
    return `<div class="tabs"><nav class="tablist" aria-label="Деньги">${[
      ['spending', 'Траты', 'data-go="spending"', 'receipt-text'], ['budget', 'Бюджет', 'data-go="budget"', 'flag'], ['capital', 'Капитал', 'data-go="capital"', 'landmark'],
    ].map(([k, t, a, i]) => `<button type="button" class="tab"${k === on ? ' aria-current="page"' : ''} ${a}>${ic(i, '', 18)}${t}</button>`).join('')}</nav>
      <button type="button" class="icon file" data-file aria-expanded="false" aria-controls="file" aria-label="Данные за месяц: загрузить файл, инструкция, начало учёта">${ic('file-up', '', 22)}</button>
      <button type="button" class="icon cur" data-cur="${S.cur === '₽' ? '$' : '₽'}" aria-label="Суммы в ${S.cur === '₽' ? 'рублях' : 'долларах'}. Показать в ${other}"><span>${S.cur}</span></button>
      <div class="menu" id="file" hidden><p>Операции по ${glue(f.coveredTo)}, загружены ${glue(f.loaded)}</p>${[
        ['file-up', 'Загрузить файл'], ['clipboard-paste', 'Вставить текст'], ['book-open-text', 'Инструкция для Claude'], ['calendar-clock', 'Начало учёта', `с ${f.start.replace(' ', NB)}`], ['undo-2', 'Отменить последнюю загрузку'],
      ].map(([i, t, note]) => `<button type="button" ${soon(t)}>${ic(i, '', 20)}<span>${t}</span>${note ? `<small>${note}</small>` : ''}</button>`).join('')}</div></div>`;
  };

  // ---- the top block ----------------------------------------------------------------------------------------
  const MEAL = {
    breakfast: { c: 'breakfast', i: 'sunrise' }, lunch: { c: 'lunch', i: 'sun' }, snack: { c: 'snack', i: 'apple' }, dinner: { c: 'dinner', i: 'moon' },
  };
  const ORDER = ['breakfast', 'lunch', 'snack', 'dinner'];
  const CAT = { home: 'house', food: 'shopping-basket', cafe: 'utensils', transport: 'bus', health: 'heart-pulse', clothes: 'shirt', gifts: 'gift', subs: 'wifi' };
  // What to say about a meal without records.
  const words = (k) => { const late = parseInt(D.today.now, 10); return k === 'snack' ? 'по желанию' : late >= { breakfast: 11, lunch: 16, dinner: 24 }[k] ? 'не записан' : 'впереди'; };
  // The answer in large type, under it a panel with the row and the cells that explain its colours.
  const hero = (label, over, numbers, row, list, cls = '') => `<section class="inst ${cls}${over ? ' over' : ''}" aria-label="${label}"><div class="read">${numbers}</div><div class="panel whole">${row}${list.length ? cells(list) : ''}</div></section>`;
  const dayHero = () => {
    const d = D.diary, over = d.left < 0, meals = ORDER.map((k) => d.meals.find((x) => x.key === k));
    return hero('Калории за день', over, `<div class="side"><span class="lab">Съедено</span><b class="mid">${n(d.eaten)}</b><span class="lab">из ${n(d.target)}</span></div>
      <div class="main end"><span class="lab">${over ? 'Перебор, ккал' : 'Осталось, ккал'}</span><b class="big">${over ? '+' : ''}${n(Math.abs(d.left))}</b></div>`,
    segs({ cls: 'tall', parts: meals.map((x) => ({ c: MEAL[x.key].c, v: x.kcal })), goal: d.target, n: Math.round(d.target / unit(d.target)), grow: true }),
    meals.map((x) => { const say = words(x.key), full = x.items.length > 0; return { icon: MEAL[x.key].i, color: MEAL[x.key].c, name: x.name, value: full ? n(x.kcal) : '', note: full ? '' : say === 'впереди' ? say : 'пусто', attrs: full ? `data-jump="m-${x.key}" aria-label="${x.name}, ${x.kcal} ккал. Показать записи"` : `data-go="add" data-meal="${x.key}" aria-label="${x.name}, ${say}. Добавить"` }; }), 'hero');
  };
  // Names for a narrow cell; a name that is not here and does not fit ends with an ellipsis.
  const SHORT = { 'Кафе и рестораны': 'Кафе', 'Доставка еды': 'Доставка', 'Связь и интернет': 'Связь', 'Связь и подписки': 'Связь', 'Здоровье и оптика': 'Здоровье', 'Дом и быт': 'Дом', 'Техника и электроника': 'Техника', 'Развлечения': 'Отдых', 'Путешествия': 'Поездки', 'Образование': 'Учёба', 'Переводы людям': 'Переводы', 'Налоги и госплатежи': 'Налоги', 'Прочие покупки': 'Прочее', 'Без категории': 'Неясно' };
  const brief = (name) => SHORT[name] ?? name;
  // The three largest categories keep their colours, the small ones stand together as one quiet group.
  const TOP = 3;
  const spendParts = () => { const c = D.spending.categories; return [...c.slice(0, TOP).map((x) => ({ c: `c-${x.key}`, v: x.sum })), { c: 'c-rest', v: c.slice(TOP).reduce((a, x) => a + x.sum, 0) }]; };
  const spendRow = () => { const goal = D.spending.budget.limit; return { parts: spendParts(), goal, n: Math.round(goal / unit(goal)), grow: true }; };
  const monthHero = () => {
    const s = D.spending, b = s.budget, over = b.left < 0, days = `ещё ${b.daysLeft}${NB}${plural(b.daysLeft, 'день', 'дня', 'дней')}`, rest = spendParts().at(-1).v, part = shares(s.categories.map((c) => c.sum));
    return hero('Траты за месяц', over, `<div class="main"><span class="lab">Потрачено по ${glue(s.coveredTo)}</span><b class="big money">${m(s.spent)}</b></div>
      <div class="side end"><span class="lab">${over ? 'Перерасход' : 'До лимита'}</span><b class="mid">${over ? '+' : ''}${m(Math.abs(b.left))}</b><span class="lab">${days}</span>${over ? '' : `<span class="lab">по <b>${m(b.perDay)}</b></span>`}</div>`,
    `${segs({ cls: 'tall', ...spendRow() })}<p class="ends"><span>доли от трат</span><span>лимит ${m(b.limit)}</span></p>`,
    [...s.categories.slice(0, TOP).map((c, i) => ({ icon: CAT[c.key], color: `c-${c.key}`, name: brief(c.name), value: `${part[i]}${NB}%`, attrs: `data-show="${c.key}" aria-label="${c.name}, ${part[i]} % трат. Показать операции"` })),
      { icon: 'ellipsis', color: 'c-rest', name: 'Другое', value: `${part.slice(TOP).reduce((a, v) => a + v, 0)}${NB}%`, attrs: `data-jump="c-${s.categories[TOP].key}" aria-label="Другое, ${m(rest)}. Показать эти категории"` }]);
  };

  // ---- diary ----------------------------------------------------------------------------------------------
  // The meal that comes next by the clock: the first empty main meal from this hour on, otherwise a snack.
  const nextMeal = () => {
    const h = parseInt(D.today.now, 10), from = h < 11 ? 0 : h < 16 ? 1 : 2;
    const main = ['breakfast', 'lunch', 'dinner'].slice(from).find((k) => !D.diary.meals.find((x) => x.key === k).items.length);
    return h >= 4 && main ? main : 'snack';
  };
  // One colour for each of the three, everywhere. The words say what is left; past the goal they say if that is fine.
  // More protein is fine; fat and carbs are fine up to 5 % over.
  const macro = (x) => {
    const eaten = Math.round(x.eaten), left = x.target - eaten, fine = left <= 0 && (x.key === 'protein' || -left <= x.target * 0.05);
    const say = left > 0 ? `<b>ещё ${left}${NB}г</b>` : fine ? `<b class="yes">${ic('check', '', 18)}норма есть${left ? `, +${-left}${NB}г` : ''}</b>` : `<b class="no">на ${-left}${NB}г больше</b>`;
    return `<div class="macro"><p><span><i class="key" style="--c:var(--${x.key})"></i>${x.name}</span><small>${eaten} из ${x.target}<span class="w">${NB}г</span></small>${say}</p>${segs({ parts: [{ c: x.key, v: eaten }], goal: x.target, mark: fine ? null : 'over' })}</div>`;
  };
  // ---- the portion for one meal: design/ideas/portion.md. An even share of the day; for protein also the range from the studies -------------
  const round5 = (v) => Math.max(5, Math.round(v / 5) * 5);
  const portion = () => {
    const { meals, snack, own } = S.portion, p = D.profile, norm = Object.fromEntries(D.diary.macros.map((x) => [x.key, x.target])), parts = meals + (snack ? 0.5 : 0);
    const w = Math.min(p.weight, 30 * (p.height / 100) ** 2), from = round5(Math.min(norm.protein, 0.25 * w)), to = round5(Math.min(norm.protein, Math.max(0.55 * w, norm.protein / parts)));
    const meal = {}, small = {};
    for (const k of Object.keys(norm)) { meal[k] = own[k] || round5(k === 'protein' ? Math.max(norm[k] / parts, from) : norm[k] / parts); small[k] = own[k] ? Math.round(own[k] / 2) : round5(norm[k] / parts / 2); }
    return { norm, meal, small, from, to, range: !own.protein && from < to };
  };
  // One quiet line about a meal. It never says «too much»: no limit was found. `adding`: the same meal with the dish that is being chosen.
  const mealSay = (key, items, adding = false) => {
    const P = portion(), snack = key === 'snack', g = (k) => Math.round(items.reduce((a, x) => a + x[k], 0)), p = g('p'), out = [], own = S.portion.own.protein, done = D.diary.macros[0].eaten >= P.norm.protein;
    const head = `${adding ? 'С этим белка будет' : 'Белка'} ${p}${NB}г`;
    if (p >= 5) out.push(snack ? head
      : own ? (Math.abs(p - own) <= own * 0.25 ? `${head}: ваша порция` : `${head}, ваша порция ${own}${NB}г`)
      : p < P.from ? (done ? head : `${head}, хорошая порция от ${P.from}${NB}г`)
      : p <= P.to ? `${head}: хорошая порция` : `${head}, хорошая порция ${P.from}\u2060–\u2060${P.to}${NB}г. Можно и больше, усвоится`);
    for (const [k, l, t, least] of [['fat', 'f', 'Жиров', 10], ['carbs', 'c', 'Углеводов', 30]]) { const v = g(l), even = (snack ? P.small : P.meal)[k]; if (v > even * 1.5 && v - even >= least) out.push(`${t} ${v}${NB}г, ровная доля дня ${even}${NB}г`); }
    return out.length ? `<p class="say">${out.join('. ')}</p>` : '';
  };
  const diary = () => {
    const d = D.diary, over = d.left < 0;
    const meals = ORDER.map((k) => d.meals.find((x) => x.key === k)), by = Object.fromEntries(meals.map((x) => [x.key, x]));
    const now = nextMeal();
    const item = (it) => `<button type="button" class="food" ${soon('Запись')}><span class="nm">${it.name}</span><b class="kc">${it.kcal}</b>
      <span class="am">${it.amount.replace(/ (?=\S+$)/, NB)}</span>${[['protein', 'Б', it.p], ['fat', 'Ж', it.f], ['carbs', 'У', it.c]].map(([k, l, v]) => `<span class="bju"><i style="color:var(--${k})">${l}</i>${n1(v)}</span>`).join('')}</button>`;
    const menu = (x) => `<button type="button" class="icon" ${soon('Меню приёма пищи')} aria-label="${x.name}: повторить вчера, скопировать, сохранить как набор, очистить">${ic('ellipsis')}</button>`;
    const full = (x) => `<section class="panel meal" data-at="m-${x.key}">${strip(MEAL[x.key].i, x.name, x.time, `${x.kcal}<small>ккал</small>`, MEAL[x.key].c)}
        ${x.items.map(item).join('')}${mealSay(x.key, x.items)}
        <div class="foot"><button type="button" class="link" data-go="add" data-meal="${x.key}">${ic('plus', '', 18)}Добавить</button>${menu(x)}</div></section>`;
    const room = over || !d.left ? 'Цель на сегодня уже набрана'
      : { breakfast: `Впереди весь день: <b>${n(d.left)}${NB}ккал</b>`, lunch: `До конца дня остаётся <b>${n(d.left)}${NB}ккал</b>`, dinner: `На ужин остаётся <b>${n(d.left)}${NB}ккал</b>`, snack: `Можно ещё <b>${n(d.left)}${NB}ккал</b>` }[now];
    const first = (x) => `<section class="panel empty">${strip(MEAL[x.key].i, x.name, 'пока пусто', '', MEAL[x.key].c)}
        <p>${room}</p>
        <div class="pills"><button type="button" class="pill solid" data-go="add" data-meal="${x.key}">${ic('plus', '', 18)}Добавить</button><button type="button" class="pill" ${soon('Повторить вчера')}>Как вчера</button><button type="button" class="pill" ${soon('Наборы')}>Набор</button></div></section>`;
    const small = (x) => `<div class="row bare">${ic(MEAL[x.key].i, MEAL[x.key].c, 22)}<span class="t"><b>${x.name}</b><small>${words(x.key)}</small></span>${menu(x)}<button type="button" class="icon plus" data-go="add" data-meal="${x.key}" aria-label="${x.name}: добавить">${ic('plus', '', 20)}</button></div>`;
    // Empty meals that are not next stand together, one line each.
    const rest = meals.filter((x) => !x.items.length && (x.key !== now || now === 'snack')), kcal = d.activity.kcal;
    return `<div class="scr">
      <header class="top"><div><h1>${D.today.title}</h1><p>${D.today.sub}</p></div>
        <div class="acts"><button type="button" class="icon" ${soon('Вчера')} aria-label="Предыдущий день">${ic('chevron-left', '', 22)}</button><button type="button" class="icon" ${soon('Завтра')} aria-label="Следующий день">${ic('chevron-right', '', 22)}</button><button type="button" class="icon" ${soon('Меню дня')} aria-label="Меню дня">${ic('ellipsis', '', 22)}</button></div></header>
      ${dayHero()}
      <button type="button" class="wide" data-go="add" data-meal="${now}">${ic('plus', 'accent', 20)}Записать ${by[now].name.toLowerCase()}</button>
      <section class="panel macros" aria-label="Белки, жиры, углеводы">${d.macros.map(macro).join('')}</section>
      <section class="panel water">${strip('droplet', 'Вода', '', `<span data-water></span><small>мл</small>`, 'water')}
        <div class="vessel" data-vessel><span class="sea" aria-hidden="true">${['back', 'front'].map((x) => `<svg class="${x}" viewBox="0 0 400 12" preserveAspectRatio="none"><path d="M0 6C25 0 75 0 100 6S175 12 200 6S275 0 300 6S375 12 400 6V12H0Z"/></svg>`).join('')}</span>
        <div class="line"><p data-norm aria-live="polite"></p><button type="button" class="pill undo" data-undo>${ic('undo-2', '', 20)}</button></div>
        <div class="ctl"><button type="button" class="pill drink" data-w="250" aria-label="Добавить 250 мл воды">${ic('plus', '', 18)}250</button><button type="button" class="pill" data-own aria-expanded="false">Своё</button></div>
        <form class="own" hidden novalidate><label><span class="vh">Сколько воды, мл</span><input inputmode="numeric" placeholder="например, 330" autocomplete="off" aria-describedby="own-err"></label><button class="pill drink">Добавить</button><p class="err" id="own-err" role="alert" hidden>${ic('info', '', 18)}Введите от 1 до 3${NB}000 мл</p></form></div></section>
      ${meals.filter((x) => x.items.length).map(full).join('')}
      ${by[now].items.length || now === 'snack' ? '' : first(by[now])}
      ${rest.length ? `<section class="panel empty">${rest.map(small).join('')}</section>` : ''}
      <section class="panel"><button type="button" class="row quiet" ${soon('Apple Watch и Здоровье')}>${ic('watch', 'move', 22)}<span class="t"><b>Активность</b><small>${kcal ? 'уже в цели дня' : 'с часов пока пусто'}</small></span>${kcal ? `<b class="sum">${kcal}<small>ккал</small></b>` : ''}${next()}</button></section>
      ${nav('diary')}</div>`;
  };

  // ---- spending -------------------------------------------------------------------------------------------
  const catOf = (name) => D.spending.categories.find((c) => c.name === name).key;
  const opRow = (o, withCat = true) => `<li><button type="button" class="op" ${soon('Операция')}>${withCat ? ic(CAT[catOf(o.category)], `c-${catOf(o.category)}`, 22) : ''}<span class="t"><b>${o.name}</b><small>${withCat ? `${o.category}, ` : ''}${o.date.replace(' ', NB)}</small></span><b class="sum">${m(o.sum)}</b>${next()}</button></li>`;
  // The money block that used to stand in «Статистика → Итоги», among food and weight.
  const week = () => {
    const all = D.spending.weeks, i = Math.min(S.week, all.length - 1), x = all[i];
    return `${strip('calendar-days', i ? `${x.from}${NB}\u2060–\u2060${NB}${glue(x.to)}` : 'Эта неделя', '', `<span class="arrows"><button type="button" class="icon" data-week="1" aria-label="Предыдущая неделя"${i === all.length - 1 ? ' disabled' : ''}>${ic('chevron-left', '', 20)}</button><button type="button" class="icon" data-week="-1" aria-label="Следующая неделя"${i ? '' : ' disabled'}>${ic('chevron-right', '', 20)}</button></span>`)}
      <div class="body wk"><b class="num">${m(x.spent)}</b><p class="cap">${x.before ? `неделей раньше <b>${m(x.before)}</b>` : `данные по ${glue(x.coveredTo)}`}</p><p class="cap">из них продукты и кафе <b>${m(x.food)}</b></p></div>`;
  };
  const spending = () => {
    const s = D.spending;
    // One segment is the same sum here and in the large row; a very large first category is squeezed to fit its line.
    const row = spendRow(), size = row.goal / row.n, k = Math.min(1, 19 / (s.categories[0].sum / size)), large = count(row.parts, row.goal, row.n, true).each, part = shares(s.categories.map((c) => c.sum));
    const [pay, then] = s.recurring.items, less = s.change.percent < 0;
    const top = Math.max(...s.months.map((x) => Math.max(x.spent, x.earned)));
    // A month is as long as what came in: spent, then what stayed. Spent more than came in: a gap and red.
    const monthRow = (t, x, attrs) => { const tag = attrs ? 'button' : 'div'; return `<${tag} class="run"${attrs ? ` type="button" ${attrs}` : ''}><span class="t"><b>${t}</b><small>заработано ${m(x.earned)}</small></span><b class="sum">${m(x.spent)}</b>${segs(x.spent > x.earned
      ? { parts: [{ c: 'spent', v: x.spent }], goal: x.earned, n: Math.round((x.spent / top) * N), total: N, cls: 'open' } : { parts: [{ c: 'spent', v: x.spent }, { c: 'good', v: x.earned - x.spent }], goal: top, cls: 'open' })}</${tag}>`; };
    const all = [...s.recent, ...s.largest].filter((o, i, a) => a.findIndex((x) => x.name === o.name && x.date === o.date) === i);
    const cat = (c, i) => {
      const list = all.filter((o) => o.category === c.name);
      return `<div class="cat" data-k="${c.key}" data-at="c-${c.key}" style="--c:var(--c-${c.key})"><button type="button" class="row" data-open="${c.key}" aria-expanded="false">${ic(CAT[c.key], `c-${c.key}`, 22)}<span class="t"><b>${c.name}</b>${few(`c-${c.key}`, (i < TOP ? large[i] : c.sum / size) * k)}</span><span class="v"><b class="sum">${m(c.sum)}</b><small>${part[i]}${NB}%<span class="w">, ${ops(c.count)}</span></small></span>${ic('chevron-down', 'dim', 18)}</button>
        <div class="sub" hidden><ul>${list.map((o) => opRow(o, false)).join('') || '<li class="op"><span class="t"><small>Операции этой категории откроются списком</small></span></li>'}</ul>${c.count > list.length ? `<button type="button" class="link" ${soon('Операции')}>Все ${ops(c.count)}</button>` : ''}</div></div>`;
    };
    return `<div class="scr">${moneyTabs('spending')}<h1 class="vh">Траты</h1>
      <div class="period"><button type="button" class="icon" ${soon('Предыдущий месяц')} aria-label="Предыдущий месяц">${ic('chevron-left', '', 22)}</button><b><span class="full">${s.period}</span><span class="cut">Дек 2026</span></b><button type="button" class="icon" ${soon('Следующий месяц')} aria-label="Следующий месяц">${ic('chevron-right', '', 22)}</button>
        <div class="seg text" role="group" aria-label="Период"><button type="button" aria-pressed="true">Месяц</button><button type="button" aria-pressed="false" ${soon('Год')}>Год</button><button type="button" aria-pressed="false" ${soon('Всё время')} aria-label="Всё время">Всё</button></div></div>
      ${monthHero()}
      <section class="panel" aria-label="Сравнение"><p class="delta${less ? '' : ' warn'}">${ic(less ? 'trending-down' : 'trending-up', less ? 'good' : 'warn', 22)}<span>${glue(s.change.text.replace(/^н/, 'Н'))}<small>обычно <b>${m(s.average.spent)}</b> за месяц</small></span></p>
        <button type="button" class="row line" data-go="review">${ic('search', 'accent', 22)}<span class="t"><b>Разбор трат</b><small>где можно было потратить меньше</small></span>${next()}</button></section>
      <button type="button" class="wide" ${soon('Записать трату или доход')}>${ic('plus', 'accent', 20)}Записать трату или доход</button>
      <div class="two">
        <section class="panel">${strip('arrow-down-left', 'Заработано', '', '', 'good')}<div class="body"><b class="num">${m(s.earned)}</b><p class="cap">разница <b>+${m(s.net)}</b></p><p class="cap">сбережения <b>${s.savings}${NB}%</b></p></div></section>
        <button type="button" class="panel" data-jump="regular" aria-label="Следующий платёж ${pay.next}: ${pay.name}, ${m(pay.sum)}. Показать все">${strip('repeat', 'Платёж', '', pay.next.replace(' ', NB), 'c-subs').replace(/h2/g, 'b')}<span class="body"><b class="num">${m(pay.sum)}</b><span class="cap">${pay.name}</span><span class="cap">потом ${then.next.replace(' ', NB)}, ${m(then.sum)}</span></span></button>
      </div>
      <section class="panel cats" data-at="cats">${strip('shapes', 'Категории', '', '<small>доля от трат</small>')}${s.categories.map(cat).join('')}</section>
      <section class="panel" data-weekbox aria-label="Траты за неделю">${week()}</section>
      <section class="panel">${strip('receipt-text', 'Операции', '', String(s.opsCount))}
        <div class="pills tight" role="group" aria-label="Какие операции показать"><button type="button" class="pill" data-ops="recent" aria-pressed="${S.ops === 'recent'}">Последние</button><button type="button" class="pill" data-ops="largest" aria-pressed="${S.ops === 'largest'}">Самые крупные</button></div>
        <ul data-oplist>${s[S.ops].map((o) => opRow(o)).join('')}</ul>
        <div class="foot"><button type="button" class="link" ${soon('Все операции')}>Все ${ops(s.opsCount)}</button></div></section>
      <section class="panel" data-at="regular">${strip('repeat', 'Регулярные', 'в месяц', m(s.recurring.perMonth), 'c-subs')}
        <ul class="sched">${s.recurring.items.map((x) => `<li><button type="button" ${soon('Регулярный платёж')}><span class="day">${x.next.replace(' ', NB)}</span><span>${x.name}</span><b class="sum">${m(x.sum)}</b>${next()}</button></li>`).join('')}</ul>
        <p class="foot cap">За год выйдет ${m(s.recurring.perYear)}</p></section>
      <section class="panel">${strip('chart-no-axes-column', 'По месяцам', '', '<small>потрачено</small>')}
        <div class="runs">${[...s.months].reverse().map((x) => { const name = NAMES[SH.indexOf(x.name)]; return monthRow(name, x, `${soon('Месяц')} aria-label="${name}: потрачено ${m(x.spent)}, заработано ${m(x.earned)}. Открыть этот месяц"`); }).join('')}
        ${monthRow(`В среднем за ${s.average.months}${NB}месяца`, s.average)}</div>
        ${keys([['spent', 'Потрачено'], ['good', 'Не потрачено']])}</section>
      <section class="panel">${strip('arrow-down-left', 'Доходы', '', `<small>${s.income.length} ${plural(s.income.length, 'поступление', 'поступления', 'поступлений')}</small>`, 'good')}<ul>${s.income.map((x) => `<li><button type="button" class="op" ${soon('Операция')}>${ic(x.name === 'Зарплата' ? 'banknote' : 'hand-coins', 'good', 22)}<span class="t"><b>${x.name}</b><small>${x.share}${NB}%, ${x.date.replace(' ', NB)}</small></span><b class="sum">${m(x.sum)}</b>${next()}</button></li>`).join('')}</ul></section>
      ${nav('money')}</div>`;
  };

  // ---- capital --------------------------------------------------------------------------------------------
  const AST = { rub: 'russian-ruble', usd: 'dollar-sign', usdt: 'tether', btc: 'bitcoin', eth: 'ether' };
  const ACC = [['piggy-bank', 'a-rub'], ['smartphone', 'a-usdt'], ['snowflake', 'a-btc'], ['credit-card', 'a-rub'], ['banknote', 'a-usd']];
  const life = (k) => {
    if (k < 12) return `${n(Math.floor(k * 10) / 10)}${NB}месяца`;
    const y = Math.floor(k / 12), r = Math.floor(k % 12);
    return `${y}${NB}${plural(y, 'год', 'года', 'лет')}${r ? `${NB}${r}${NB}мес` : ''}`;
  };
  const GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const SH = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const GROUP = { fiat: ['a-rub', 'russian-ruble'], stable: ['a-usdt', 'tether'], crypto: ['a-btc', 'bitcoin'] };
  const past = () => D.spending.months.filter((x) => !x.current);
  const mean = (k) => { const list = past().slice(-k); return list.reduce((a, x) => a + x.spent, 0) / list.length; };
  const enough = () => { const c = D.capital; return life((c.total + (S.debt ? c.debt : 0)) / (S.basis ? mean(S.basis) : plan())); };
  // Four rows on one axis of months. Dark is the time the money does not reach.
  const runway = () => {
    const c = D.capital, per = S.basis ? mean(S.basis) : plan(), g = Object.fromEntries(c.groups.map((x) => [x.key, x.sum]));
    const lives = [1, 0.7, 0.5, 0].map((k) => [(g.fiat + (S.debt ? c.debt : 0)) / per, g.stable / per, (g.crypto * k) / per]), sum = (a) => a.reduce((x, y) => x + y, 0);
    const each = Math.max(1, Math.ceil(sum(lives[0]) / 5)), max = each * 5, when = (k) => { const t = 11 + k; return [t % 12, 2026 + Math.floor(t / 12)]; };
    return `${c.runway.rows.map((x, i) => {
      const [mo, y] = when(Math.floor(sum(lives[i])));
      return `<div class="run"><span class="t"><b>${x.name.replace(' %', `${NB}%`)}</b><small>до ${GEN[mo]} ${y}</small></span><b class="sum">${life(sum(lives[i]))}</b>${segs({ parts: lives[i].map((v, k) => ({ c: Object.values(GROUP)[k][0], v })), goal: max })}</div>`;
    }).join('')}
      <div class="runax" aria-hidden="true">${[1, 2, 3, 4].map((k) => { const [mo, y] = when(k * each); return `<span style="left:${k * 20}%">${each >= 12 ? y : `${SH[mo]}${mo < each ? `${NB}${y}` : ''}`}</span>`; }).join('')}</div>`;
  };
  const capital = () => {
    const c = D.capital;
    const total = c.total + (S.debt ? c.debt : 0);
    const by = Object.fromEntries(c.assets.map((a) => [a.key, a])), size = total / N; // one segment is the same sum in the large row and in the list
    const order = ['rub', 'usd', 'usdt', 'btc', 'eth'].map((k) => by[k]);
    const groups = c.groups.map((g) => ({ ...g, sum: g.sum + (g.key === 'fiat' && S.debt ? c.debt : 0) }));
    const gs = shares(groups.map((g) => g.sum)), as = shares(order.map((a) => a.sum + (a.key === 'rub' && S.debt ? c.debt : 0)));
    const basis = c.runway.basis.filter((k) => k <= past().length); // a period longer than the data would only repeat a shorter one
    const h = c.history.map(([d, v]) => [new Date(d + 'T12:00').getTime(), v]);
    const x0 = h[0][0], x1 = h[h.length - 1][0], y0 = 1000000, y1 = 1300000;
    const X = (t) => ((t - x0) / (x1 - x0)) * 100, Y = (v) => (1 - (v - y0) / (y1 - y0)) * 100;
    const line = h.map(([t, v]) => `${X(t).toFixed(2)},${Y(v).toFixed(2)}`).join(' ');
    return `<div class="scr">${moneyTabs('capital')}<h1 class="vh">Капитал</h1>
      ${hero('Капитал', false, `<div class="main"><span class="lab">Капитал, остатки на ${glue(c.balancesAt)}</span><b class="big cap-sum">${m(total)}</b></div>`,
        segs({ cls: 'tall', parts: groups.map((g) => ({ c: GROUP[g.key][0], v: g.sum })), goal: total }),
        groups.map((g, i) => ({ icon: GROUP[g.key][1], color: GROUP[g.key][0], value: `${gs[i]}${NB}%`, name: g.name, note: m(g.sum) })))}
      <section class="panel" aria-label="Коротко"><p class="delta">${ic('trending-up', 'good', 22)}<span><b>+${m(c.change.delta)}</b>, или ${c.change.percent}${NB}%, с ${c.change.since.replace(' ', NB)}</span></p>
        <button type="button" class="row line" data-jump="runway">${ic('hourglass', 'mute', 22)}<span class="t"><b data-life></b></span>${ic('chevron-down', 'dim', 18)}</button></section>
      <button type="button" class="wide thin" data-refresh><span>Цены на ${c.pricesAt.replace(/ /g, NB)}</span><span class="r">${ic('refresh-cw', 'accent', 18)}Обновить</span></button>
      <section class="panel">${strip('wallet', 'Счета и кошельки', '', String(c.accounts.length))}
        ${c.accounts.map((a, i) => `<button type="button" class="row line" ${soon('Операции счёта')}>${ic(ACC[i][0], ACC[i][1], 22)}<span class="t"><b>${a.name}</b><small>${/₽/.test(a.holds) ? a.kind : a.holds.replace(/ (?=\D*$)/, NB)}</small></span><b class="sum">${m(a.sum)}</b>${next()}</button>`).join('')}</section>
      <section class="panel cats">${strip('layers', 'Из чего состоит', '', '<small>доля</small>')}
        ${order.map((a, i) => `<div class="row line">${ic(AST[a.key], `a-${a.key}`, 22)}<span class="t"><span class="nm"><b>${a.name}</b>${a.key === 'rub' && S.cur === '₽' ? '' : ` <small>${a.amount.replace(/ /g, NB)}</small>`}</span>${few(`a-${a.key}`, a.sum / size)}</span><span class="v"><b class="sum">${m(a.sum)}</b><small>${as[i]}${NB}%</small></span></div>`).join('')}
        <label class="row switch">${ic('hand-coins', '', 22)}<span class="t"><b>Считать долг вам</b><small>${m(c.debt)}, ${S.debt ? 'уже в сумме' : 'сейчас не в сумме'}</small></span><input type="checkbox" role="switch" data-debt${S.debt ? ' checked' : ''} aria-label="Считать долг вам"><i class="track" aria-hidden="true"></i></label></section>
      <section class="panel" data-at="runway">${strip('hourglass', 'На сколько хватит без доходов', '', '')}
        <div class="pills" role="group" aria-label="Сколько уходит в месяц">${basis.map((k) => `<button type="button" class="pill" data-basis="${k}" aria-pressed="${S.basis === k}">${k ? `Среднее за ${k}${NB}мес` : 'Своя сумма'}</button>`).join('')}</div>
        <div class="field"><span class="t"><b>Трачу в месяц</b><small data-basis-note></small><button type="button" class="link" data-back hidden>${ic('undo-2', '', 18)}<span></span></button></span><label class="box"><input inputmode="numeric" enterkeyhint="done" autocomplete="off" data-plan aria-label="Трачу в месяц, ${S.cur}"><span>${S.cur}</span></label></div>
        <div class="runs" data-runway aria-live="polite">${runway()}</div>${keys([['a-rub', 'Деньги'], ['a-usdt', 'Стейблкоины'], ['a-btc', 'Крипта']])}</section>
      <section class="panel">${strip('trending-up', 'История', `<span data-hnote>с августа</span>`, `<span data-hval>+${m(c.total - c.history[0][1])}</span>`)}
        <div class="hist" data-hist><div class="plot">${[1000000, 1100000, 1200000, 1300000].map((v) => `<span class="gl" style="top:${Y(v)}%"><i>${short(v)}</i></span>`).join('')}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line}" fill="none" stroke="var(--text)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
          <span class="cross" hidden></span><span class="dot" style="left:100%;top:${Y(h[h.length - 1][1])}%"></span></div>
          <div class="hx" aria-hidden="true">${['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'].map((d) => `<span style="left:${X(new Date(d + 'T12:00').getTime())}%">${SH[+d.slice(5, 7) - 1]}</span>`).join('')}</div></div></section>
      ${nav('money')}</div>`;
  };

  // ---- profile --------------------------------------------------------------------------------------------
  const TONE = { protein: 'protein', fat: 'fat', carbs: 'carbs', fiber: 'mute' };
  const link = (icon, color, title, note, attrs) => `<button type="button" class="row line" ${attrs}>${ic(icon, color, 22)}<span class="t"><b>${title}</b>${note ? `<small>${note}</small>` : ''}</span>${next()}</button>`;
  const profile = () => {
    const p = D.profile, kcal = p.norms[0], why = (x) => `<li><p><span>${x.name}</span><b>${n(x.value)}${NB}${x.unit ?? 'ккал'}</b></p><small>${glue(x.line).replace(/(\d) (?=\d{3}\b)/g, `$1${NB}`).replace(/ × /g, `${NB}×${NB}`)}</small></li>`;
    return `<div class="scr"><header class="top"><div><h1>Профиль</h1></div></header>
      <section class="inst" aria-label="Норма на день">
        <div class="read"><div class="main"><span class="lab">Норма на день, ккал</span><b class="big">${n(kcal.value)}</b></div></div>
        ${cells(p.norms.slice(1).map((x) => ({ color: TONE[x.key], value: `${x.value}${NB}г`, name: x.name })))}
      </section>
      <section class="panel">${strip('user-round', 'Обо мне', '', '')}
        <dl class="facts"><div><dt>${p.sex}</dt><dd>${p.age}${NB}${plural(p.age, 'год', 'года', 'лет')}</dd></div><div><dt>Рост и вес</dt><dd>${p.height}${NB}см, ${n(p.weight)}${NB}кг</dd></div><div><dt>Цель</dt><dd>${p.goal}</dd></div><div><dt>Активность</dt><dd>${p.activity}${p.watch ? ', с Apple Watch' : ''}</dd></div></dl>
        ${link('user-pen', 'accent', 'Изменить данные', '', soon('Изменить данные'))}</section>
      <nav class="panel" aria-label="Настройки">
        ${link('sliders-horizontal', 'breakfast', 'Настроить норму вручную', '', soon('Настроить норму вручную'))}
        ${link('utensils', 'protein', 'Порция за один раз', (({ meal }) => `белки ${meal.protein}${NB}г, жиры ${meal.fat}${NB}г, углеводы ${meal.carbs}${NB}г`)(portion()), 'data-go="portion"')}
        ${link('watch', 'move', 'Apple Watch и Здоровье', '', soon('Apple Watch и Здоровье'))}
        ${link('database-backup', 'good', 'Данные и резервная копия', '', soon('Данные и резервная копия'))}
        ${link('info', 'dinner', 'О приложении', `версия ${p.version}`, soon('О приложении'))}</nav>
      <section class="panel">${strip('calculator', 'Как посчитана норма', '', '')}<ul class="why">${[...p.base, ...p.norms].map(why).join('')}</ul></section>
      <section class="panel">${strip('flask-conical', 'В разработке', '', '')}${link('pill', 'vitamin', 'Витамины и минералы', 'сколько набралось из еды за день', 'data-go="micros"')}</section>
      ${nav('profile')}</div>`;
  };

  // ---- vitamins and minerals: the present screen, only the look is new ----------------------------------------
  const micros = () => {
    const x = D.micros, few = (v) => n(Math.round(v * (v < 10 ? 10 : 1)) / (v < 10 ? 10 : 1));
    const row = (r, limit) => {
      if (r.amount === null) return `<li><p><span>${r.name}</span><small>нет данных</small></p></li>`;
      const pct = Math.round((r.amount / r.target) * 100), over = limit && pct > 100;
      return `<li><p><span>${r.name}</span><small>${few(r.amount)} из ${n(r.target)}${NB}${r.unit}</small><b${over ? ' class="no"' : ''}>${r.some ? `≥${NB}` : ''}${pct}${NB}%</b></p>${segs({ cls: 'low', parts: [{ c: limit ? 'time' : 'vitamin', v: limit ? r.amount : Math.min(r.amount, r.target) }], goal: r.target })}</li>`;
    };
    const empty = x.coverage === null;
    return `<div class="scr"><header class="top back"><button type="button" class="link" data-go="profile">${ic('chevron-left', '', 22)}Профиль</button>
        <div class="acts"><button type="button" class="icon" ${soon('Вчера')} aria-label="Предыдущий день">${ic('chevron-left', '', 22)}</button><button type="button" class="icon" ${soon('Завтра')} aria-label="Следующий день">${ic('chevron-right', '', 22)}</button></div></header>
      <div class="title"><h1>Витамины и минералы</h1><p>${D.today.title}, ${D.today.sub.replace(/^.*, /, '').replace(' ', NB)}</p></div>
      ${empty ? '<section class="panel empty"><p class="alone">В этот день записей ещё нет</p></section>' : `<section class="panel cover"><b class="num">${x.coverage}${NB}%</b><p>калорий с данными о витаминах. Где стоит «≥», на деле может быть больше: у части записей данных нет.</p></section>
      <section class="panel">${strip('pill', 'Норма за день', '', '', 'vitamin')}<ul class="micro">${x.goals.map((r) => row(r)).join('')}</ul></section>
      <section class="panel">${strip('flag', 'Что ограничивать', 'от максимума', '')}<ul class="micro">${x.limits.map((r) => row(r, true)).join('')}</ul></section>`}
      <p class="cap src">Нормы: справочные значения ЕС для взрослых (Регламент 1169/2011), клетчатка из вашего профиля. Это ориентир, а не медицинская рекомендация.</p>
      ${nav('profile')}</div>`;
  };

  const on = {}; // behaviour of the screens in more.js
  // ---- behaviour ------------------------------------------------------------------------------------------
  const mount = (root, screen) => {
    D = window.DATA;
    const el = root.querySelector('.scr');
    const $ = (q) => el.querySelector(q), $$ = (q) => [...el.querySelectorAll(q)];
    const again = (q) => { const y = scrollY; root.innerHTML = window.DIRECTIONS.pult.screens[screen](); root.querySelector('.scr').toggleAttribute('data-still', true); mount(root, screen); scrollTo(0, y); root.querySelector(q)?.focus({ preventScroll: true }); };
    // The segments light up once, when the app opens, not on every tab: .scr:not([data-still])
    if (S.lit) el.toggleAttribute('data-still', true); else setTimeout(() => el.toggleAttribute('data-still', true), 900);
    S.lit = true;
    const glide = () => (calm() ? 'auto' : 'smooth');
    const go = (at) => at.scrollIntoView({ block: 'start', behavior: glide() });
    // A pressed row never moves under the finger: other rows stay as they are, and the page scrolls only if the list opened under the bottom bar.
    const open = (key, yes) => {
      const box = $(`.cat[data-k="${key}"]`), sub = box.querySelector('.sub'), b = box.querySelector('[data-open]');
      sub.hidden = yes === undefined ? !sub.hidden : !yes; b.setAttribute('aria-expanded', String(!sub.hidden)); box.classList.toggle('on', !sub.hidden);
      return sub.hidden ? null : box;
    };
    const reveal = (box, end = box, low = $('.bar').getBoundingClientRect().top - 10) => { const by = Math.min(end.getBoundingClientRect().bottom - low, box.getBoundingClientRect().top - 10); if (by > 0) scrollBy({ top: by, behavior: glide() }); };
    const twoOps = (box) => { const list = box.querySelectorAll('.op'); return list[1] ?? list[0] ?? box; }; // enough to see that the list has opened
    const aboveKeys = () => Math.min($('.bar').getBoundingClientRect().top - 10, innerHeight - 394); // the keyboard of the iPhone takes the lower 340 px
    el.addEventListener('click', (e) => {
      const at = (q) => e.target.closest(q);
      const menu = $('.menu');
      if (menu) { const b = at('[data-file]'); if (b || !at('.menu')) { menu.hidden = b ? !menu.hidden : true; $('[data-file]').setAttribute('aria-expanded', String(!menu.hidden)); } }
      const to = at('[data-meal]'); if (to) S.meal = to.dataset.meal; // the page opens «Добавить», here only the meal is chosen
      const j = at('[data-jump]'); if (j) return go($(`[data-at="${j.dataset.jump}"]`));
      const s = at('[data-show]'); if (s) return go(open(s.dataset.show, true));
      const o = at('[data-open]'); if (o) { const box = open(o.dataset.open); return box && reveal(box, twoOps(box)); }
      const cur = at('[data-cur]'); if (cur) { S.cur = cur.dataset.cur; return again('[data-cur]'); }
    });
    el.addEventListener('keydown', (e) => { const menu = $('.menu'); if (e.key === 'Escape' && menu && !menu.hidden) { menu.hidden = true; const b = $('[data-file]'); b.setAttribute('aria-expanded', 'false'); b.focus(); } });

    on[screen]?.({ el, $, $$, again, reveal, open });
    if (screen === 'diary') {
      const w = D.diary.water, log = Array.from({ length: w.ml / w.glass + 1 }, (_, i) => i * w.glass);
      const vessel = $('[data-vessel]'), sum = $('[data-water]');
      let shown = w.ml, frame = 0;
      const draw = () => {
        const ml = log[log.length - 1], last = log.length > 1 ? ml - log[log.length - 2] : 0;
        vessel.style.setProperty('--level', Math.min(1, ml / w.goal)); // the height of the water is the share of the goal
        vessel.toggleAttribute('data-dry', !ml);
        sum.textContent = n(shown);
        const undo = $('[data-undo]'); undo.disabled = !last; undo.setAttribute('aria-label', last ? `Убрать последние ${last} мл` : 'Убирать пока нечего');
        $('[data-norm]').innerHTML = ml < w.goal ? `ещё <b>${n(w.goal - ml)}</b><small>из ${n(w.goal)}${NB}мл</small>` : `<b>${ic('check', '', 18)}Норма есть</b><small>${n(w.goal)}${NB}мл</small>`;
      };
      // The answer to a press is on the panel itself: the water rises, a wave runs over it, the total counts to its new value.
      const count = (to) => {
        cancelAnimationFrame(frame); const from = shown, t0 = performance.now(), box = sum.parentElement, still = calm();
        box.classList.add('moved');
        const tick = (t) => { const k = still ? 1 : Math.min(1, Math.max(0, (t - t0) / 420)); shown = Math.round((from + (to - from) * k) / 10) * 10; if (k === 1) shown = to; sum.textContent = n(shown); if (k < 1) frame = requestAnimationFrame(tick); else box.classList.remove('moved'); };
        tick(t0);
      };
      const stir = () => { count(log[log.length - 1]); vessel.classList.remove('stir'); void vessel.offsetWidth; vessel.classList.add('stir'); };
      const add = (v) => { log.push(log[log.length - 1] + v); draw(); stir(); };
      $('[data-w]').onclick = () => add(250);
      $('[data-undo]').onclick = () => { if (log.length > 1) { log.pop(); draw(); stir(); } };
      // «Своё»: an empty field with a hint; a sum outside 1–3 000 is refused with words, never cut.
      const own = $('.own'), field = own.querySelector('input'), err = own.querySelector('.err'), key = $('[data-own]');
      const wrong = (yes) => { err.hidden = !yes; field.setAttribute('aria-invalid', String(yes)); };
      const shut = (yes) => { own.hidden = yes; key.setAttribute('aria-expanded', String(!yes)); field.value = ''; wrong(false); if (!yes) { field.focus({ preventScroll: true }); reveal(vessel, own, aboveKeys()); } };
      key.onclick = () => shut(!own.hidden);
      field.oninput = () => wrong(false);
      own.onsubmit = (e) => { e.preventDefault(); const text = field.value.replace(/\s/g, ''), v = /^\d+$/.test(text) ? +text : 0; if (v < 1 || v > 3000) { wrong(true); field.focus({ preventScroll: true }); return reveal(vessel, own, aboveKeys()); } add(v); shut(true); };
      draw();
    }

    if (screen === 'spending') {
      const s = D.spending;
      $$('[data-ops]').forEach((b) => { b.onclick = () => { S.ops = b.dataset.ops; $$('[data-ops]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('[data-oplist]').innerHTML = s[S.ops].map((o) => opRow(o)).join(''); }; });
      $('[data-weekbox]').onclick = (e) => { const b = e.target.closest('[data-week]'); if (b) { S.week += +b.dataset.week; $('[data-weekbox]').innerHTML = week(); ($(`[data-week="${b.dataset.week}"]:not(:disabled)`) ?? $('[data-week]:not(:disabled)')).focus({ preventScroll: true }); } };
    }

    if (screen === 'capital') {
      const c = D.capital, input = $('[data-plan]'), note = $('[data-basis-note]'), back = $('[data-back]'), first = c.runway.plan;
      let timer = 0;
      const run = () => {
        if (document.activeElement !== input) input.value = n(conv(S.basis ? mean(S.basis) : plan()));
        input.readOnly = S.basis !== 0;
        const tried = !S.basis && plan() !== first; // the sum from before the trial is one tap away
        note.hidden = tried; back.hidden = !tried; back.querySelector('span').textContent = `вернуть ${m(first)}`;
        note.textContent = S.basis ? `в среднем за ${S.basis} ${plural(S.basis, 'месяц', 'месяца', 'месяцев')}` : `обычно уходит ${m(c.runway.usual)}`;
        $('[data-runway]').innerHTML = runway();
        $('[data-life]').textContent = `Без доходов хватит на ${enough()}`;
        $$('[data-basis]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.basis === S.basis)));
      };
      // The field clears on a tap (the old sum stays as a hint) and the rows change when the typing ends, not after every digit.
      const take = () => { clearTimeout(timer); const v = parseInt(input.value.replace(/\D/g, ''), 10), rub = S.cur === '₽' ? v : v * RATE; if (rub > 0) S.plan = rub; run(); };
      $$('[data-basis]').forEach((b) => { b.onclick = () => { S.basis = +b.dataset.basis; run(); }; });
      back.onclick = () => { S.plan = null; run(); };
      input.onfocus = () => { if (S.basis) return; input.placeholder = input.value; input.value = ''; };
      input.oninput = () => { clearTimeout(timer); timer = setTimeout(take, 900); };
      input.onkeydown = (e) => { if (e.key === 'Enter') input.blur(); };
      input.onblur = take;
      run();
      $('[data-debt]').onchange = (e) => { S.debt = e.target.checked; again('[data-debt]'); };
      $('[data-refresh]').onclick = (e) => { const i = e.currentTarget.querySelector('.ic'); i.classList.remove('spin'); void i.getBoundingClientRect(); i.classList.add('spin'); };
      const box = $('[data-hist]'), plot = box.querySelector('.plot'), h = c.history.map(([d, v]) => [new Date(d + 'T12:00'), v]);
      const a = +h[0][0], z = +h[h.length - 1][0];
      const show = (i) => {
        const last = i === null, [d, v] = h[last ? h.length - 1 : i], left = `${((+d - a) / (z - a)) * 100}%`;
        box.querySelector('.dot').style.cssText = `left:${left};top:${(1 - (v - 1e6) / 3e5) * 100}%`;
        const cr = box.querySelector('.cross'); cr.hidden = last; cr.style.left = left;
        $('[data-hnote]').textContent = last ? 'с августа' : `${d.getDate()} ${GEN[d.getMonth()]}`;
        $('[data-hval]').textContent = last ? `+${m(c.total - c.history[0][1])}` : m(v);
      };
      const move = (e) => { const r = plot.getBoundingClientRect(), t = a + ((e.clientX - r.left) / r.width) * (z - a); let bi = 0; h.forEach(([d], i) => { if (Math.abs(+d - t) < Math.abs(+h[bi][0] - t)) bi = i; }); show(bi); };
      box.addEventListener('pointerdown', move); box.addEventListener('pointermove', move);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => box.addEventListener(t, () => show(null)));
    }
  };

  // The parts for the screens in more.js
  window.PULT = { ICON, NB, N, S, CAT, MEAL, ORDER, SH, TOP, ic, n, n1, m, conv, plural, ops, glue, calm, strip, soon, next, link, cells, count, segs, few, unit, shares, brief, keys, nav, moneyTabs, hero, spendRow, nextMeal, portion, mealSay, on };
  window.DIRECTIONS.pult = {
    page: '#0a0a0b', scheme: 'dark',
    fonts: 'https://fonts.googleapis.com/css2?family=Golos+Text:wght@400..700&display=swap',
    screens: Object.fromEntries(Object.entries({ diary, spending, capital, profile, micros }).map(([k, f]) => [k, () => { D = window.DATA; return f(); }])), mount,
  };
}

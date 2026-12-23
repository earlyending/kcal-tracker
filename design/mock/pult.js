// «Пульт». One shape on every screen, the roll: a round front (what it is) with a trail behind it (how much it is).
// Parts roll in from the left one behind another and what is left stays an open outline. The rules: design/system.md.
// Icons: lucide (ISC), plus those drawn here (tether, ether and the bottom bar).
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
  };
  const ic = (n, c = '', s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${c ? ` style="color:var(--${c})"` : ''}>${ICON[n]}</svg>`;

  const NB = '\u00a0';
  const nf = new Intl.NumberFormat('ru-RU');
  const n = (v) => nf.format(v).replace(/\s/g, NB).replace('-', '−');
  const n1 = (v) => n(Math.round(v * 10) / 10);
  const RATE = 80; // demo rate: 1 500 $ = 120 000 ₽ in data.js
  const S = { cur: '₽', debt: false, plan: null, basis: 0, ops: 'recent', month: null };
  const conv = (v, money = true) => (S.cur === '₽' || !money ? v : Math.round(v / RATE));
  const m = (v) => `${n(conv(v))}${NB}${S.cur}`;
  const short = (v) => {
    const x = conv(v);
    if (x >= 1e6) return `${n(x / 1e6)}${NB}млн`;
    return S.cur === '₽' && x >= 1000 ? `${n(x / 1000)}${NB}тыс.` : n(x);
  };
  const plural = (k, a, b, c) => { const d = k % 10, h = k % 100; return h > 10 && h < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
  const ops = (k) => `${k}${NB}${plural(k, 'операция', 'операции', 'операций')}`;

  const plan = () => S.plan ?? D.capital.runway.plan;

  // ---- the roll -------------------------------------------------------------------------------------------
  // Every part is a capsule lying under the one before it, so its visible length is exactly its share of the whole.
  // --a and --b are the start and the end in per cent, --w the length. Past the goal the parts stop at the goal and
  // the rest is hatched. `wait` are the things still ahead: thin icons standing in the open space.
  const pc = (v) => +(v * 100).toFixed(3);
  const roll = ({ parts, max, cls = '', label = '', wait = [], open = true }) => {
    const sum = parts.reduce((a, p) => a + p.v, 0), whole = Math.max(max, sum) || 1, over = sum > max * 1.0001, goal = over ? max / whole : 1;
    let at = 0;
    const seen = parts.filter((p) => p.v > 0).map((p) => { const from = at / whole; at += p.v; return { ...p, from, to: Math.min(goal, at / whole) }; }).filter((p) => p.from < goal);
    const last = seen.length ? seen[seen.length - 1].to : 0, full = last > 0.999;
    const place = (p) => `--a:${pc(p.from)};--b:${pc(p.to)};--w:${pc(p.to - p.from)}`;
    const space = 1 - last, ahead = !over && wait.length ? wait.map((x, i) => ({ ...x, x: last ? last + (space * (i + 0.5)) / wait.length : (i + 0.5) / wait.length, w: space / wait.length })) : [];
    return `<div class="roll ${cls}${over ? ' over' : ''}"${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'}>${open && !over && !full ? '<i class="rest"></i>' : ''}${over ? '<i class="past"></i>' : ''}
      ${open && !over && last && !full ? `<i class="lip" style="--b:${pc(last)}"></i>` : ''}${seen.map((p) => `<i class="part" style="${place(p)};--k:var(--${p.c})"${p.key ? ` data-k="${p.key}"` : ''}></i>`).reverse().join('')}
      ${seen.map((p) => (p.i ? `<i class="mark" style="${place(p)}"${p.key ? ` data-k="${p.key}"` : ''}>${ic(p.i, '', 24)}</i>` : '')).join('')}${ahead.map((x) => `<i class="ahead" style="--x:${pc(x.x)};--w:${pc(x.w)}">${ic(x.i, x.c, 24)}</i>`).join('')}</div>`;
  };

  const STABLE = '<span class="full">Стейблкоины</span><span class="cut">Стейблы</span>'; // the short word is for 320 px

  // ---- small parts ----------------------------------------------------------------------------------------
  const strip = (icon, title, note, value, color = '') => `<header class="strip">${ic(icon, color, 20)}<h2>${title}</h2>${note ? `<span class="note">${note}</span>` : ''}${value ? `<b class="ans">${value}</b>` : ''}</header>`;
  const soon = (what) => `data-soon="${what}"`;
  // The bottom bar: one set, drawn on a 24 grid. A line icon at rest, the same shape filled when the tab is open.
  const BAR = {
    diary: ['<path d="M12 6.3C10.3 4.9 8.2 4.2 5.2 4.2 4 4.2 3 5.1 3 6.3v10.3c0 1.2.9 2.1 2.1 2.1 3 0 5.2.6 6.9 2 1.7-1.4 3.9-2 6.9-2 1.2 0 2.1-.9 2.1-2.1V6.3c0-1.2-1-2.1-2.2-2.1-3 0-5.1.7-6.8 2.1Z"/><path d="M12 6.3v14.4"/>', '<path class="f" d="M12 6.3C10.3 4.9 8.2 4.2 5.2 4.2 4 4.2 3 5.1 3 6.3v10.3c0 1.2.9 2.1 2.1 2.1 3 0 5.2.6 6.9 2 1.7-1.4 3.9-2 6.9-2 1.2 0 2.1-.9 2.1-2.1V6.3c0-1.2-1-2.1-2.2-2.1-3 0-5.1.7-6.8 2.1Z"/><path class="k" d="M12 7v13"/>'],
    stats: ['<rect x="2.9" y="12.4" width="3.9" height="8.3" rx="1.95"/><rect x="10.05" y="3.3" width="3.9" height="17.4" rx="1.95"/><rect x="17.2" y="8" width="3.9" height="12.7" rx="1.95"/>', '<rect class="f" x="2.9" y="12.4" width="3.9" height="8.3" rx="1.95"/><rect class="f" x="10.05" y="3.3" width="3.9" height="17.4" rx="1.95"/><rect class="f" x="17.2" y="8" width="3.9" height="12.7" rx="1.95"/>'],
    money: ['<circle cx="12" cy="12" r="8.9"/><path d="M10.2 16.8V7.3h2.9a2.7 2.7 0 0 1 0 5.4H8.4M8.4 14.9h4.3"/>', '<circle class="f" cx="12" cy="12" r="8.9"/><path class="k" d="M10.2 16.8V7.3h2.9a2.7 2.7 0 0 1 0 5.4H8.4M8.4 14.9h4.3"/>'],
    profile: ['<circle cx="12" cy="7.2" r="4"/><path d="M4 18.9c.6-2.9 3.7-4.5 8-4.5s7.4 1.6 8 4.5c.2 1-.5 1.8-1.6 1.8H5.6c-1.1 0-1.8-.8-1.6-1.8Z"/>', '<circle class="f" cx="12" cy="7.2" r="4"/><path class="f" d="M4 18.9c.6-2.9 3.7-4.5 8-4.5s7.4 1.6 8 4.5c.2 1-.5 1.8-1.6 1.8H5.6c-1.1 0-1.8-.8-1.6-1.8Z"/>'],
  };
  const nav = (on) => `<nav class="bar" aria-label="Разделы">${[
    ['diary', 'Дневник', 'data-go="diary"'], ['add', 'Добавить', soon('Добавить')], ['stats', 'Статистика', soon('Статистика')], ['money', 'Деньги', 'data-go="spending"'], ['profile', 'Профиль', soon('Профиль')],
  ].map(([k, t, a]) => `<button type="button" ${a}${k === on ? ' aria-current="page"' : ''}${k === 'add' ? ' class="add"' : ''}>${k === 'add' ? `<i class="disc">${ic('plus', '', 22)}</i>`
    : `<svg class="ic" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BAR[k][k === on ? 1 : 0]}</svg>`}<span>${t}</span></button>`).join('')}</nav>`;
  const moneyTabs = (on) => `<div class="tabs"><div class="tablist" role="tablist" aria-label="Деньги">${[
    ['spending', 'Траты', 'data-go="spending"', 'receipt-text'], ['budget', 'Бюджет', soon('Бюджет'), 'flag'], ['capital', 'Капитал', 'data-go="capital"', 'landmark'],
  ].map(([k, t, a, i]) => `<button type="button" role="tab" aria-selected="${k === on}" ${a}>${ic(i, '', 18)}${t}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Валюта">${['₽', '$'].map((c) => `<button type="button" data-cur="${c}" aria-pressed="${S.cur === c}" aria-label="${c === '₽' ? 'В рублях' : 'В долларах'}">${c}</button>`).join('')}</div></div>`;

  // ---- diary ----------------------------------------------------------------------------------------------
  const MEAL = {
    breakfast: { c: 'breakfast', i: 'sunrise' }, lunch: { c: 'lunch', i: 'sun' }, snack: { c: 'snack', i: 'apple' }, dinner: { c: 'dinner', i: 'moon' },
  };
  const ORDER = ['breakfast', 'lunch', 'snack', 'dinner'];
  // The meal that comes next by the clock: the first empty main meal from this hour on, otherwise a snack.
  const nextMeal = () => {
    const h = parseInt(D.today.now, 10), from = h < 11 ? 0 : h < 16 ? 1 : 2;
    const main = ['breakfast', 'lunch', 'dinner'].slice(from).find((k) => !D.diary.meals.find((x) => x.key === k).items.length);
    return h >= 4 && main ? main : 'snack';
  };
  const diary = () => {
    const d = D.diary, over = d.left < 0;
    const meals = ORDER.map((k) => d.meals.find((x) => x.key === k)), by = Object.fromEntries(meals.map((x) => [x.key, x]));
    const eaten = meals.filter((x) => x.kcal), next = nextMeal(), late = parseInt(D.today.now, 10);
    const words = (k) => (k === 'snack' ? 'если захочется' : late >= { breakfast: 11, lunch: 16, dinner: 24 }[k] ? 'не записан' : k === 'dinner' ? 'ближе к вечеру' : 'ещё впереди');
    const ahead = meals.filter((x) => !x.items.length && words(x.key) !== 'не записан');
    const parts = eaten.map((x) => ({ key: x.key, c: MEAL[x.key].c, i: MEAL[x.key].i, v: x.kcal }));
    const hero = roll({ cls: 'big-roll', max: d.target, parts, label: `Съедено ${n(d.eaten)} из ${n(d.target)} ккал`, wait: ahead.map((x) => MEAL[x.key]) });
    const macro = (mc) => {
      const k = { protein: 'p', fat: 'f', carbs: 'c' }[mc.key], miss = Math.round(mc.target) - Math.round(mc.eaten);
      return `<div class="macro"><span class="lab">${mc.name}</span><b>${miss > 0 ? `ещё ${miss}` : miss ? `+${-miss}` : `${ic('check', 'good', 18)}ровно`}${miss ? `${NB}г` : ''}</b>
        ${roll({ cls: 'mid-roll', max: mc.target, parts: eaten.map((x) => ({ key: x.key, c: MEAL[x.key].c, v: x.items.reduce((a, it) => a + it[k], 0) })), label: `${Math.round((mc.eaten / mc.target) * 100)} % цели` })}
        <span class="cap">${Math.round(mc.eaten)} из ${mc.target}${NB}г</span></div>`;
    };
    const item = (it) => `<button type="button" class="food" ${soon('Запись')}><span class="nm">${it.name}</span><b class="kc">${it.kcal}</b>
      <span class="am">${it.amount.replace(/ (?=\S+$)/, NB)}</span><span class="bju"><i>Б</i>${n1(it.p)}</span><span class="bju"><i>Ж</i>${n1(it.f)}</span><span class="bju"><i>У</i>${n1(it.c)}</span></button>`;
    const menu = (x) => `<button type="button" class="icon" ${soon('Меню приёма пищи')} aria-label="${x.name}: повторить вчера, скопировать, сохранить как набор, очистить">${ic('ellipsis')}</button>`;
    const full = (x) => `<section class="panel meal" data-k="${x.key}" style="--c:var(--${MEAL[x.key].c})">${strip(MEAL[x.key].i, x.name, x.time, `${x.kcal}<small>ккал</small>`, MEAL[x.key].c)}
        ${x.items.map(item).join('')}
        <div class="foot"><button type="button" class="link" ${soon('Добавить')}>${ic('plus', '', 18)}Добавить</button>${menu(x)}</div></section>`;
    const room = over || !d.left ? 'Цель на сегодня уже набрана'
      : { breakfast: `Впереди весь день: <b>${n(d.left)}${NB}ккал</b>`, lunch: `До конца дня остаётся <b>${n(d.left)}${NB}ккал</b>`, dinner: `На ужин остаётся <b>${n(d.left)}${NB}ккал</b>`, snack: `Можно ещё <b>${n(d.left)}${NB}ккал</b>` }[next];
    const first = (x) => `<section class="panel empty">${strip(MEAL[x.key].i, x.name, 'пока пусто', '', MEAL[x.key].c)}
        <p>${room}</p>
        <div class="pills"><button type="button" class="pill solid" ${soon('Добавить')}>${ic('plus', '', 18)}Добавить</button><button type="button" class="pill" ${soon('Повторить вчера')}>Как вчера</button><button type="button" class="pill" ${soon('Наборы')}>Набор</button></div></section>`;
    const small = (x) => `<div class="row bare">${ic(MEAL[x.key].i, MEAL[x.key].c, 22)}<span class="t"><b>${x.name}</b><small>${words(x.key)}</small></span>${menu(x)}<button type="button" class="icon plus" ${soon('Добавить')} aria-label="${x.name}: добавить">${ic('plus', '', 20)}</button></div>`;
    // Empty meals that are not next stand together, one line each.
    const rest = meals.filter((x) => !x.items.length && x.key !== next);
    return `<div class="scr">
      <header class="top"><div><h1>${D.today.title}</h1><p>${D.today.sub}</p></div>
        <div class="acts"><button type="button" class="icon" ${soon('Вчера')} aria-label="Предыдущий день">${ic('chevron-left', '', 22)}</button><button type="button" class="icon" ${soon('Завтра')} aria-label="Следующий день">${ic('chevron-right', '', 22)}</button><button type="button" class="icon" ${soon('Меню дня')} aria-label="Меню дня">${ic('ellipsis', '', 22)}</button></div></header>
      <section class="inst${over ? ' over' : ''}" aria-label="Калории за день">
        <div class="read"><div class="side" data-read aria-live="polite" data-label="Съедено" data-value="${n(d.eaten)}"><span class="lab">Съедено</span><b class="mid">${n(d.eaten)}</b><span class="lab">из ${n(d.target)}</span></div>
          <div class="main end"><span class="lab">${over ? 'Перебор, ккал' : 'Осталось, ккал'}</span><b class="big">${over ? '+' : ''}${n(Math.abs(d.left))}</b></div></div>
        ${hero}
        ${parts.length ? `<div class="chips">${parts.map((p) => `<button type="button" data-pick="${p.key}" data-label="${by[p.key].name}" data-value="${n(p.v)}" aria-label="${by[p.key].name}, ${p.v} ккал">${ic(MEAL[p.key].i, p.c, 18)}${n(p.v)}</button>`).join('')}</div>` : ''}
      </section>
      <button type="button" class="wide" ${soon('Добавить')}>${ic('plus', 'accent', 20)}Записать ${by[next].name.toLowerCase()}</button>
      <section class="panel" aria-label="Белки, жиры, углеводы"><div class="macros">${d.macros.map(macro).join('')}</div></section>
      <div class="two water-act">
        <section class="panel water">${strip('droplet', 'Вода', '', `<span data-water></span><small>мл</small>`, 'water')}
          <div class="vessel" data-vessel><span class="sea" aria-hidden="true">${['back', 'front'].map((x) => `<svg class="${x}" viewBox="0 0 400 12" preserveAspectRatio="none"><path d="M0 6C25 0 75 0 100 6S175 12 200 6S275 0 300 6S375 12 400 6V12H0Z"/></svg>`).join('')}</span>
          <div class="line"><p data-norm aria-live="polite"></p><button type="button" class="pill undo" data-undo>${ic('undo-2', '', 20)}</button></div>
          <div class="ctl"><button type="button" class="pill drink" data-w="250" aria-label="Добавить 250 мл воды">${ic('plus', '', 18)}250</button><button type="button" class="pill" data-own aria-expanded="false">Своё</button></div>
          <form class="own" hidden><label><span class="vh">Сколько воды, мл</span><input inputmode="numeric" value="330" aria-label="Сколько воды, мл"></label><button class="pill drink">Добавить</button></form></div></section>
        <div class="col"><section class="panel small" aria-label="Активность с Apple Watch"><h2>${ic('watch', 'move', 20)}Активность</h2><b class="num">${d.activity.kcal}<small>ккал</small></b><p class="cap">${d.activity.kcal ? 'уже вошли в цель' : 'с часов пока пусто'}</p></section>
          <button type="button" class="panel small" ${soon('Витамины и минералы')}><b class="h">${ic('pill', 'vitamin', 20)}Витамины${ic('chevron-right', 'dim', 18)}</b><span class="cap">и минералы</span></button></div>
      </div>
      ${meals.filter((x) => x.items.length).map(full).join('')}
      ${by[next].items.length || next === 'snack' ? '' : first(by[next])}
      ${(next === 'snack' && !by.snack.items.length ? [...rest, by.snack] : rest).length ? `<section class="panel empty">${(next === 'snack' && !by.snack.items.length ? [...rest, by.snack] : rest).map(small).join('')}</section>` : ''}
      ${nav('diary')}</div>`;
  };

  // ---- spending -------------------------------------------------------------------------------------------
  const CAT = { home: 'house', food: 'shopping-basket', cafe: 'utensils', transport: 'bus', health: 'heart-pulse', clothes: 'shirt', gifts: 'gift', subs: 'wifi' };
  const catOf = (name) => D.spending.categories.find((c) => c.name === name).key;
  const opRow = (o, withCat = true) => `<li><button type="button" class="op" ${soon('Операция')}>${withCat ? ic(CAT[catOf(o.category)], `c-${catOf(o.category)}`, 22) : ''}<span class="t"><b>${o.name}</b><small>${withCat ? `${o.category}, ` : ''}${o.date.replace(' ', NB)}</small></span><b class="sum">${m(o.sum)}</b>${ic('chevron-right', 'dim', 18)}</button></li>`;
  // The length of one thing in its row, against the largest one in the list.
  const bit = (c, k) => `<span class="bit" style="width:${pc(k)}%">${roll({ cls: 'slim', max: 1, parts: [{ c, v: 1 }] })}</span>`;
  const spending = () => {
    const s = D.spending, b = s.budget, over = b.left < 0, month = S.month ?? s.months.findIndex((x) => x.current);
    const cats = Object.fromEntries(s.categories.map((c) => [c.key, c]));
    const parts = s.categories.map((c) => ({ key: c.key, c: `c-${c.key}`, i: CAT[c.key], v: c.sum })), most = Math.max(...s.categories.map((c) => c.sum));
    const hero = roll({ cls: 'big-roll', max: b.limit, parts, label: `Потрачено ${m(s.spent)}, лимит ${m(b.limit)}` });
    const gone = 31 - b.daysLeft; // days of the month already in the data
    const [pay, then] = s.recurring.items, less = s.change.percent < 0;
    const top = Math.max(...s.months.map((x) => Math.max(x.spent, x.earned)));
    const k1 = (v) => (S.cur === '₽' ? n(Math.round(v / 1000)) : n(Math.round(v / RATE / 100) / 10)); // thousands
    // A month is a vessel as tall as what came in; what was spent stands inside it, the open top is what stayed.
    const jar = (x) => { const tall = Math.max(x.earned, x.spent), over = x.spent > x.earned; return `<span class="jar" style="--t:${+(tall / top).toFixed(4)};--s:${+(Math.min(x.spent, x.earned) / tall).toFixed(4)}"><b class="in">${k1(x.earned)}</b><span class="tall">${over ? '<i class="past"></i>' : '<i class="rest"></i><i class="lip"></i>'}<i class="part"><b>${k1(x.spent)}</b></i></span></span>`; };
    const all = [...s.recent, ...s.largest].filter((o, i, a) => a.findIndex((x) => x.name === o.name && x.date === o.date) === i);
    const cat = (c) => {
      const list = all.filter((o) => o.category === c.name);
      return `<div class="cat" data-k="${c.key}" style="--c:var(--c-${c.key})"><button type="button" class="row" data-pick="${c.key}" data-open aria-expanded="false" data-label="${c.name}, ${c.share}${NB}%" data-value="${m(c.sum)}">${ic(CAT[c.key], `c-${c.key}`, 22)}<span class="t"><b>${c.name}</b>${bit(`c-${c.key}`, c.sum / most)}</span><span class="v"><b class="sum">${m(c.sum)}</b><small>${c.share}${NB}%<span class="w">, ${ops(c.count)}</span></small></span>${ic('chevron-down', 'dim', 18)}</button>
        <div class="sub" hidden><ul>${list.map((o) => opRow(o, false)).join('') || '<li class="op"><span class="t"><small>Операции этой категории откроются списком</small></span></li>'}</ul>${c.count > list.length ? `<button type="button" class="link" ${soon('Операции')}>Все ${ops(c.count)}</button>` : ''}</div></div>`;
    };
    return `<div class="scr">${moneyTabs('spending')}<h1 class="vh">Траты</h1>
      <div class="period"><button type="button" class="icon" ${soon('Предыдущий месяц')} aria-label="Предыдущий месяц">${ic('chevron-left', '', 22)}</button><b><span class="full">${s.period}</span><span class="cut">Дек 2026</span></b><button type="button" class="icon" ${soon('Следующий месяц')} aria-label="Следующий месяц">${ic('chevron-right', '', 22)}</button>
        <div class="seg text" role="group" aria-label="Период"><button type="button" aria-pressed="true">Месяц</button><button type="button" aria-pressed="false" ${soon('Год')}>Год</button><button type="button" aria-pressed="false" ${soon('Всё время')} aria-label="Всё время">Всё</button></div></div>
      <section class="inst${over ? ' over' : ''}" aria-label="Траты за месяц">
        <div class="read"><div class="main" data-read aria-live="polite" data-label="Потрачено по ${s.coveredTo}" data-value="${m(s.spent)}"><span class="lab">Потрачено по ${s.coveredTo}</span><b class="big money">${m(s.spent)}</b></div>
          <div class="side end"><span class="lab">${over ? 'Перерасход' : 'До лимита'}</span><b class="mid">${over ? '+' : ''}${m(Math.abs(b.left))}</b><span class="lab">${over ? `лимит ${m(b.limit)}` : `<span class="w">по </span><b>${m(b.perDay)}</b> в день`}</span></div></div>
        ${hero}
        <div class="days">${roll({ cls: 'slim', max: 31, parts: [{ c: 'time', v: gone }], label: `Прошло ${gone} из 31 дня` })}<p><span>Прошло ${gone}${NB}${plural(gone, 'день', 'дня', 'дней')}</span><span>осталось ${b.daysLeft}</span></p></div>
        <div class="chips">${parts.slice(0, 4).map((p) => `<button type="button" data-pick="${p.key}" data-label="${cats[p.key].name}, ${cats[p.key].share}${NB}%" data-value="${m(p.v)}" aria-label="${cats[p.key].name}, ${cats[p.key].share} %">${ic(CAT[p.key], p.c, 18)}${cats[p.key].share}${NB}%</button>`).join('')}</div>
        <p class="delta${less ? '' : ' warn'}">${ic(less ? 'trending-down' : 'trending-up', less ? 'good' : 'warn', 20)}<span>${s.change.text.replace(/(\d+) %/, `$1${NB}%`).replace(/^н/, 'Н').replace(/ (?=ноября)/, NB).replace('–', '\u2060–\u2060')}</span></p>
      </section>
      <button type="button" class="wide" ${soon('Записать трату или доход')}>${ic('plus', 'accent', 20)}Записать трату или доход</button>
      <div class="two">
        <section class="panel">${strip('arrow-down-left', 'Заработано', '', '', 'good')}<div class="body"><b class="num">${m(s.earned)}</b><p class="cap">разница <b>+${m(s.net)}</b></p><p class="cap">сбережения <b>${s.savings}${NB}%</b></p></div></section>
        <button type="button" class="panel" data-jump="regular" aria-label="Следующий платёж ${pay.next}: ${pay.name}, ${m(pay.sum)}. Показать все">${strip('repeat', 'Платёж', '', pay.next.replace(' ', NB), 'c-subs').replace(/h2/g, 'b')}<span class="body"><b class="num">${m(pay.sum)}</b><span class="cap">${pay.name}</span><span class="cap">потом ${then.next.replace(' ', NB)}, ${m(then.sum)}</span></span></button>
      </div>
      <section class="panel cats">${strip('shapes', 'Категории', '', '<small>доля от трат</small>')}${s.categories.map(cat).join('')}</section>
      <section class="panel">${strip('receipt-text', 'Операции', '', String(s.opsCount))}
        <div class="pills tight" role="group" aria-label="Какие операции показать"><button type="button" class="pill" data-ops="recent" aria-pressed="${S.ops === 'recent'}">Последние</button><button type="button" class="pill" data-ops="largest" aria-pressed="${S.ops === 'largest'}">Самые крупные</button></div>
        <ul data-oplist>${s[S.ops].map((o) => opRow(o)).join('')}</ul>
        <div class="foot"><button type="button" class="link" ${soon('Все операции')}>Все ${ops(s.opsCount)}</button></div></section>
      <section class="panel" data-at="regular">${strip('repeat', 'Регулярные', 'в месяц', m(s.recurring.perMonth), 'c-subs')}
        <ul class="sched">${s.recurring.items.map((x) => `<li><button type="button" ${soon('Регулярный платёж')}><span class="day">${x.next.replace(' ', NB)}</span><span>${x.name}</span><b class="sum">${m(x.sum)}</b>${ic('chevron-right', 'dim', 18)}</button></li>`).join('')}</ul>
        <p class="foot cap">За год выйдет ${m(s.recurring.perYear)}</p></section>
      <section class="panel">${strip('chart-no-axes-column', 'По месяцам', '', `<small>тыс.${NB}${S.cur}</small>`)}
        <div class="jars">${s.months.map((x, i) => `<button type="button" data-month="${i}" aria-pressed="${i === month}" aria-label="${x.name}: потрачено ${m(x.spent)}, заработано ${m(x.earned)}">${jar(x)}<span class="mn">${x.name}</span></button>`).join('')}</div>
        <table class="tbl"><thead><tr><th></th><th><i class="key" style="--c:var(--spent)"></i>Потрачено</th><th><i class="key ring" style="--c:var(--good)"></i>Заработано</th></tr></thead>
          <tbody><tr data-mrow></tr><tr><th>В среднем<small>за ${s.average.months} полных месяца</small></th><td>${m(s.average.spent)}</td><td>${m(s.average.earned)}</td></tr></tbody></table></section>
      <section class="panel">${strip('arrow-down-left', 'Доходы', '', `<small>${s.income.length} ${plural(s.income.length, 'поступление', 'поступления', 'поступлений')}</small>`, 'good')}<ul>${s.income.map((x) => `<li><button type="button" class="op" ${soon('Операция')}>${ic(x.name === 'Зарплата' ? 'banknote' : 'hand-coins', 'good', 22)}<span class="t"><b>${x.name}</b><small>${x.share}${NB}%, ${x.date.replace(' ', NB)}</small></span><b class="sum">${m(x.sum)}</b>${ic('chevron-right', 'dim', 18)}</button></li>`).join('')}</ul></section>
      <section class="panel"><button type="button" class="row" ${soon('Данные за месяц')}>${ic('file-up', 'accent', 22)}<span class="t"><b>Данные раз в месяц</b><small>Загрузить файл, инструкция для Claude, начало учёта</small></span>${ic('chevron-right', 'dim', 18)}</button></section>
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
  const runway = () => {
    const c = D.capital, r = c.runway, full = D.spending.months.filter((x) => !x.current);
    const last3 = full.slice(-3).reduce((a, x) => a + x.spent, 0) / 3;
    const per = S.basis === 0 ? plan() : S.basis === 1 ? last3 : r.usual;
    const g = Object.fromEntries(c.groups.map((x) => [x.key, x.sum]));
    const fiat = g.fiat + (S.debt ? c.debt : 0);
    const f = [1, 0.7, 0.5, 0];
    const lives = f.map((k) => (fiat + g.stable + g.crypto * k) / per);
    const when = (k) => { const t = 11 + k; return [t % 12, 2026 + Math.floor(t / 12)]; };
    // One length for all four rows: the whole capital. What crypto would lose stays open.
    return r.rows.map((x, i) => {
      const [mo, y] = when(Math.floor(lives[i]));
      return `<div class="run"><span class="t"><b>${x.name.replace(' %', `${NB}%`)}</b><small>до ${GEN[mo]} ${y}</small></span><b class="sum">${life(lives[i])}</b>${roll({ cls: 'run-roll', max: lives[0], parts: [{ c: 'a-rub', i: 'russian-ruble', v: fiat / per }, { c: 'a-usdt', i: 'tether', v: g.stable / per }, { c: 'a-btc', i: 'bitcoin', v: (g.crypto * f[i]) / per }] })}</div>`;
    }).join('');
  };
  const capital = () => {
    const c = D.capital;
    const total = c.total + (S.debt ? c.debt : 0);
    const by = Object.fromEntries(c.assets.map((a) => [a.key, a])), most = Math.max(...c.assets.map((a) => a.sum));
    const order = ['rub', 'usd', 'usdt', 'btc', 'eth'].map((k) => by[k]);
    // Three vessels side by side, as long as their share; the debt joins the money when the owner counts it.
    const groups = c.groups.map((g) => {
      const parts = order.filter((a) => a.group === g.key).map((a) => ({ key: a.key, c: `a-${a.key}`, i: AST[a.key], v: a.sum }));
      if (g.key === 'fiat' && S.debt) parts.push({ key: 'debt', c: 'text', i: 'hand-coins', v: c.debt });
      return { ...g, parts, sum: parts.reduce((a, p) => a + p.v, 0) };
    });
    const share = (v) => Math.round((v / total) * 100);
    const h = c.history.map(([d, v]) => [new Date(d + 'T12:00').getTime(), v]);
    const x0 = h[0][0], x1 = h[h.length - 1][0], y0 = 1000000, y1 = 1300000;
    const X = (t) => ((t - x0) / (x1 - x0)) * 100, Y = (v) => (1 - (v - y0) / (y1 - y0)) * 100;
    const line = h.map(([t, v]) => `${X(t).toFixed(2)},${Y(v).toFixed(2)}`).join(' ');
    return `<div class="scr">${moneyTabs('capital')}<h1 class="vh">Капитал</h1>
      <section class="inst" aria-label="Капитал">
        <div class="read"><div class="main" data-read aria-live="polite" data-label="Капитал, остатки на ${c.balancesAt}" data-value="${m(total)}"><span class="lab">Капитал, остатки на ${c.balancesAt}</span><b class="big cap-sum">${m(total)}</b></div></div>
        <div class="groups">${groups.map((g) => `<div style="flex-grow:${g.sum}"><p><b>${share(g.sum)}${NB}%</b>${g.key === 'stable' ? STABLE : g.name}</p>${roll({ cls: 'big-roll', max: g.sum, parts: g.parts, label: `${g.name}: ${m(g.sum)}` })}</div>`).join('')}</div>
        <p class="delta">${ic('trending-up', 'good', 20)}<span><b>+${m(c.change.delta)}</b>, или ${c.change.percent}${NB}%, с ${c.change.since}</span></p>
        <button type="button" class="wide thin" data-refresh><span>Цены на ${c.pricesAt}</span><span class="r">${ic('refresh-cw', 'accent', 18)}Обновить</span></button>
      </section>
      <section class="panel cats">${strip('layers', 'Из чего состоит', '', '<small>доля</small>')}
        ${order.map((a) => `<div class="cat" data-k="${a.key}" style="--c:var(--a-${a.key})"><button type="button" class="row" data-pick="${a.key}" data-label="${a.name}, ${share(a.sum)}${NB}%" data-value="${m(a.sum)}">${ic(AST[a.key], `a-${a.key}`, 22)}<span class="t"><span class="nm"><b>${a.name}</b> <small>${a.amount.replace(/ /g, NB)}</small></span>${bit(`a-${a.key}`, a.sum / most)}</span><span class="v"><b class="sum">${m(a.sum)}</b><small>${share(a.sum)}${NB}%</small></span></button></div>`).join('')}
        <label class="row switch">${ic('hand-coins', '', 22)}<span class="t"><b>Считать долг вам</b><small>${m(c.debt)}, ${S.debt ? 'уже в сумме' : 'сейчас не в сумме'}</small></span><input type="checkbox" role="switch" data-debt${S.debt ? ' checked' : ''} aria-label="Считать долг вам"><i class="track" aria-hidden="true"></i></label></section>
      <section class="panel">${strip('hourglass', 'На сколько хватит без доходов', '', '')}
        <div class="pills four" role="group" aria-label="Сколько уходит в месяц">${c.runway.basis.map((t, i) => `<button type="button" class="pill" data-basis="${i}" aria-pressed="${S.basis === i}">${t.replace(' ', NB)}</button>`).join('')}</div>
        <label class="field"><span class="t"><b>Трачу в месяц</b><small data-basis-note></small></span><span class="box"><input inputmode="numeric" data-plan aria-label="Трачу в месяц, ${S.cur}"><span>${S.cur}</span></span></label>
        <div class="runs" data-runway>${runway()}</div>
        <p class="keys foot">${[['russian-ruble', 'a-rub', 'Деньги'], ['tether', 'a-usdt', STABLE], ['bitcoin', 'a-btc', 'Крипта']].map(([i, k, t]) => `<span>${ic(i, k, 18)}${t}</span>`).join('')}</p></section>
      <section class="panel">${strip('trending-up', 'История', `<span data-hnote>с августа</span>`, `<span data-hval>+${m(c.total - c.history[0][1])}</span>`)}
        <div class="hist" data-hist><div class="plot">${[1000000, 1100000, 1200000, 1300000].map((v) => `<span class="gl" style="top:${Y(v)}%"><i>${short(v)}</i></span>`).join('')}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line}" fill="none" stroke="var(--text)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
          <span class="cross" hidden></span><span class="dot" style="left:100%;top:${Y(h[h.length - 1][1])}%"></span></div>
          <div class="hx" aria-hidden="true">${['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'].map((d) => `<span style="left:${X(new Date(d + 'T12:00').getTime())}%">${SH[+d.slice(5, 7) - 1]}</span>`).join('')}</div></div></section>
      <section class="panel">${strip('wallet', 'Счета и кошельки', '', String(c.accounts.length))}
        ${c.accounts.map((a, i) => `<button type="button" class="row line" ${soon('Операции счёта')}>${ic(ACC[i][0], ACC[i][1], 22)}<span class="t"><b>${a.name}</b><small>${/₽/.test(a.holds) ? a.kind : a.holds.replace(/ (?=\D*$)/, NB)}</small></span><b class="sum">${m(a.sum)}</b>${ic('chevron-right', 'dim', 18)}</button>`).join('')}</section>
      ${nav('money')}</div>`;
  };

  // ---- behaviour ------------------------------------------------------------------------------------------
  const mount = (root, screen) => {
    D = window.DATA;
    const el = root.querySelector('.scr');
    const $ = (q) => el.querySelector(q), $$ = (q) => [...el.querySelectorAll(q)];
    const again = () => { const y = scrollY; root.innerHTML = window.DIRECTIONS.pult.screens[screen](); root.querySelector('.scr').toggleAttribute('data-still', true); mount(root, screen); scrollTo(0, y); };
    let picked = null;
    setTimeout(() => el.toggleAttribute('data-still', true), 900); // the parts roll in once, when the screen opens
    const marks = () => $$('[data-pick]:not([data-open])').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pick === picked)));
    marks();
    const pick = (key, src) => {
      picked = picked === key ? null : key;
      el.toggleAttribute('data-picked', !!picked);
      $$('.big-roll [data-k], .macros [data-k]').forEach((i) => i.classList.toggle('hit', i.dataset.k === picked));
      $$('.cat, .meal').forEach((c) => c.classList.toggle('on', c.dataset.k === picked));
      $$('.cat').forEach((c) => { const s = c.querySelector('.sub'); if (s) { s.hidden = c.dataset.k !== picked; c.querySelector('[data-open]').setAttribute('aria-expanded', String(!s.hidden)); } });
      marks();
      const r = $('[data-read]'), from = picked ? src : r;
      r.querySelector('.lab').textContent = from.dataset.label;
      r.querySelector('b').textContent = from.dataset.value;
    };
    el.addEventListener('click', (e) => {
      const j = e.target.closest('[data-jump]');
      if (j) return $(`[data-at="${j.dataset.jump}"]`).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const p = e.target.closest('[data-pick]');
      if (p) return pick(p.dataset.pick, p);
      const part = e.target.closest('.big-roll .part');
      if (part) { const s = $(`[data-pick="${part.dataset.k}"]`); return s && pick(part.dataset.k, s); }
      const cur = e.target.closest('[data-cur]');
      if (cur) { S.cur = cur.dataset.cur; return again(); }
    });

    if (screen === 'diary') {
      const w = D.diary.water, log = Array.from({ length: w.ml / w.glass + 1 }, (_, i) => i * w.glass);
      const vessel = $('[data-vessel]'), sum = $('[data-water]'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
        cancelAnimationFrame(frame); const from = shown, t0 = performance.now(), box = sum.parentElement;
        box.classList.add('moved');
        const tick = (t) => { const k = calm ? 1 : Math.min(1, Math.max(0, (t - t0) / 420)); shown = Math.round((from + (to - from) * k) / 10) * 10; if (k === 1) shown = to; sum.textContent = n(shown); if (k < 1) frame = requestAnimationFrame(tick); else box.classList.remove('moved'); };
        tick(t0);
      };
      const stir = () => { count(log[log.length - 1]); vessel.classList.remove('stir'); void vessel.offsetWidth; vessel.classList.add('stir'); };
      const add = (v) => { if (v > 0) { log.push(log[log.length - 1] + v); draw(); stir(); } };
      $('[data-w]').onclick = () => add(250);
      $('[data-undo]').onclick = () => { if (log.length > 1) { log.pop(); draw(); stir(); } };
      const own = $('.own');
      $('[data-own]').onclick = (e) => { own.hidden = !own.hidden; e.currentTarget.setAttribute('aria-expanded', String(!own.hidden)); if (!own.hidden) own.querySelector('input').focus(); };
      own.onsubmit = (e) => { e.preventDefault(); add(Math.min(3000, parseInt(own.querySelector('input').value, 10) || 0)); own.hidden = true; $('[data-own]').setAttribute('aria-expanded', 'false'); };
      draw();
    }

    if (screen === 'spending') {
      const s = D.spending, names = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
      const month = (i) => {
        $$('[data-month]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.month === i)));
        $('[data-mrow]').innerHTML = `<th>${names[SH.indexOf(s.months[i].name)]}</th><td>${m(s.months[i].spent)}</td><td>${m(s.months[i].earned)}</td>`;
      };
      $$('[data-month]').forEach((b) => { b.onclick = () => { S.month = +b.dataset.month; month(S.month); }; });
      month(S.month ?? s.months.findIndex((x) => x.current));
      $$('[data-ops]').forEach((b) => { b.onclick = () => { S.ops = b.dataset.ops; $$('[data-ops]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('[data-oplist]').innerHTML = s[S.ops].map((o) => opRow(o)).join(''); }; });
    }

    if (screen === 'capital') {
      const c = D.capital, input = $('[data-plan]'), note = $('[data-basis-note]');
      const run = () => {
        const full = D.spending.months.filter((x) => !x.current), avg3 = full.slice(-3).reduce((a, x) => a + x.spent, 0) / 3;
        const v = S.basis === 0 ? plan() : S.basis === 1 ? avg3 : c.runway.usual;
        if (document.activeElement !== input) input.value = n(conv(v));
        input.readOnly = S.basis !== 0;
        note.textContent = S.basis === 0 ? `обычно уходит ${m(c.runway.usual)}` : S.basis === 1 ? 'в среднем за 3 месяца' : 'в среднем с августа, 4 месяца';
        $('[data-runway]').innerHTML = runway();
        $$('[data-basis]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.basis === S.basis)));
      };
      $$('[data-basis]').forEach((b) => { b.onclick = () => { S.basis = +b.dataset.basis; run(); }; });
      input.oninput = () => { const v = parseInt(input.value.replace(/\D/g, ''), 10); const rub = S.cur === '₽' ? v : v * RATE; if (rub >= 1000) { S.plan = rub; run(); } };
      input.onblur = run;
      run();
      $('[data-debt]').onchange = (e) => { S.debt = e.target.checked; again(); };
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

  window.DIRECTIONS.pult = {
    page: '#0a0a0b', scheme: 'dark',
    fonts: 'https://fonts.googleapis.com/css2?family=Golos+Text:wght@400..700&display=swap',
    screens: Object.fromEntries(Object.entries({ diary, spending, capital }).map(([k, f]) => [k, () => { D = window.DATA; return f(); }])), mount,
  };
}

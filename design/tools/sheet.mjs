// node design/tools/sheet.mjs <name> <picture> <picture> ... → design/shots/sheet-<name>.png, pictures side by side at half size
import fs from 'node:fs';
import { chromium, ROOT } from './lib.mjs';
const [name, ...pics] = process.argv.slice(2);
const src = (p) => `data:image/png;base64,${fs.readFileSync(`${ROOT}/shots/${p}.png`).toString('base64')}`;
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: pics.length * 410 + 20, height: 900 } });
await page.setContent(`<body style="margin:20px 0 0 20px;background:#555;display:flex;align-items:flex-start;gap:20px">${pics.map((p) => `<img width=390 src="${src(p)}">`).join('')}`);
await page.waitForLoadState('load'); await page.screenshot({ path: `${ROOT}/shots/sheet-${name}.png`, fullPage: true }); await b.close();

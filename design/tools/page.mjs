// node design/tools/page.mjs → design/shots/page: the exact files of the published page (mock-up + the frame with hours)
import fs from 'node:fs';
import { ROOT } from './lib.mjs';
const out = `${ROOT}/shots/page`; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const files = fs.readdirSync(`${ROOT}/mock`).filter((f) => /\.(html|css|js|svg|woff2|png|jpg)$/.test(f));
for (const f of files) fs.copyFileSync(`${ROOT}/mock/${f}`, `${out}/${f === 'index.html' ? 'mock.html' : f}`);
fs.copyFileSync(`${ROOT}/page/index.html`, `${out}/index.html`);
console.log(fs.readdirSync(out).join('\n'));

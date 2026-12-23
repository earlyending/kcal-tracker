// node design/tools/page.mjs → design/shots/page: the exact files of the published page (mock-up + the frame with hours)
import fs from 'node:fs';
import { ROOT } from './lib.mjs';
const out = `${ROOT}/shots/page`; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
// the text of the button «Разбор трат для Claude» comes from the docs
const doc = fs.readFileSync(`${ROOT}/../docs/SPENDING_REVIEW_PROMPT.md`, 'utf8'); fs.writeFileSync(`${ROOT}/mock/prompt.js`, `// Made by design/tools/page.mjs from docs/SPENDING_REVIEW_PROMPT.md\nwindow.PROMPT = ${JSON.stringify(/```text\r?\n([\s\S]*?)```/.exec(doc)[1].trim())};\n`);
const files = fs.readdirSync(`${ROOT}/mock`).filter((f) => /\.(html|css|js|svg|woff2|png|jpg)$/.test(f));
for (const f of files) fs.copyFileSync(`${ROOT}/mock/${f}`, `${out}/${f === 'index.html' ? 'mock.html' : f}`);
fs.copyFileSync(`${ROOT}/page/index.html`, `${out}/index.html`);
console.log(fs.readdirSync(out).join('\n'));

#!/usr/bin/env node
// node tools/dumpForLabeling.js [--dir eval/test/cvs] [--chars 1800]
// Writes eval/test/labeling_digest.txt: start of each CV text + what the parser found (no scores, no categories).
const fs = require('fs');
const path = require('path');
const { extractText } = require('../src/extract');
const { parseCv } = require('../src/parseCv');

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const ROOT = path.resolve(__dirname, '..');
const DIR = path.resolve(ROOT, opt('dir', 'eval/test/cvs'));
const CHARS = Number(opt('chars', 1800));

(async () => {
  const files = fs.readdirSync(DIR).filter((f) => /\.(pdf|docx|txt)$/i.test(f)).sort();
  const out = [];
  for (const f of files) {
    const text = await extractText(path.join(DIR, f));
    const cv = parseCv(text);
    const flat = text.replace(/\s+/g, ' ').trim();
    out.push(
      `=== ${f} | words ${text.split(/\s+/).filter(Boolean).length} | years ${cv.yearsExperience} | education ${cv.educationLevelName} ===\n` +
      `${flat.slice(0, CHARS)}${flat.length > CHARS ? ' …' : ''}\n`
    );
  }
  fs.writeFileSync(path.join(ROOT, 'eval', 'test', 'labeling_digest.txt'), out.join('\n'), 'utf8');
  console.log(`Wrote eval/test/labeling_digest.txt (${files.length} CVs)`);
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
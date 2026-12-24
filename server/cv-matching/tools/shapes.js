#!/usr/bin/env node
/**
 * Privacy-safe diagnostics for the parser. Prints only the "shape" of date lines and education lines:
 * every word that is not a month / "present" word / degree word is replaced by "w",
 * numbers longer than 4 digits (phones, ids) are replaced by "N". The output can be shared.
 *
 *   node tools/shapes.js                 CVs with 0 parsed years or unknown education
 *   node tools/shapes.js --all           every CV
 *   node tools/shapes.js --dir <folder>
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { extractText } = require('../src/extract');
const { parseCv } = require('../src/parseCv');

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};
const DIR = path.resolve(__dirname, '..', opt('dir', '../public/resumes/11/'));

const KEEP = new Set(
  `jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december
   present current currently now today to till until date ongoing since from
   janar shkurt mars prill maj qershor korrik gusht shtator tetor nëntor nentor dhjetor deri sot tani aktualisht në vazhdim vazhdim
   bachelor bachelors master masters msc bsc ba ma mba phd doctor doctorate doctoral md mbbs dds dmd pharmd diploma degree associate
   certificate high school secondary gymnasium university faculty college academy institute studies undergraduate graduate postgraduate
   engineer engineering ing dipl eng meng beng licence license
   universiteti fakulteti shkolla shkollë mesme e lartë larte diplomë diplome magjistër magjister doktor doktoraturë doktorature inxhinier inxhinieri studime
   of in and the at de la le du i të te`.split(/\s+/)
);

function shape(line) {
  return line
    .replace(/[\p{L}][\p{L}.'’-]*/gu, (w) => (KEEP.has(w.toLowerCase().replace(/\.$/, '')) ? w : 'w'))
    .replace(/\d+/g, (d) => (d.length <= 2 || /^(19|20)\d{2}$/.test(d) ? d : 'N'))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110);
}

const DATE_LINE = /\b(?:19|20)\d{2}\b/;
const EDU_LINE = /universit|college|school|faculty|bachelor|master|degree|diplom|doctor|phd|fakultet|shkoll|magjist|inxhinier|\bmd\b|mbbs|\bdds\b|\bdmd\b|\bing\b/i;

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

(async () => {
  const files = walk(DIR).filter((f) => /\.(pdf|docx|txt)$/i.test(f)).sort();
  const counter = {};
  const seen = new Map(); // text hash -> label of first file (duplicates are shown once)
  for (const f of files) {
    const parent = path.basename(path.dirname(f));
    counter[parent] = (counter[parent] || 0) + 1;
    const label = `u${parent}/cv${counter[parent]}${path.extname(f).toLowerCase()}`;
    let text;
    try { text = await extractText(f); } catch { continue; }
    const hash = crypto.createHash('sha1').update(text.replace(/\s+/g, ' ')).digest('hex');
    if (seen.has(hash)) { console.log(`${label}: same text as ${seen.get(hash)} (skipped)`); continue; }
    seen.set(hash, label);

    const cv = parseCv(text);
    if (!flag('all') && cv.yearsExperience > 0 && cv.educationLevel > 0) continue;

    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const uniq = (arr) => [...new Set(arr)].slice(0, 8);
    const dates = uniq(lines.filter((l) => DATE_LINE.test(l)).map(shape));
    const edu = uniq(lines.filter((l) => EDU_LINE.test(l)).map(shape));
    console.log(`\n=== ${label}  words ${text.split(/\s+/).length}  years ${cv.yearsExperience}  education ${cv.educationLevelName}`);
    console.log('  date lines:');
    (dates.length ? dates : ['(none found)']).forEach((s) => console.log('    ' + s));
    console.log('  education lines:');
    (edu.length ? edu : ['(none found)']).forEach((s) => console.log('    ' + s));
  }
})().catch((e) => {
  console.error('Failed:', e);
  process.exitCode = 1;
});


#!/usr/bin/env node
// node tools/inspectCv.js u11/cv5 14        -> CV from ../public/resumes/11/ (same anonymised names as checkResumes.js)
// node tools/inspectCv.js dev_02.txt 14     -> CV from eval/cvs
// options: --dir <folder>  (resumes folder, default ../public/resumes/11/)  --preview (print first 900 chars of text)
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const { extractText } = require('../src/extract');
const { parseCv } = require('../src/parseCv');
const { parseJob } = require('../src/parseJob');
const { scoreMatch } = require('../src/scoring');

const args = process.argv.slice(2);
const optIdx = args.indexOf('--dir');
const positional = args.filter((a, i) => !a.startsWith('--') && !(optIdx >= 0 && i === optIdx + 1));
const [name, jobId] = positional;
if (!name || !jobId) {
  console.error('usage: node tools/inspectCv.js <u11/cv5 | dev_02.txt> <jobId> [--preview] [--dir <folder>]');
  process.exit(1);
}

const ROOT = path.resolve(__dirname, '..');
const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });

// same labelling as checkResumes.js --anonymize: u<folder>/cv<n>, counted per folder in sorted order
function findResume(label) {
  const dir = path.resolve(ROOT, config.resumesDir);
  const counter = {};
  for (const f of walk(dir).sort().filter((x) => /\.(pdf|docx|txt)$/i.test(x))) {
    const parent = path.basename(path.dirname(f));
    counter[parent] = (counter[parent] || 0) + 1;
    if (`u${parent}/cv${counter[parent]}` === label.replace(/\.(pdf|docx|txt)$/i, '')) return f;
  }
  throw new Error(`No CV matching ${label} in ${dir}`);
}

(async () => {
  config.useEmbeddings = args.includes('--emb');
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval', 'jobs.json'), 'utf8')).find((j) => String(j.id) === jobId);
  if (!meta) throw new Error(`Unknown job ${jobId}`);
  const job = parseJob(fs.readFileSync(path.join(ROOT, 'eval', meta.file), 'utf8'), {
    education: meta.education, jobLocation: meta.location, positionName: meta.position,
  });

  const file = /^u\d+\/cv\d+/.test(name) ? findResume(name) : path.join(ROOT, 'eval', name.includes('/') ? name : path.join('cvs', name));
  const text = await extractText(file);
  const cv = parseCv(text);
  const r = await scoreMatch({ cv, job, cvText: text });

  const claimedOnly = new Set(r.claimedOnlySkills);
  console.log(`${name} vs job ${meta.id} ${meta.position}  (words: ${text.split(/\s+/).filter(Boolean).length})`);
  console.log('required skills:');
  for (const s of job.requiredSkills) {
    const st = r.missingSkills.includes(s) ? 'MISSING' : claimedOnly.has(s) ? 'claimed-only (50% credit)' : 'evidenced';
    console.log(`  ${s.padEnd(26)} ${st}`);
  }
  console.log('cv.skills      :', JSON.stringify(cv.skills));
  console.log('evidencedSkills:', JSON.stringify(cv.evidencedSkills));
  console.log('total score    :', r.total, `(semantic method: ${r.semanticMethod})`);
  if (args.includes('--preview')) console.log('\n--- first 900 characters (local use only, do not paste) ---\n' + text.slice(0, 900));
  if (args.includes('--dates')) {
    const Ls = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const cut = (s) => (s || '').slice(0, 45);
    console.log('\n--- date lines with neighbours (redact names before pasting) ---');
    Ls.forEach((l, i) => {
      if (/(19|20)\d{2}|present|current/i.test(l)) console.log(`[${i}] ${cut(Ls[i - 1])}\n     >> ${cut(l)}\n     ${cut(Ls[i + 1])}`);
    });
    console.log('parsed yearsExperience:', cv.yearsExperience);
  }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
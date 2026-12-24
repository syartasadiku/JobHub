#!/usr/bin/env node
// node tools/validateTestSet.js -> checks test set and eval.js, scores nothing
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');

const ROOT = path.resolve(__dirname, '..');
const T = path.join(ROOT, 'eval', 'test');
const errors = [];
const warns = [];

const jobs = JSON.parse(fs.readFileSync(path.join(T, 'jobs.json'), 'utf8'));
const jobIds = jobs.map((j) => String(j.id));
jobs.forEach((j) => { if (!fs.existsSync(path.join(ROOT, 'eval', j.file))) errors.push(`job file missing: ${j.file}`); });
const cvs = fs.readdirSync(path.join(T, 'cvs')).filter((f) => /\.(pdf|docx|txt)$/i.test(f)).sort();
const rows = Papa.parse(fs.readFileSync(path.join(T, 'ground_truth.csv'), 'utf8'), { header: true, skipEmptyLines: true }).data;

const seen = new Map();
for (const r of rows) {
  const cv = String(r.cv || '').trim();
  const job = String(r.job || '').trim();
  const rel = String(r.relevance ?? '').trim();
  const k = `${cv}|${job}`;
  if (seen.has(k)) errors.push(`duplicate row ${k}`);
  seen.set(k, Number(rel));
  if (!/^[0-3]$/.test(rel)) errors.push(`bad relevance "${rel}" for ${k}`);
  if (!cvs.includes(cv)) errors.push(`row for unknown CV ${cv}`);
  if (!jobIds.includes(job)) errors.push(`row for unknown job ${job}`);
}
for (const cv of cvs) for (const j of jobIds) if (!seen.has(`${cv}|${j}`)) errors.push(`missing row ${cv}|${j}`);

console.log(`CVs: ${cvs.length}  jobs: ${jobIds.length}  label rows: ${rows.length}\n`);
console.log('job  position                          L3  L2  L1  L0   relevant(>=2)');
for (const j of jobs) {
  const c = [0, 0, 0, 0];
  cvs.forEach((cv) => { const v = seen.get(`${cv}|${j.id}`); if (v >= 0 && v <= 3) c[v]++; });
  const rel = c[2] + c[3];
  console.log(`${String(j.id).padStart(3)}  ${String(j.position).padEnd(32)} ${c[3]}   ${c[2]}   ${c[1]}  ${String(c[0]).padStart(2)}   ${rel}`);
  if (rel < 3) warns.push(`job ${j.id} ${j.position} has only ${rel} relevant CVs: drop it or add CVs`);
}

const ev = fs.readFileSync(path.join(ROOT, 'eval', 'eval.js'), 'utf8');
const needs = [
  ['label quotes are stripped', 'replace(/^"|"$/g'],
  ['empty labels are rejected', 'Bad or empty relevance'],
  ['--cvs option', "opt('cvs'"],
  ['--jobs option', "opt('jobs'"],
  ['CV folder is read from --cvs', 'readdirSync(CV_DIR)'],
  ['CV files are read from --cvs', 'path.join(CV_DIR, f)'],
];
for (const [what, needle] of needs) if (!ev.includes(needle)) errors.push(`eval.js is missing: ${what}`);

warns.forEach((w) => console.log('WARNING:', w));
if (errors.length) {
  console.log(`\n${errors.length} ERRORS:`);
  errors.slice(0, 25).forEach((e) => console.log('  ' + e));
  process.exit(1);
}
console.log('\nOK: label file and eval.js are consistent. Safe to freeze.');
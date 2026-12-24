#!/usr/bin/env node
/**
 * node tools/sampleKaggle.js
 * Needs: eval/kaggle_raw (unzipped Kaggle dataset) and eval/test/jobs.json (from tools/exportJobs.js)
 * Writes: eval/test/cvs/t_001.pdf ..., eval/test/mapping.csv (keep private), eval/test/ground_truth.csv
 */
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');

const ROOT = path.resolve(__dirname, '..');
const RAW = path.join(ROOT, 'eval', 'kaggle_raw');
const OUT = path.join(ROOT, 'eval', 'test');
const SEED = 2026;

// job id -> Kaggle categories, how many CVs, optional text filter (only selects CVs, never uses scores).
// "also" = other jobs that this CV is close enough to that you grade them yourself.
const PICKS = [
  { job: 4,  cats: ['ADVOCATE'], n: 5 },
  { job: 7,  cats: ['FINANCE', 'ACCOUNTANT', 'BANKING'], n: 5 },
  { job: 8,  cats: ['INFORMATION-TECHNOLOGY'], n: 5, must: /database|sql|oracle/i },
  { job: 9,  cats: ['AVIATION'], n: 3, must: /pilot/i, also: [10] },
  { job: 10, cats: ['AVIATION'], n: 3, must: /flight attendant|cabin crew/i, also: [9] },
  { job: 11, cats: ['DESIGNER', 'ARTS', 'DIGITAL-MEDIA'], n: 5 },
  { job: 12, cats: ['SALES', 'BPO'], n: 4, must: /telemarket|call cent|outbound|cold call/i },
];
const DISTRACTORS = { cats: ['CHEF', 'TEACHER', 'HR', 'CONSTRUCTION', 'AUTOMOBILE', 'FITNESS', 'AGRICULTURE', 'HEALTHCARE'], n: 6 };

function rng(seed) { // mulberry32
  let a = seed;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = rng(SEED);
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : [p]; });
const norm = (s) => String(s || '').trim().toUpperCase();

const jobsFile = path.join(OUT, 'jobs.json');
if (!fs.existsSync(jobsFile)) throw new Error('eval/test/jobs.json not found. Run: node tools/exportJobs.js 4 7 8 9 10 11 12');
const jobIds = JSON.parse(fs.readFileSync(jobsFile, 'utf8')).map((j) => Number(j.id));

const files = walk(RAW);
const csvPath = files.find((f) => /Resume\.csv$/i.test(f));
if (!csvPath) throw new Error('Resume.csv not found under eval/kaggle_raw');
const pdfById = new Map(files.filter((f) => /\.pdf$/i.test(f)).map((f) => [path.basename(f, '.pdf'), f]));
const rows = Papa.parse(fs.readFileSync(csvPath, 'utf8'), { header: true, skipEmptyLines: true }).data
  .filter((r) => r.ID && r.Category && pdfById.has(String(r.ID)));
console.log(`CSV rows with a matching PDF: ${rows.length} (PDF files: ${pdfById.size})`);

const used = new Set();
function draw(cats, n, must) {
  const set = cats.map(norm);
  let pool = rows.filter((r) => set.includes(norm(r.Category)) && !used.has(r.ID));
  if (must) pool = pool.filter((r) => must.test(r.Resume_str || ''));
  return shuffle(pool).slice(0, n);
}

const chosen = [];
for (const p of PICKS) {
  if (!jobIds.includes(p.job)) { console.warn(`Job ${p.job} not exported, skipped`); continue; }
  const take = draw(p.cats, p.n, p.must);
  if (take.length < p.n) console.warn(`WARNING: only ${take.length}/${p.n} CVs found for job ${p.job}`);
  take.forEach((r) => { used.add(r.ID); chosen.push({ r, grade: [p.job, ...(p.also || [])] }); });
}
draw(DISTRACTORS.cats, DISTRACTORS.n).forEach((r) => { used.add(r.ID); chosen.push({ r, grade: [] }); });

fs.mkdirSync(path.join(OUT, 'cvs'), { recursive: true });
const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
const mapping = ['cv,category,original_id'];
const truth = ['cv,job,relevance,rationale'];
let toGrade = 0;
shuffle(chosen).forEach(({ r, grade }, i) => {
  const name = `t_${String(i + 1).padStart(3, '0')}.pdf`;
  fs.copyFileSync(pdfById.get(String(r.ID)), path.join(OUT, 'cvs', name));
  mapping.push([name, r.Category, r.ID].map(q).join(','));
  for (const j of jobIds) {
    const gradeIt = grade.includes(j);
    if (gradeIt) toGrade++;
    truth.push([name, j, gradeIt ? '' : 0, gradeIt ? '' : 'different field (auto)'].map(q).join(','));
  }
});
fs.writeFileSync(path.join(OUT, 'mapping.csv'), mapping.join('\n'), 'utf8');
fs.writeFileSync(path.join(OUT, 'ground_truth.csv'), truth.join('\n'), 'utf8');
console.log(`Wrote ${chosen.length} CVs to eval/test/cvs. You must grade ${toGrade} blank rows in eval/test/ground_truth.csv`);
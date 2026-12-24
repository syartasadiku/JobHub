#!/usr/bin/env node
/**
 * node tools/extendTestSet.js           dry run: counts and the first words of each pick, copies nothing
 * node tools/extendTestSet.js --write   adds CVs, rebuilds ground_truth.csv for the jobs in eval/test/jobs.json,
 *                                       writes eval/test/new_digest.txt (upload it for labelling)
 */
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');
const { extractText } = require('../src/extract');
const { parseCv } = require('../src/parseCv');

const ROOT = path.resolve(__dirname, '..');
const RAW = path.join(ROOT, 'eval', 'kaggle_raw');
const OUT = path.join(ROOT, 'eval', 'test');
const WRITE = process.argv.includes('--write');

const IT = [8, 13, 15];
// group = jobs the CV could plausibly fit, graded by hand; every other job is pre-filled with 0.
const SPECS = [
  { job: 7,  tier: 'strong',  group: [7, 5], win: 80,  n: 4, re: /financ(e|ial)\s+(manager|director|controller)|controller|accounting manager/i },
  { job: 7,  tier: 'partial', group: [7, 5], win: 60,  n: 2, re: /financial analyst|senior accountant|\baccountant\b/i },
  { job: 5,  tier: 'strong',  group: [5, 7], win: 80,  n: 4, re: /chief executive|\bceo\b|managing director|general manager|(?<!vice )(?<!vice-)(?<!assistant )\bpresident\b/i },
  { job: 5,  tier: 'partial', group: [5, 7], win: 80,  n: 3, re: /vice president|\bvp\b|\bcoo\b|chief (operating|financial|technology) officer/i },
  { job: 8,  tier: 'strong',  group: IT, win: 250, n: 4, re: /\b(database|dba|data (engineer|warehous\w*|architect))\b/i },
  { job: 15, tier: 'strong',  group: IT, win: 150, n: 4, re: /network (administrator|engineer|admin)|systems? administrator|sysadmin/i },
  { job: 13, tier: 'strong',  group: IT, win: 200, n: 3, re: /telecom|wireless|\brf\b|voip/i },
  { job: 15, tier: 'partial', group: IT, win: 150, n: 2, re: /help ?desk|desktop support|\bit support\b|technical support/i },
  { job: 11, tier: 'strong',  group: [11], win: 80, n: 4, re: /graphic design/i },
  { job: 11, tier: 'partial', group: [11], win: 80, n: 2, re: /web design|art director|illustrat|multimedia|fashion design/i },
  { job: 12, tier: 'strong',  group: [12], win: 500, n: 4, re: /telemarket|outbound|cold[- ]call|inside sales|phone sales|appointment setter/i },
  { job: 12, tier: 'partial', group: [12], win: 60,  n: 2, re: /sales (representative|associate|consultant)|account executive/i },
];

// my labels for the existing CVs against the new jobs (anything not listed becomes 0 "different field (auto)")
const NEW_JOB_LABELS = {
  't_003.pdf|15': [3, 'Cisco network administration with routers switching and user accounts'],
  't_003.pdf|13': [1, 'Cisco routers and switching but IT support level not telecom engineering'],
  't_006.pdf|15': [1, 'IT generalist and programmer with security awareness'],
  't_006.pdf|13': [1, 'telecom mentioned in summary but experience is COBOL and procurement'],
  't_016.pdf|15': [1, 'IT director with network design but management level'],
  't_034.pdf|15': [2, 'LAN WAN servers backup and security but executive level'],
  't_034.pdf|13': [2, 'VoIP PBX and wireless systems but executive level'],
  't_026.pdf|13': [1, 'avionics technician with MATLAB and AutoCAD but not telecom engineering'],
  't_034.pdf|5': [2, 'CTO with acquisitions and team leadership but IT scope'],
  't_029.pdf|5': [1, 'government relations director leading teams'],
  't_016.pdf|5': [1, 'senior IT director with budget and staff'],
  't_020.pdf|5': [1, 'bank branch manager'],
  't_023.pdf|5': [1, 'senior manager customer support with company-wide sales'],
  't_024.pdf|5': [1, 'sales director'],
  't_031.pdf|5': [1, 'nonprofit director reporting to a board'],
};

function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(2027);
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : [p]; });
const readCsv = (f) => Papa.parse(fs.readFileSync(f, 'utf8'), { header: true, skipEmptyLines: true }).data;

(async () => {
  const files = walk(RAW);
  const csvFile = files.find((f) => /Resume\.csv$/i.test(f));
  const pdfById = new Map(files.filter((f) => /\.pdf$/i.test(f)).map((f) => [path.basename(f, '.pdf'), f]));
  const kaggle = readCsv(csvFile).filter((r) => r.ID && pdfById.has(String(r.ID)));
  const jobIds = JSON.parse(fs.readFileSync(path.join(OUT, 'jobs.json'), 'utf8')).map((j) => Number(j.id));
  const mapping = readCsv(path.join(OUT, 'mapping.csv'));
  const used = new Set(mapping.map((m) => String(m.original_id)));

  const chosen = [];
  for (const s of SPECS) {
    const pool = kaggle.filter((r) => !used.has(String(r.ID)) && s.re.test(String(r.Resume_str || '').slice(0, s.win)));
    const take = shuffle(pool).slice(0, s.n);
    console.log(`job ${String(s.job).padStart(2)} ${s.tier.padEnd(7)} pool ${String(pool.length).padStart(3)}  taking ${take.length}/${s.n}`);
    take.forEach((r) => {
      used.add(String(r.ID));
      chosen.push({ r, group: s.group });
      if (!WRITE) console.log('      ', String(r.Resume_str).replace(/\s+/g, ' ').slice(0, 60));
    });
  }
  if (!WRITE) { console.log(`\nDry run only (${chosen.length} new CVs). Run with --write to apply.`); return; }

  const truthFile = path.join(OUT, 'ground_truth.csv');
  const backup = path.join(OUT, 'ground_truth.before_extend.csv');
  if (!fs.existsSync(backup)) fs.copyFileSync(truthFile, backup);
  const old = readCsv(backup);
  const oldMap = new Map(old.map((r) => [`${r.cv}|${r.job}`, r]));
  const existing = [...new Set(old.map((r) => r.cv))];

  const rows = [];
  for (const cv of existing) for (const j of jobIds) {
    const k = `${cv}|${j}`;
    if (oldMap.has(k)) { rows.push(oldMap.get(k)); continue; }
    const [rel, why] = NEW_JOB_LABELS[k] || [0, 'different field (auto)'];
    rows.push({ cv, job: String(j), relevance: String(rel), rationale: why });
  }

  let next = Math.max(...existing.map((c) => Number(c.match(/\d+/)[0]))) + 1;
  const digest = [];
  for (const { r, group } of shuffle(chosen)) {
    const name = `t_${String(next++).padStart(3, '0')}.pdf`;
    const dest = path.join(OUT, 'cvs', name);
    fs.copyFileSync(pdfById.get(String(r.ID)), dest);
    mapping.push({ cv: name, category: r.Category, original_id: r.ID });
    for (const j of jobIds) {
      const gradeIt = group.includes(j);
      rows.push({ cv: name, job: String(j), relevance: gradeIt ? '' : '0', rationale: gradeIt ? '' : 'different field (auto)' });
    }
    const text = await extractText(dest);
    const cv = parseCv(text);
    const flat = text.replace(/\s+/g, ' ').trim();
    digest.push(`=== ${name} | words ${text.split(/\s+/).filter(Boolean).length} | years ${cv.yearsExperience} | education ${cv.educationLevelName} ===\n${flat.slice(0, 1500)}${flat.length > 1500 ? ' …' : ''}\n`);
  }

  fs.writeFileSync(truthFile, Papa.unparse(rows, { quotes: true }), 'utf8');
  fs.writeFileSync(path.join(OUT, 'mapping.csv'), Papa.unparse(mapping, { quotes: true }), 'utf8');
  fs.writeFileSync(path.join(OUT, 'new_digest.txt'), digest.join('\n'), 'utf8');
  console.log(`Added ${chosen.length} CVs. Jobs in ground_truth.csv: ${jobIds.join(', ')}. Upload eval/test/new_digest.txt for labelling.`);
})().catch((e) => { console.error(e); process.exitCode = 1; });
#!/usr/bin/env node
/**
 * Checks every CV in a folder: can the text be extracted, what does the parser find,
 * and (optionally) how do the CVs score against a job.
 *
 *   node tools/checkResumes.js                          check all CVs in ../public/resumes/11/
 *   node tools/checkResumes.js --anonymize              hide file names (use this before pasting output anywhere)
 *   node tools/checkResumes.js --job 14                 also rank all CVs against job 14 (14, 2, 3 or 16)
 *   node tools/checkResumes.js --matrix                 score every CV against all evaluation jobs
 *   node tools/checkResumes.js --only 11/ --preview     show the first 400 characters of the extracted text (local use only)
 *   options: --dir <folder>  --top <n>  --threshold <n>  --no-embeddings
 *
 * Saved (UTF-8) in tools/: resume_check.csv, job_<id>_ranking.csv, matrix.csv
 */
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const { extractText } = require('../src/extract');
const { parseCv } = require('../src/parseCv');
const { parseJob } = require('../src/parseJob');
const { scoreMatch } = require('../src/scoring');

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};

const ROOT = path.resolve(__dirname, '..');
const DIR = path.resolve(ROOT, opt('dir', '../public/resumes/11/'));
const MIN_WORDS = 50; // same limit as src/matcher.js: below this a CV is not scored
const THRESHOLD = Number(opt('threshold', 50)); // display cutoff for the matrix "best" column, not a validated value
const THIS_YEAR = new Date().getFullYear();
if (flag('no-embeddings')) config.useEmbeddings = false;

// flags that are information only and do not turn the status into WARN
const INFO_FLAGS = ['language', 'no-dictionary', 'no-education', 'future-dates'];

// ---------------------------------------------------------------- helpers
const SQ = new Set('dhe në të për me nga një është punë përvojë arsimi arsimimi universiteti shkolla fakulteti gjuhët aftësi aftësitë eksperienca kualifikime vitet viti diploma dega pozicioni kompania prill korrik qershor tetor nëntor dhjetor janar shkurt mars gusht shtator pune pervoje aftesi gjuhet'.split(' '));
const EN = new Set('the and of with experience education university skills work for to in responsible developed managed team project projects years language languages present summary profile'.split(' '));

function detectLanguage(text) {
  const words = text.toLowerCase().split(/[^a-zà-ÿëçÿ]+/).filter(Boolean);
  let sq = 0, en = 0;
  for (const w of words) { if (SQ.has(w)) sq++; if (EN.has(w)) en++; }
  if (sq + en < 6) return 'unknown';
  if (sq > en * 1.5) return 'sq';
  if (en > sq * 1.5) return 'en';
  return 'mixed';
}

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const writeCsv = (file, header, rows) =>
  fs.writeFileSync(path.join(__dirname, file), [header.join(','), ...rows.map((r) => r.map(csv).join(','))].join('\n'), 'utf8');

function loadJobs() {
  const jobsMeta = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval', 'jobs.json'), 'utf8'));
  const parse = (j) =>
    parseJob(fs.readFileSync(path.join(ROOT, 'eval', j.file), 'utf8'), {
      education: j.education,
      jobLocation: j.location,
      positionName: j.position,
    });
  return { jobsMeta, parse };
}

// CVs below MIN_WORDS are not scored (same rule as the portal)
async function scoreDoc(d, job) {
  if (d.words < MIN_WORDS) return null;
  return scoreMatch({ cv: d.cv, job, cvText: d.text });
}

// ---------------------------------------------------------------- main
(async () => {
  if (!fs.existsSync(DIR)) {
    console.error(`Folder not found: ${DIR}\nUse --dir <folder> to point to your resumes.`);
    process.exit(1);
  }
  const all = walk(DIR).sort();
  const supported = all.filter((f) => /\.(pdf|docx|txt)$/i.test(f));
  const unsupported = all.filter((f) => !/\.(pdf|docx|txt)$/i.test(f));
  const only = opt('only', '');

  // display names (anonymised if requested)
  const counter = {};
  const label = new Map();
  for (const f of supported) {
    const rel = path.relative(DIR, f);
    const parent = path.basename(path.dirname(f));
    counter[parent] = (counter[parent] || 0) + 1;
    label.set(f, flag('anonymize') ? `u${parent}/cv${counter[parent]}${path.extname(f).toLowerCase()}` : rel.replace(/\\/g, '/'));
  }
  const files = supported.filter((f) => !only || label.get(f).includes(only) || f.includes(only));

  console.log(`Folder: ${flag('anonymize') ? '(hidden)' : DIR}`);
  console.log(`Found ${all.length} files: ${supported.length} readable (pdf/docx/txt), ${unsupported.length} not supported`);
  if (unsupported.length) {
    const byExt = {};
    unsupported.forEach((f) => { const e = path.extname(f).toLowerCase() || '(none)'; byExt[e] = (byExt[e] || 0) + 1; });
    console.log('  not supported (convert to PDF/DOCX):', JSON.stringify(byExt));
  }

  const rows = [];
  const docs = [];
  for (const f of files) {
    const name = label.get(f);
    const row = { file: name, words: 0, lang: '', skills: 0, years: 0, edu: '', status: 'OK', flags: [] };
    try {
      const text = await extractText(f);
      const words = text.split(/\s+/).filter(Boolean);
      row.words = words.length;
      row.lang = detectLanguage(text);
      const cv = parseCv(text);
      row.skills = cv.skills.length;
      row.years = cv.yearsExperience;
      row.edu = cv.educationLevelName;

      const singles = words.filter((w) => w.length === 1 && !/^[aAiI0-9&|-]$/.test(w)).length;
      if (words.length < MIN_WORDS) { row.status = 'FAIL'; row.flags.push('no-text (scanned image? OCR not supported)'); }
      else if (words.length < 150) row.flags.push('very-short');
      if (words.length >= MIN_WORDS && singles / words.length > 0.15) row.flags.push('garbled-layout');
      if ((text.match(/\uFFFD/g) || []).length > 5) row.flags.push('encoding-problem');
      if (words.length >= 150 && cv.yearsExperience === 0) row.flags.push('no-experience-years');
      if (/\b(0?[1-9]|1[0-2])[\/.]\s?(19|20)\d{2}\b/.test(text) && cv.yearsExperience === 0) row.flags.push('numeric-dates-but-no-years');
      if (words.length >= 150 && cv.skills.length === 0) row.flags.push('no-dictionary-skills');
      if (words.length >= 150 && cv.educationLevel === 0) row.flags.push('no-education-detected');
      if ((text.match(/(?<!\d)(?:19|20)\d{2}(?!\d)/g) || []).some((y) => Number(y) > THIS_YEAR)) row.flags.push('future-dates');
      if (row.lang === 'sq' || row.lang === 'mixed') row.flags.push(`language:${row.lang}`);
      if (row.status !== 'FAIL' && row.flags.some((x) => !INFO_FLAGS.some((p) => x.startsWith(p)))) row.status = 'WARN';

      docs.push({ name, text, cv, words: words.length });
      if (flag('preview')) console.log(`\n--- preview ${name} (local use only, do not paste) ---\n${text.slice(0, 400)}\n`);
    } catch (err) {
      row.status = 'FAIL';
      row.flags.push(`error: ${String(err.message).split('\n')[0].slice(0, 70)}`);
    }
    rows.push(row);
  }

  console.table(rows.map((r) => ({ file: r.file, words: r.words, lang: r.lang, skills: r.skills, years: r.years, edu: r.edu, status: r.status, flags: r.flags.join('; ') })));

  const count = (s) => rows.filter((r) => r.status === s).length;
  const flagCount = {};
  rows.forEach((r) => r.flags.forEach((x) => { const k = x.split(':')[0].split('(')[0].trim(); flagCount[k] = (flagCount[k] || 0) + 1; }));
  console.log(`\nSUMMARY: ${rows.length} CVs checked | OK ${count('OK')} | WARN ${count('WARN')} | FAIL ${count('FAIL')}`);
  console.log('flags:', JSON.stringify(flagCount));
  console.log('languages:', JSON.stringify(rows.reduce((a, r) => ((a[r.lang || 'n/a'] = (a[r.lang || 'n/a'] || 0) + 1), a), {})));

  writeCsv(
    'resume_check.csv',
    ['file', 'words', 'lang', 'skills', 'years', 'education', 'status', 'flags'],
    rows.map((r) => [r.file, r.words, r.lang, r.skills, r.years, r.edu, r.status, r.flags.join('; ')])
  );
  console.log('Saved tools/resume_check.csv');

  // ------------------------------------------------------------ optional scoring
  const wantJob = opt('job', '');
  if ((wantJob || flag('matrix')) && !docs.length) console.log('\nNo readable CVs to score.');

  if (wantJob && docs.length) {
    const { jobsMeta, parse } = loadJobs();
    const meta = jobsMeta.find((j) => String(j.id) === wantJob);
    if (!meta) { console.error(`Unknown job. Available: ${jobsMeta.map((j) => j.id).join(', ')}`); process.exit(1); }
    const job = parse(meta);
    console.log(`\nRANKING against job ${meta.id} (${meta.position})`);
    console.log(`  required skills: ${job.requiredSkills.join(', ') || '(none found)'}`);
    console.log(`  preferred skills: ${job.preferredSkills.join(', ') || '(none)'} | minYears: ${job.minYears} | education level: ${job.educationLevelName} | location: ${job.location}`);

    const scored = [];
    for (const d of docs) {
      const r = await scoreDoc(d, job);
      if (!r) { scored.push({ file: d.name, score: null, note: `not scored (< ${MIN_WORDS} words)` }); continue; }
      scored.push({
        file: d.name,
        score: r.total,
        semantic: r.breakdown.semantic,
        skills: r.breakdown.skills,
        experience: r.breakdown.experience,
        education: r.breakdown.education,
        location: r.breakdown.location,
        matched: `${r.matchedSkills.length}/${r.matchedSkills.length + r.missingSkills.length}`,
        claimedOnly: r.claimedOnlySkills.length,
      });
    }
    scored.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    const top = scored.slice(0, Number(opt('top', 20)));
    console.table(top.map((s, i) => ({ rank: s.score == null ? '-' : i + 1, ...s, score: s.score ?? '' })));
    console.log('  matched = required skills found anywhere in the CV; claimedOnly = of those, only listed (half credit)');
    writeCsv(
      `job_${meta.id}_ranking.csv`,
      ['rank', 'file', 'score', 'semantic', 'skills', 'experience', 'education', 'location', 'matched', 'claimedOnly', 'note'],
      scored.map((s, i) => [s.score == null ? '' : i + 1, s.file, s.score ?? '', s.semantic ?? '', s.skills ?? '', s.experience ?? '', s.education ?? '', s.location ?? '', s.matched ?? '', s.claimedOnly ?? '', s.note ?? ''])
    );
    console.log(`Saved tools/job_${meta.id}_ranking.csv`);
  }

  if (flag('matrix') && docs.length) {
    const { jobsMeta, parse } = loadJobs();
    console.log(`\nMATRIX: score of every CV against each evaluation job (CVs under ${MIN_WORDS} words are not scored)`);
    console.log(`  "best" uses a display cutoff of ${THRESHOLD} (change with --threshold); it is not a validated threshold`);
    const jobs = jobsMeta.map((j) => ({ j, parsed: parse(j) }));
    const out = [];
    for (const d of docs) {
      const row = { file: d.name };
      let best = null;
      for (const { j, parsed } of jobs) {
        const r = await scoreDoc(d, parsed);
        row[j.position] = r ? r.total : '';
        if (r && (!best || r.total > best.t)) best = { t: r.total, p: j.position };
      }
      row.best = !best ? '(not scored)' : best.t >= THRESHOLD ? best.p : `(none >= ${THRESHOLD})`;
      out.push(row);
    }
    console.table(out);
    const cols = ['file', ...jobs.map(({ j }) => j.position), 'best'];
    writeCsv('matrix.csv', cols, out.map((r) => cols.map((c) => r[c] ?? '')));
    console.log('Saved tools/matrix.csv');
  }
})().catch((e) => {
  console.error('Check failed:', e);
  process.exitCode = 1;
});
#!/usr/bin/env node
/**
 * Checks every CV file in a folder: can the text be extracted, is it readable,
 * what does the parser find (skills, years, education), which language is it?
 *
 *   node src/checkResumes.js ../public/resumes                 overview table + problems
 *   node src/checkResumes.js ../public/resumes --show Blend    print the extracted text of matching files
 *   node src/checkResumes.js ../public/resumes --dump          save extracted text to samples/extracted/
 *   node src/checkResumes.js ../public/resumes --job 14        also rank all CVs against job post 14 (needs the DB)
 *   add --no-embeddings to skip the embedding model when using --job
 */
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { extractText } = require('./extract');
const { parseCv } = require('./parseCv');

const args = process.argv.slice(2);
const VALUE_OPTS = ['show', 'job', 'top'];
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d = null) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};
const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALUE_OPTS.includes(args[i - 1].slice(2))));
const root = path.resolve(positional[0] || config.resumesDir);

const SUPPORTED = ['.pdf', '.docx', '.txt'];

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else out.push(p);
  }
  return out;
}

const EN = new Set('the and of to in with for at by from as is are was were have has had this that on an or be it our your their experience work skills education'.split(' '));
const SQ = new Set('dhe në për me të nga një është si ose që ka kam kemi punë përvojë aftësi arsimi shkollë universiteti drejtor menaxher'.split(' '));

function languageOf(text) {
  const tokens = text.toLowerCase().match(/\p{L}+/gu) || [];
  let en = 0, sq = 0;
  for (const t of tokens) {
    if (EN.has(t)) en++;
    if (SQ.has(t)) sq++;
  }
  if (en + sq < 5) return '?';
  if (sq > en * 0.6) return sq > en * 1.5 ? 'sq' : 'mixed';
  return 'en';
}

function qualityNotes(text) {
  const notes = [];
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return ['no text (scanned image?)'];
  if (text.length < 300) notes.push('very short text');
  const letters = text.match(/\p{L}+/gu) || [];
  const single = letters.filter((t) => t.length === 1).length;
  if (letters.length > 30 && single / letters.length > 0.25) notes.push('letters split apart (bad extraction)');
  if ((text.match(/\uFFFD/g) || []).length > 5) notes.push('encoding problems');
  return notes;
}

(async () => {
  if (!fs.existsSync(root)) {
    console.error(`Folder not found: ${root}`);
    process.exit(1);
  }
  const files = walk(root).sort();
  console.log(`Folder: ${root}\nFiles found: ${files.length}\n`);

  const rows = [];
  const texts = new Map();

  for (const f of files) {
    const rel = path.relative(root, f);
    const ext = path.extname(f).toLowerCase();
    const row = { file: rel, kb: Math.round(fs.statSync(f).size / 1024), chars: 0, lang: '', skills: 0, years: 0, edu: '', notes: [] };
    if (!SUPPORTED.includes(ext)) {
      row.notes.push(`unsupported type ${ext || '(none)'}`);
      rows.push(row);
      continue;
    }
    try {
      const text = await extractText(f);
      texts.set(rel, text);
      const cv = parseCv(text);
      row.chars = text.length;
      row.lang = languageOf(text);
      row.skills = cv.skills.length;
      row.years = cv.yearsExperience;
      row.edu = cv.educationLevelName;
      row.notes.push(...qualityNotes(text));
      if (text.length >= 300) {
        if (!cv.skills.length) row.notes.push('no known skills found');
        if (!cv.yearsExperience) row.notes.push('no experience dates found');
        if (cv.educationLevel === 0) row.notes.push('education level not recognised');
        if (row.lang === 'sq' || row.lang === 'mixed') row.notes.push('Albanian text: dictionary is English only');
      }
    } catch (err) {
      row.notes.push(`FAILED: ${String(err.message).split('\n')[0]}`);
    }
    rows.push(row);
  }

  console.table(rows.map((r) => ({ file: r.file, kb: r.kb, chars: r.chars, lang: r.lang, skills: r.skills, years: r.years, edu: r.edu, problems: r.notes.length })));

  const bad = rows.filter((r) => r.notes.length);
  const failed = rows.filter((r) => r.notes.some((n) => /FAILED|unsupported|no text/.test(n)));
  console.log(`Summary: ${rows.length} files, ${rows.length - bad.length} without problems, ${bad.length} with notes, ${failed.length} unusable.`);
  if (bad.length) {
    console.log('\nProblems:');
    for (const r of bad) console.log(`  ${r.file}\n     - ${r.notes.join('\n     - ')}`);
  }

  const showKey = opt('show');
  if (showKey) {
    for (const [rel, text] of texts) {
      if (rel.toLowerCase().includes(showKey.toLowerCase())) {
        console.log(`\n${'='.repeat(70)}\n${rel}\n${'='.repeat(70)}\n${text}`);
      }
    }
  }

  if (flag('dump')) {
    const out = path.join(__dirname, '..', 'samples', 'extracted');
    for (const [rel, text] of texts) {
      const target = path.join(out, `${rel}.txt`);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
    }
    console.log(`\nExtracted text saved to ${out}`);
  }

  const jobId = opt('job');
  if (jobId) {
    if (flag('no-embeddings')) config.useEmbeddings = false;
    const { loadJob } = require('./matcher');
    const { parseJob } = require('./parseJob');
    const { scoreMatch } = require('./scoring');
    const jobRow = await loadJob(Number(jobId));
    const job = parseJob(jobRow.jobSummary, { education: jobRow.education, jobLocation: jobRow.jobLocation, positionName: jobRow.positionName });
    console.log(`\nRanking of all readable CVs for job ${jobId} (${jobRow.positionName}), required skills: ${job.requiredSkills.join(', ') || '-'}`);
    const ranked = [];
    for (const [rel, text] of texts) {
      if (text.length < 100) continue;
      const r = await scoreMatch({ cv: parseCv(text), job, cvText: text });
      ranked.push({ file: rel, score: r.total, matched: r.matchedSkills.length, missing: r.missingSkills.length, sem: r.breakdown.semantic, skills: r.breakdown.skills, exp: r.breakdown.experience });
    }
    ranked.sort((a, b) => b.score - a.score);
    console.table(ranked.slice(0, Number(opt('top', 15))));
    try { await require('./db').end(); } catch (_) {}
  }
})().catch((e) => {
  console.error('Error:', e.message);
  process.exitCode = 1;
});
#!/usr/bin/env node
// PK5 explanation checks on the TEST set.  Run from cv-matching/ :  node eval/pk5.js
//   node eval/pk5.js [cvsDir] [ground_truth.csv] [jobs.json]
// For every labelled (CV, position) pair it scores the pair with scoreMatch and checks:
//   1 Completeness      : the result has the five components (numbers) and the skill lists
//   2 Consistency       : sum of weight*component / sum of weights = total  (tolerance 0.06;
//                         education left out when the CV has no detectable education)
//   3 Verifiability     : every matched skill occurs in the CV text (name or alias from data/skills.csv)
//                         and no "missing" skill occurs in it
// Pairs that fail are listed so you can inspect them.  Nothing is invented: it prints counts only.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const config = require(path.join(ROOT, 'src/config'));
const { extractText } = require(path.join(ROOT, 'src/extract'));
const { parseCv } = require(path.join(ROOT, 'src/parseCv'));
const { parseJob } = require(path.join(ROOT, 'src/parseJob'));
const { scoreMatch } = require(path.join(ROOT, 'src/scoring'));

const firstExisting = (c) => c.find((p) => p && fs.existsSync(p));
const cvDir = process.argv[2] || firstExisting([path.join(ROOT, 'test/cvs'), path.join(ROOT, 'eval/test/cvs')]);
const gtFile = process.argv[3] || firstExisting([path.join(ROOT, 'eval/test/ground_truth.csv')]);
const jobsFile = process.argv[4] || firstExisting([path.join(ROOT, 'eval/test/jobs.json'), path.join(ROOT, 'eval/jobs_test.json'), path.join(ROOT, 'eval/jobs.json')]);
console.log('cvs:', cvDir, '| labels:', gtFile, '| jobs:', jobsFile);
if (!cvDir || !gtFile || !jobsFile) { console.log('Could not find one of the inputs; pass them as arguments.'); process.exit(1); }

const jobsMeta = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const jobsDir = path.dirname(jobsFile);
// jobs.json paths may be relative to eval/, to eval/test/ or to the project root
const jobFile = (f) => firstExisting([path.join(jobsDir, f), path.join(ROOT, 'eval', f), path.join(ROOT, f), path.join(jobsDir, path.basename(f)), path.join(jobsDir, 'jobs', path.basename(f))]) || path.join(jobsDir, f);
const lines = fs.readFileSync(gtFile, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).slice(1);
const pairs = lines.map((l) => l.match(/"([^"]*)"/g).map((s) => s.slice(1, -1))).map((c) => ({ cv: c[0], job: c[1] }));

// skills dictionary: name,alias,category
const skillRows = fs.readFileSync(path.join(ROOT, 'data/skills.csv'), 'utf8').split(/\r?\n/).slice(1).filter((l) => l.trim());
const names = {};
for (const l of skillRows) { const [n, a] = l.split(',').map((s) => s.trim().toLowerCase()); names[n] = [n, ...(a ? a.split('|') : [])].filter(Boolean); }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const occurs = (text, skill) => (names[skill] || [skill]).some((t) => new RegExp('(^|[^a-z0-9])' + esc(t) + '($|[^a-z0-9+#])', 'i').test(text));

(async () => {
  const W = config.weights, keys = ['semantic', 'skills', 'experience', 'education', 'location'];
  const stat = { eduExcluded: 0, n: 0, skipped: 0, complete: 0, consistent: 0, verifiable: 0 }; const bad = { c: [], k: [], v: [] };
  const cvCache = {}, jobCache = {};
  for (const { cv: file, job: jid } of pairs) {
    const meta = jobsMeta.find((j) => String(j.id) === String(jid)); if (!meta) continue;
    if (!cvCache[file]) { const text = await extractText(path.join(cvDir, file)); cvCache[file] = { text, cv: parseCv(text) }; }
    if (!jobCache[jid]) jobCache[jid] = parseJob(fs.readFileSync(jobFile(meta.file), 'utf8'), { education: meta.education, jobLocation: meta.location, positionName: meta.position });
    const { text, cv } = cvCache[file];
    if (text.split(/\s+/).length < 50) { stat.skipped++; continue; }
    const r = await scoreMatch({ cv, job: jobCache[jid], cvText: text });
    stat.n++;
    const b = r.breakdown || {};
    const lists = Array.isArray(r.matchedSkills) && Array.isArray(r.missingSkills);
    const missingKeys = keys.filter((k) => typeof b[k] !== 'number');
    const complete = missingKeys.length === 0 && lists;
    const educationOnly = lists && missingKeys.length === 1 && missingKeys[0] === 'education';
    if (complete) stat.complete++; else if (!(lists && missingKeys.length === 1 && missingKeys[0] === 'education')) { bad.c.push(`${file}/${jid} missing=[${missingKeys}] lists=${lists} education=${JSON.stringify(b.education)} notes=${JSON.stringify(r.notes)} cvEducation=${JSON.stringify(cv.educationLevel)}`); }
    if (educationOnly) stat.eduExcluded = (stat.eduExcluded || 0) + 1;
    if (complete || educationOnly) {
      const calc = (ks) => ks.reduce((s, k) => s + W[k] * b[k], 0) / ks.reduce((s, k) => s + W[k], 0);
      const ok = Math.abs(calc(keys) - r.total) <= 0.06 || Math.abs(calc(keys.filter((k) => k !== 'education')) - r.total) <= 0.06;
      if (ok) stat.consistent++; else bad.k.push(`${file}/${jid} total=${r.total}`);
    }
    const low = text.toLowerCase();
    const wrongMatched = (r.matchedSkills || []).filter((s) => !occurs(low, s));
    const wrongMissing = (r.missingSkills || []).filter((s) => occurs(low, s));
    if (!wrongMatched.length && !wrongMissing.length) stat.verifiable++; else { const ctx = wrongMatched.map((sk) => { const root = sk.slice(0, 6); const m = low.match(new RegExp('.{0,40}' + esc(root) + '.{0,40}', 'i')); return `${sk}: row=${JSON.stringify(names[sk])} context=${m ? JSON.stringify(m[0]) : 'none'}`; });
      bad.v.push(`${file}/${jid} matched-not-in-text=[${wrongMatched}] missing-but-in-text=[${wrongMissing}] ${ctx.join(' | ')}`); }
  }
  console.log(`\npairs scored: ${stat.n} (skipped, under 50 words: ${stat.skipped})`);
  console.log('| Check | Pairs checked | Passed |\n|---|---|---|');
  console.log(`| Completeness (all five components present) | ${stat.n} | ${stat.complete} |`);
  console.log(`| Completeness, counting education as legitimately left out | ${stat.n} | ${stat.complete + stat.eduExcluded} |`);
  console.log(`| Consistency (sum of contributions) | ${stat.n} | ${stat.consistent} |`);
  console.log(`| Verifiability from CV text | ${stat.n} | ${stat.verifiable} |`);
  for (const [k, v] of [['completeness', bad.c], ['consistency', bad.k], ['verifiability', bad.v]])
    if (v.length) console.log(`\nFailed ${k} (${v.length}), first 6:\n  ` + v.slice(0, 6).join('\n  '));
})().catch((e) => { console.error(e); process.exit(1); });
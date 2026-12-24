#!/usr/bin/env node
// node tools/pk2.js [results.json] [ground_truth.csv]
// PK2: for each CV with at least one position labelled >= 2, rank the 7 positions by the
// method's score and compare with the labels. Prints P@1, MRR, nDCG@3 per method.
// Ties are broken in favour of the lower position index (state this in the thesis).
const fs = require('fs');
const resFile = process.argv[2] || 'eval/results/results_test_final.json';
const gtFile = process.argv[3] || 'eval/test/ground_truth.csv';
const res = JSON.parse(fs.readFileSync(resFile, 'utf8'));
const jobIds = res.jobs.map((j) => String(j.id));
const norm = (s) => String(s).trim().replace(/^"|"$/g, '').replace(/\.pdf$/i, '');
function splitCsv(line, d) {                      // handles quotes
  const out = []; let cur = '', q = false;
  for (const ch of line) {
    if (ch === '"') q = !q; else if (ch === d && !q) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out.map((s) => s.trim());
}
const lines = fs.readFileSync(gtFile, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
const delim = [',', ';', '\t'].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0];
const head = splitCsv(lines[0], delim).map((h) => h.toLowerCase());
const ci = head.findIndex((h) => h.includes('cv'));
const ji = head.findIndex((h) => h.includes('job'));
const ri = head.findIndex((h) => h.startsWith('rel'));
console.log('header:', head.join(' | '), '| columns cv/job/rel =', ci, ji, ri, '| delimiter', JSON.stringify(delim));
if (ci < 0 || ji < 0 || ri < 0) { console.log('Could not find cv/job/relevance columns. Send me the first 3 lines of the CSV.'); process.exit(1); }
const lab = new Map();
for (const line of lines.slice(1)) {
  const c = splitCsv(line, delim);
  const rel = Number(c[ri]);
  if (!c[ci] || c[ri] === '' || Number.isNaN(rel)) continue;
  const key = norm(c[ci]);
  if (!lab.has(key)) lab.set(key, {});
  lab.get(key)[String(c[ji]).trim()] = rel;
}
const gain = (r) => 2 ** r - 1;
const dcg = (rels) => rels.slice(0, 3).reduce((s, r, i) => s + gain(r) / Math.log2(i + 2), 0);
const cvs = [...lab.keys()].filter((cv) => jobIds.some((j) => (lab.get(cv)[j] ?? 0) >= 2));
console.log(`labelled CVs: ${lab.size} | CVs with at least one relevant position: ${cvs.length}`);
if (!cvs.length) { console.log('job ids in results:', jobIds.join(','), '| example label row keys:', JSON.stringify([...lab.entries()][0])); process.exit(1); }
console.log('| Method | P@1 | MRR | nDCG@3 |\n|---|---|---|---|');
for (const m of Object.keys(res.methods)) {
  const sc = res.scores[m]; let p1 = 0, mrr = 0, nd = 0;
  for (const cv of cvs) {
    const key = Object.keys(sc[0]).find((k) => norm(k) === cv);
    const rows = jobIds.map((j, i) => ({ i, rel: lab.get(cv)[j] ?? 0, s: sc[i][key] }));
    rows.sort((a, b) => b.s - a.s || a.i - b.i);
    const rels = rows.map((r) => r.rel);
    p1 += rels[0] >= 2 ? 1 : 0;
    const first = rels.findIndex((r) => r >= 2); mrr += first >= 0 ? 1 / (first + 1) : 0;
    const ideal = [...rels].sort((a, b) => b - a); nd += dcg(ideal) ? dcg(rels) / dcg(ideal) : 0;
  }
  const n = cvs.length;
  console.log(`| ${m} | ${(p1 / n).toFixed(3)} | ${(mrr / n).toFixed(3)} | ${(nd / n).toFixed(3)} |`);
}
#!/usr/bin/env node
/**
 * Agreement between two annotators.
 *   node eval/agreement.js eval/ground_truth.csv eval/annotator2.csv
 * Prints exact agreement, agreement within 1 point, quadratic weighted Cohen's kappa
 * and Spearman correlation over all (cv, job) pairs that both annotators labelled.
 */
const fs = require('fs');

function load(file) {
  const map = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).slice(1)) {
    const [cv, job, rel] = line.split(',').map((s) => s.trim());
    if (cv && job && rel !== undefined && rel !== '' && !Number.isNaN(Number(rel))) map.set(`${cv}|${job}`, Number(rel));
  }
  return map;
}

function avgRanks(v) {
  const idx = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
  const r = new Array(v.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && v[idx[j + 1]] === v[idx[i]]) j++;
    for (let k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}

function pearson(a, b) {
  const m = (x) => x.reduce((s, y) => s + y, 0) / x.length;
  const ma = m(a), mb = m(b);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : NaN;
}

const [, , fileA, fileB] = process.argv;
if (!fileA || !fileB) {
  console.log('Usage: node eval/agreement.js <labelsA.csv> <labelsB.csv>');
  process.exit(1);
}
const A = load(fileA), B = load(fileB);
const keys = [...A.keys()].filter((k) => B.has(k));
if (!keys.length) {
  console.log('No pairs labelled by both annotators.');
  process.exit(1);
}
const a = keys.map((k) => A.get(k)), b = keys.map((k) => B.get(k));
const K = 4; // categories 0..3
const O = Array.from({ length: K }, () => new Array(K).fill(0));
a.forEach((x, i) => O[x][b[i]]++);
const rowSum = O.map((r) => r.reduce((s, x) => s + x, 0));
const colSum = O[0].map((_, j) => O.reduce((s, r) => s + r[j], 0));
let num = 0, den = 0;
for (let i = 0; i < K; i++)
  for (let j = 0; j < K; j++) {
    const w = (i - j) ** 2 / (K - 1) ** 2;
    num += w * O[i][j];
    den += (w * rowSum[i] * colSum[j]) / keys.length;
  }
console.log(`pairs labelled by both: ${keys.length}`);
console.log(`exact agreement:        ${(a.filter((x, i) => x === b[i]).length / keys.length * 100).toFixed(1)} %`);
console.log(`within 1 point:         ${(a.filter((x, i) => Math.abs(x - b[i]) <= 1).length / keys.length * 100).toFixed(1)} %`);
console.log(`weighted kappa:         ${(1 - num / den).toFixed(3)}   (>0.6 substantial, >0.8 almost perfect)`);
console.log(`Spearman correlation:   ${pearson(avgRanks(a), avgRanks(b)).toFixed(3)}`);
const diffs = keys.filter((k, i) => Math.abs(a[i] - b[i]) >= 2);
if (diffs.length) console.log(`\nDisagreements of 2+ points (discuss and resolve):\n  ` + diffs.map((k) => `${k}  A=${A.get(k)} B=${B.get(k)}`).join('\n  '));

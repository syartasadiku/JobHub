#!/usr/bin/env node
/**
 * Evaluation of the candidate-matching methods.
 *
 *   node eval/eval.js                    full run (embeddings if available)
 *   node eval/eval.js --no-embeddings    lexical only (fast, no model download)
 *   node eval/eval.js --verbose          also print the ranking of every job
 *   node eval/eval.js --tag after        keep results as results_after.json / report_after.md
 *   node eval/eval.js --labels my.csv    use another ground-truth file (e.g. a second annotator)
 *
 * Ground truth: eval/ground_truth.csv  (cv_file, job_id, relevance 0-3)
 *   3 = excellent, 2 = good, 1 = weak, 0 = not relevant.   "Relevant" = 2 or 3.
 */
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const { extractText } = require('../src/extract');
const { parseCv } = require('../src/parseCv');
const { parseJob } = require('../src/parseJob');
const { scoreMatch } = require('../src/scoring');
const emb = require('../src/embeddings');

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};

const DIR = __dirname;
const CV_DIR = path.resolve(DIR, opt('cvs', 'cvs'));
const COMPONENTS = ['semantic', 'skills', 'experience', 'education', 'location'];
const r1 = (x) => Math.round(x * 10) / 10;
const r3 = (x) => Math.round(x * 1000) / 1000;
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

// ------------------------------------------------------------------ metrics
const tie = (x) => Math.round(x * 1e9) / 1e9;

// Ties are resolved twice (worst case and best case) and the metrics are averaged,
// so a method cannot gain or lose just because of the order of the files.
function orderFor(scores, rel, pessimistic) {
  const s = scores.map(tie);
  return s
    .map((_, i) => i)
    .sort((a, b) => s[b] - s[a] || (pessimistic ? rel[a] - rel[b] : rel[b] - rel[a]) || a - b);
}

function dcg(rels, k) {
  let sum = 0;
  for (let i = 0; i < Math.min(k, rels.length); i++) sum += (2 ** rels[i] - 1) / Math.log2(i + 2);
  return sum;
}

function metricsFromOrder(order, rel) {
  const ranked = order.map((i) => rel[i]);
  const ideal = [...rel].sort((a, b) => b - a);
  const idcg = dcg(ideal, 10);
  const first = ranked.findIndex((r) => r >= 2);
  const p = (k) => ranked.slice(0, k).filter((r) => r >= 2).length / k;
  return {
    p3: p(3),
    p5: p(5),
    ndcg10: idcg ? dcg(ranked, 10) / idcg : 0,
    mrr: first >= 0 ? 1 / (first + 1) : 0,
  };
}

function avgRanks(v) {
  const x = v.map(tie);
  const idx = x.map((_, i) => i).sort((a, b) => x[a] - x[b]);
  const r = new Array(x.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && x[idx[j + 1]] === x[idx[i]]) j++;
    for (let k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}

function pearson(a, b) {
  const ma = mean(a), mb = mean(b);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

const spearman = (scores, rel) => pearson(avgRanks(scores), avgRanks(rel));

function metricsFor(scores, rel) {
  const a = metricsFromOrder(orderFor(scores, rel, true), rel);
  const b = metricsFromOrder(orderFor(scores, rel, false), rel);
  const out = {};
  for (const k of Object.keys(a)) out[k] = (a[k] + b[k]) / 2;
  out.spearman = spearman(scores, rel);
  return out;
}

const aggregate = (perJob) => {
  const out = {};
  for (const k of ['p3', 'p5', 'ndcg10', 'mrr', 'spearman']) out[k] = mean(perJob.map((m) => m[k]));
  return out;
};

// ------------------------------------------------------------------ input
function loadLabels(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim());
  const map = new Map();
  for (const line of lines.slice(1)) {
    const [cv, job, rel] = line.split(',').map((s) => s.trim().replace(/^"|"$/g, ''));
    const v = rel === '' || rel === undefined ? NaN : Number(rel);
    if (!Number.isInteger(v) || v < 0 || v > 3) throw new Error(`Bad or empty relevance for ${cv} / job ${job}: "${rel}"`);
    map.set(`${cv}|${job}`, v);
  }
  return map;
}

function table(title, rows) {
  console.log(`\n${title}`);
  console.table(rows);
}

// ------------------------------------------------------------------ main
(async () => {
  const jobsMeta = JSON.parse(fs.readFileSync(path.join(DIR, opt('jobs', 'jobs.json')), 'utf8'));
  const labels = loadLabels(opt('labels', path.join(DIR, 'ground_truth.csv')));
  const cvFiles = fs
    .readdirSync(CV_DIR)
    .filter((f) => /\.(txt|pdf|docx)$/i.test(f))
    .sort();

  const cvs = [];
  for (const f of cvFiles) {
    const text = await extractText(path.join(CV_DIR, f));
    cvs.push({ file: f, text, parsed: parseCv(text) });
  }
  const jobs = jobsMeta.map((j) => ({
    ...j,
    parsed: parseJob(fs.readFileSync(path.join(DIR, j.file), 'utf8'), {
      education: j.education,
      jobLocation: j.location,
      positionName: j.position,
    }),
  }));

  let missing = 0;
  const rel = jobs.map((j) =>
    cvs.map((c) => {
      const v = labels.get(`${c.file}|${j.id}`);
      if (v === undefined) missing++;
      return v ?? 0;
    })
  );
  console.log(`CVs: ${cvs.length}   jobs: ${jobs.length}   label rows missing (treated as 0): ${missing}`);
  jobs.forEach((j, ji) => {
    const relevant = rel[ji].filter((r) => r >= 2).length;
    console.log(`  job ${j.id} ${j.position}: ${relevant} relevant CVs (relevance >= 2) out of ${cvs.length}`);
  });

  // Is the embedding model available?
  const original = config.useEmbeddings;
  let embOK = false;
  if (!flag('no-embeddings') && original) {
    config.useEmbeddings = true;
    console.log('\nLoading embedding model (first run downloads it)...');
    embOK = (await emb.semanticSimilarity('test', 'test')).method === 'embeddings';
    if (!embOK) console.log('Embeddings not available, evaluating lexical methods only.');
  }

  // Score every (job, CV) pair with every method
  const M = {
    'TF-IDF keyword baseline': [],
    'Skill match only': [],
    ...(embOK ? { 'Embeddings only': [] } : {}),
    'Hybrid (lexical similarity)': [],
    ...(embOK ? { 'Hybrid (embeddings)': [] } : {}),
  };
  const primaryName = embOK ? 'Hybrid (embeddings)' : 'Hybrid (lexical similarity)';
  const parts = []; // parts[job][cv] = breakdown of the primary method (0-100 each)
  const details = []; // for error analysis

  for (const [ji, j] of jobs.entries()) {
    for (const k of Object.keys(M)) M[k][ji] = [];
    parts[ji] = [];
    details[ji] = [];
    for (const c of cvs) {
      config.useEmbeddings = false;
      const lex = await scoreMatch({ cv: c.parsed, job: j.parsed, cvText: c.text });
      let hyb = null;
      if (embOK) {
        config.useEmbeddings = true;
        hyb = await scoreMatch({ cv: c.parsed, job: j.parsed, cvText: c.text });
      }
      M['TF-IDF keyword baseline'][ji].push(emb.lexicalSimilarity(c.text, j.parsed.text));
      M['Skill match only'][ji].push(lex.breakdown.skills);
      if (embOK) {
        M['Embeddings only'][ji].push(emb.cosine(await emb.embedText(c.text), await emb.embedText(j.parsed.text)));
        M['Hybrid (embeddings)'][ji].push(hyb.total);
      }
      M['Hybrid (lexical similarity)'][ji].push(lex.total);
      const prim = embOK ? hyb : lex;
      parts[ji].push(prim.breakdown);
      details[ji].push({ total: prim.total, matched: prim.matchedSkills, missing: prim.missingSkills, years: c.parsed.yearsExperience, edu: c.parsed.educationLevelName });
    }
  }
  config.useEmbeddings = original;
  // ---------------------------------------------------------- 1. method comparison
  const results = {};
  for (const name of Object.keys(M)) {
    const perJob = jobs.map((_, ji) => metricsFor(M[name][ji], rel[ji]));
    results[name] = { perJob, mean: aggregate(perJob) };
  }
  table(
    '1) METHOD COMPARISON (mean over jobs; ties averaged between worst and best order)',
    Object.entries(results).map(([n, r]) => ({
      method: n,
      'P@3': r3(r.mean.p3),
      'P@5': r3(r.mean.p5),
      'nDCG@10': r3(r.mean.ndcg10),
      MRR: r3(r.mean.mrr),
      Spearman: r3(r.mean.spearman),
    }))
  );
  table(
    '   nDCG@10 per job',
    Object.entries(results).map(([n, r]) => ({
      method: n,
      ...Object.fromEntries(jobs.map((j, ji) => [j.position, r3(r.perJob[ji].ndcg10)])),
    }))
  );
  
  // ---------------------------------------------------------- weight search helpers
  const w0 = { ...config.weights };
  const BOUNDS = { semantic: [0.2, 0.6], skills: [0.1, 0.5], experience: [0.05, 0.25], education: [0, 0.2], location: [0, 0.1] };
  const STEP = 0.05;
  
  const grid = (() => {
    const units = COMPONENTS.map((k) => {
      const [lo, hi] = BOUNDS[k];
      const a = [];
      for (let u = Math.round(lo / STEP); u <= Math.round(hi / STEP); u++) a.push(u);
      return a;
    });
    const out = [];
    const rec = (i, left, cur) => {
      if (i === COMPONENTS.length) {
        if (left === 0) out.push(Object.fromEntries(COMPONENTS.map((k, j) => [k, Math.round(cur[j] * STEP * 100) / 100])));
        return;
      }
      for (const u of units[i]) if (u <= left) rec(i + 1, left - u, [...cur, u]);
    };
    rec(0, Math.round(1 / STEP), []);
    return out;
  })();
  
  function totalsFor(ji, w) {
    return cvs.map((_, ci) => {
      const b = parts[ji][ci];
      const ks = COMPONENTS.filter((k) => b[k] != null);
      const wSum = ks.reduce((a, k) => a + w[k], 0);
      return ks.reduce((a, k) => a + (b[k] * w[k]) / wSum, 0);
    });
  }
  const meanNdcg = (w, idxs) => mean(idxs.map((ji) => metricsFor(totalsFor(ji, w), rel[ji]).ndcg10));
  
  // best weights on the given jobs; among equal scores, the set closest to the default wins
  function best(idxs) {
    const dist = (w) => COMPONENTS.reduce((a, k) => a + (w[k] - w0[k]) ** 2, 0);
    let top = null;
    let ties = 0;
    for (const w of grid) {
      const s = meanNdcg(w, idxs);
      if (!top || s > top.score + 1e-9) { top = { w, score: s, d: dist(w) }; ties = 1; }
      else if (Math.abs(s - top.score) <= 1e-9) {
        ties++;
        const d = dist(w);
        if (d < top.d) top = { w, score: top.score, d };
      }
    }
    return { w: top.w, score: top.score, ties };
  }
  
  // ---------------------------------------------------------- 2. ablation (primary method only)
  const allIdx = jobs.map((_, i) => i);
  const ablation = { 'all components (default weights)': r3(meanNdcg(w0, allIdx)) };
  for (const k of COMPONENTS) ablation[`without ${k}`] = r3(meanNdcg({ ...w0, [k]: 0 }, allIdx));
  for (const k of COMPONENTS) ablation[`${k} only`] = r3(meanNdcg(Object.fromEntries(COMPONENTS.map((c) => [c, c === k ? 1 : 0])), allIdx));
  console.log(`\n2) ABLATION of ${primaryName} (mean nDCG@10 over jobs; a large drop means the component matters)`);
  console.table(ablation);

  const all = jobs.map((_, i) => i);
  const folds = [];
  for (const ji of all) {
    const train = all.filter((i) => i !== ji);
    const b = best(train);
    folds.push({
      'held-out job': `${jobs[ji].position} (${jobs[ji].id})`,
      'weights learned on the other jobs': COMPONENTS.map((k) => `${k.slice(0, 3)} ${Math.round(b.w[k] * 100)}`).join(' | '),
      'default weights nDCG': r3(meanNdcg(w0, [ji])),
      'tuned weights nDCG': r3(meanNdcg(b.w, [ji])),
    });
  }
  console.log('\n3) WEIGHT TUNING with leave-one-job-out cross-validation, weights constrained to ' + JSON.stringify(BOUNDS));
  console.table(folds);
  const cvDefault = mean(folds.map((f) => f['default weights nDCG']));
  const cvTuned = mean(folds.map((f) => f['tuned weights nDCG']));
  console.log(`   mean held-out nDCG@10: default ${r3(cvDefault)}  vs  tuned ${r3(cvTuned)}`);
  const full = best(all);
  console.log(`   best weights on ALL jobs (descriptive only, can be over-fitted): ${JSON.stringify(full.w)}  nDCG@10 ${r3(full.score)}  (${full.ties} equally good weight sets)`);
  console.log(cvTuned > cvDefault + 0.01
    ? '   -> tuning helps on unseen jobs. Adopt new weights only if they are plausible and stable across the folds above.'
    : '   -> no clear gain on unseen jobs: keep the default weights (report this honestly).');

  // ---------------------------------------------------------- 4. score thresholds for the badge colours
  const pairs = [];
  jobs.forEach((_, ji) => cvs.forEach((__, ci) => pairs.push({ s: M[primaryName][ji][ci], r: rel[ji][ci] })));
  const at = (t, minRel) => {
    let tp = 0, fp = 0, fn = 0;
    for (const { s, r } of pairs) {
      const pos = r >= minRel, pred = s >= t;
      if (pred && pos) tp++; else if (pred) fp++; else if (pos) fn++;
    }
    return { t, precision: tp + fp ? tp / (tp + fp) : 0, recall: tp + fn ? tp / (tp + fn) : 0, f1: tp ? (2 * tp) / (2 * tp + fp + fn) : 0 };
  };
  const curve = Array.from({ length: 101 }, (_, t) => at(t, 2));
  // green: lowest score where at least 80% of the candidates above it are really relevant
  const tGreen = curve.find((c) => c.precision >= 0.8 && c.recall > 0) || curve.reduce((a, b) => (b.precision > a.precision ? b : a));
  // yellow: score with the best F1 ("worth a look")
  const tYellow = curve.reduce((a, b) => (b.f1 > a.f1 + 1e-9 ? b : a));
  const dist4 = {};
  for (const lv of [0, 1, 2, 3]) {
    const s = pairs.filter((p) => p.r === lv).map((p) => p.s);
    if (s.length) dist4[`relevance ${lv} (n=${s.length})`] = { mean: r1(mean(s)), min: r1(Math.min(...s)), max: r1(Math.max(...s)) };
  }
  console.log(`\n4) SCORE DISTRIBUTION of ${primaryName} by true relevance`);
  console.table(dist4);
  const fmt = (c) => `score >= ${c.t}: precision ${r3(c.precision)}, recall ${r3(c.recall)}, F1 ${r3(c.f1)}`;
  console.log(`   suggested GREEN  (>= 80% of candidates above it are relevant): ${fmt(tGreen)}`);
  console.log(`   suggested YELLOW (best F1 for finding relevant candidates):    ${fmt(tYellow)}`);

  // ---------------------------------------------------------- 5. error analysis
  console.log(`\n5) RANKINGS AND ERRORS (${primaryName}).  label = true relevance; "!" marks a wrong placement`);
  jobs.forEach((j, ji) => {
    const order = orderFor(M[primaryName][ji], rel[ji], true);
    console.log(`\n  Job ${j.id} - ${j.position}`);
    const show = flag('verbose') ? order : order.slice(0, 8);
    show.forEach((ci) => {
      const pos = order.indexOf(ci) + 1;
      const wrong = (pos <= 5 && rel[ji][ci] === 0) || (pos > 8 && rel[ji][ci] >= 2);
      console.log(
        `   ${String(pos).padStart(2)}. ${cvs[ci].file.padEnd(12)} score ${String(r1(M[primaryName][ji][ci])).padStart(5)}  label ${rel[ji][ci]} ${wrong ? '!' : ' '}  skills ${details[ji][ci].matched.length}/${details[ji][ci].matched.length + details[ji][ci].missing.length}  years ${details[ji][ci].years}  edu ${details[ji][ci].edu}`
      );
    });
    order.forEach((ci, idx) => {
      if (idx >= 8 && rel[ji][ci] >= 2 && !flag('verbose'))
        console.log(`   ${String(idx + 1).padStart(2)}. ${cvs[ci].file.padEnd(12)} score ${String(r1(M[primaryName][ji][ci])).padStart(5)}  label ${rel[ji][ci]} !  <- relevant CV ranked low`);
    });
  });

  // ---------------------------------------------------------- save
  const tag = opt('tag', '');
  const suffix = tag ? `_${tag}` : '';
  fs.mkdirSync(path.join(DIR, 'results'), { recursive: true });
  fs.writeFileSync(
    path.join(DIR, 'results', `results${suffix}.json`),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        embeddings: embOK,
        weights: w0,
        methods: Object.fromEntries(Object.entries(results).map(([n, r]) => [n, { mean: r.mean, perJob: r.perJob }])),
        ablation,
        tuning: { folds, cvDefault, cvTuned, bestAll: full.w },
        thresholds: { green: tGreen, yellow: tYellow },
        scores: Object.fromEntries(Object.entries(M).map(([n, byJob]) => [n, byJob.map((s, ji) => Object.fromEntries(cvs.map((c, ci) => [c.file, s[ci]])))])),
        jobs: jobs.map((j) => ({ id: j.id, position: j.position })),
      },
      null,
      2
    )
  );

  const md = [];
  md.push(`# Evaluation results\n\nGenerated ${new Date().toISOString()} | CVs: ${cvs.length} | jobs: ${jobs.length} | embeddings: ${embOK ? 'yes' : 'no'}\n`);
  md.push('## Method comparison (mean over jobs)\n\n| Method | P@3 | P@5 | nDCG@10 | MRR | Spearman |\n|---|---|---|---|---|---|');
  for (const [n, r] of Object.entries(results))
    md.push(`| ${n} | ${r3(r.mean.p3)} | ${r3(r.mean.p5)} | ${r3(r.mean.ndcg10)} | ${r3(r.mean.mrr)} | ${r3(r.mean.spearman)} |`);
  md.push('\n## Ablation (mean nDCG@10)\n\n| Variant | nDCG@10 |\n|---|---|');
  for (const [n, v] of Object.entries(ablation)) md.push(`| ${n} | ${v} |`);
  md.push(`\n## Weight tuning, leave-one-job-out\n\nMean held-out nDCG@10: default ${r3(cvDefault)} vs tuned ${r3(cvTuned)}.\n`);
  md.push(`## Suggested thresholds\n\nGreen >= ${tGreen.t} (precision ${r3(tGreen.precision)}, recall ${r3(tGreen.recall)}), yellow >= ${tYellow.t} (F1 ${r3(tYellow.f1)}).\n`);
  fs.writeFileSync(path.join(DIR, 'results', `report${suffix}.md`), md.join('\n'));
  console.log(`\nSaved eval/results/results${suffix}.json and eval/results/report${suffix}.md`);
})().catch((e) => {
  console.error('Evaluation failed:', e);
  process.exitCode = 1;
});

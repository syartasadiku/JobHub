const config = require('./config');
const { semanticSimilarity } = require('./embeddings');
const { isSoft } = require('./skills');

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

// A skill that is only listed (never shown in described experience) counts for this share
const CLAIMED_ONLY_CREDIT = 0.5;

// Raw cosine values are not spread over 0-1, so we rescale them to a practical range.
// Heuristic: adjust after looking at your evaluation results.
const SEM_RANGE = { embeddings: [0.15, 0.65], lexical: [0.05, 0.5] };

// A skill on the CV also proves these broader skills
const IMPLIES = {
  mysql: ['sql'],
  postgresql: ['sql'],
  'sql server': ['sql'],
  mongodb: ['nosql'],
  redis: ['nosql'],
  react: ['javascript'],
  angular: ['javascript'],
  vue: ['javascript'],
  typescript: ['javascript'],
  'node.js': ['javascript'],
  'express.js': ['node.js', 'javascript'],
  'spring boot': ['java'],
  django: ['python'],
  flask: ['python'],
  pandas: ['python'],
  numpy: ['python'],
  tensorflow: ['python'],
  pytorch: ['python'],
  laravel: ['php'],
};

function expandSkills(skills) {
  const set = new Set(skills);
  for (const s of skills) (IMPLIES[s] || []).forEach((x) => set.add(x));
  return set;
}

const tokenSet = (s) =>
  new Set(String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 1));

function titleSimilarity(titles, positionName) {
  if (!titles.length || !positionName) return null;
  const p = tokenSet(positionName);
  let best = 0;
  for (const t of titles) {
    const a = tokenSet(t);
    const inter = [...a].filter((x) => p.has(x)).length;
    const union = new Set([...a, ...p]).size;
    if (union) best = Math.max(best, inter / union);
  }
  return best;
}

function educationScore(cvLevel, jobLevel) {
  if (!jobLevel) return 1; // job has no requirement
  if (!cvLevel) return null; // unknown education: mild penalty
  if (cvLevel >= jobLevel) return 1;
  if (jobLevel - cvLevel === 1) return 0.5;
  return 0.15;
}

function locationScore(cvText, jobLocation) {
  if (!jobLocation) return 1;
  return cvText.toLowerCase().includes(jobLocation.trim().toLowerCase()) ? 1 : 0;
}

async function scoreMatch({ cv, job, cvText, weights = config.weights }) {
  // 1) semantic
  // compare the described experience, not the bare skills lists (keyword stuffing protection)
  const narrativeWords = (cv.narrativeText || '').split(/\s+/).filter(Boolean).length;
  const semText = narrativeWords >= 8 ? cv.narrativeText : cvText;
  const sim = await semanticSimilarity(semText, job.text);
  const [lo, hi] = SEM_RANGE[sim.method];
  const semantic = clamp((sim.raw - lo) / (hi - lo));

  // 2) skills (soft skills ignored)
  const required = job.requiredSkills.filter((s) => !isSoft(s));
  const preferred = job.preferredSkills.filter((s) => !isSoft(s));
  const claimed = expandSkills(cv.skills);
  const evidenced = expandSkills(cv.evidencedSkills || cv.skills);
  const credit = (s) => (evidenced.has(s) ? 1 : claimed.has(s) ? CLAIMED_ONLY_CREDIT : 0);

  const matchedRequired = required.filter((s) => claimed.has(s));
  const missingRequired = required.filter((s) => !claimed.has(s));
  const claimedOnly = required.filter((s) => claimed.has(s) && !evidenced.has(s));
  const matchedPreferred = preferred.filter((s) => claimed.has(s));

  const sum = (arr) => arr.reduce((a, x) => a + credit(x), 0);
  const reqCov = required.length ? sum(required) / required.length : 0;
  const prefCov = preferred.length ? sum(preferred) / preferred.length : 0;

  let skills;
  let skillsNote = null;
  if (!required.length && !preferred.length) {
    skills = semantic;
    skillsNote = 'No known skills found in job text; used semantic score instead';
  } else if (!required.length) skills = prefCov;
  else skills = preferred.length ? 0.85 * reqCov + 0.15 * prefCov : reqCov;

    // 3) experience: years only count in proportion to how relevant the CV is to this job.
  // If the CV shows neither years nor job titles, experience is UNKNOWN (often a parsing problem,
  // not zero experience) and is left out of the score instead of counting as 0.
  const experienceKnown = cv.yearsExperience > 0 || (cv.titles || []).length > 0;
  const target = job.minYears || 2;
  const yearsScore = clamp(cv.yearsExperience / target);
  const titleScore = titleSimilarity(cv.titles || [], job.positionName);
  const rawExperience = titleScore == null ? yearsScore : 0.7 * yearsScore + 0.3 * titleScore;
  const relevance = 0.5 * semantic + 0.5 * skills;
  const experience = experienceKnown ? rawExperience * (0.25 + 0.75 * relevance) : null;

  // 4) education + 5) location
  const education = educationScore(cv.educationLevel, job.educationLevel);
  const location = locationScore(cvText, job.location);

  const parts = { semantic, skills, experience, education, location };
  const w = { ...weights };
  if (!experienceKnown) w.experience = 0; // the other weights are rescaled below
  if (education == null) w.education = 0;
  const wSum = Object.keys(parts).reduce((a, k) => a + w[k], 0);
  const total = Object.keys(parts).reduce((acc, k) => acc + ((parts[k] ?? 0) * w[k]) / wSum, 0) * 100;

  const pct = (x) => Math.round(x * 1000) / 10;
  return {
    total: Math.round(total * 100) / 100,
    breakdown: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v == null ? null : pct(v)])),
    semanticRaw: Math.round(sim.raw * 1000) / 1000,
    semanticMethod: sim.method,
    matchedSkills: matchedRequired,
    missingSkills: missingRequired,
    matchedPreferred,
    claimedOnlySkills: claimedOnly,
    cvSkills: cv.skills,
    experienceKnown,
    notes: [
      skillsNote,
      experienceKnown ? null : 'Experience could not be determined from the CV: experience left out of the score',
    ].filter(Boolean),
  };
}

module.exports = { scoreMatch };

const { extractSkills } = require('./skills');

// Letter-only word boundaries: PDF extraction often glues words to numbers ("Dec 2021Bachelor of Science"),
// where the normal \b boundary fails.
const L = '(?<![\\p{L}])';
const R = '(?![\\p{L}])';

// ---------- education ----------
function educationLevelFromDegreeType(str) {
  const t = String(str || '').toLowerCase();
  if (/ph\.?d|doctor/.test(t)) return 4;
  if (t.includes('master')) return 3;
  if (t.includes('bachelor')) return 2;
  if (/associate|diploma|high school|secondary/.test(t)) return 1;
  return 0;
}

const RE_PHD = new RegExp(`${L}(?:ph\\.?d|doctorate|doctoral)${R}`, 'iu');
const RE_MASTER = new RegExp(`${L}(?:master(?:'s|’s)?\\s+(?:of|degree|in|studies)|msc|m\\.sc|mba|meng)${R}`, 'iu');
const RE_BACHELOR = new RegExp(`${L}(?:bachelor(?:'s|’s)?|bsc|b\\.sc|beng|undergraduate degree)${R}`, 'iu');
const RE_SCHOOL = new RegExp(`${L}(?:high school|secondary school|gymnasium|diploma|associate(?:'s|’s)?\\s+degree)${R}`, 'iu');

function educationLevelFromText(text) {
  const t = String(text || '');
  if (RE_PHD.test(t)) return 4;
  if (RE_MASTER.test(t)) return 3;
  if (RE_BACHELOR.test(t)) return 2;
  if (RE_SCHOOL.test(t)) return 1;
  return 0;
}

const LEVEL_NAMES = ['unknown', 'high school', 'bachelor', 'master', 'phd'];

// ---------- experience ----------
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_RE = MONTHS.join('|');
const YEAR = '(?<!\\d)((?:19|20)\\d{2})(?!\\d)';
// optional month before a year: "Jan 2020", "Jan2020", "03/2018", "01.03.2018"
const MONTH_PART = `(?:(?<![a-z])(${MONTH_RE})[a-z]*\\.?,?\\s*|(?:(?<!\\d)\\d{1,2}[\\/.])?(?<!\\d)(0?[1-9]|1[0-2])[\\/.]\\s?)?`;
const RANGE_RE = new RegExp(
  `${MONTH_PART}${YEAR}\\s*(?:-|–|—|\\bto\\b)\\s*(?:${MONTH_PART}${YEAR}|(present|current|now|today|ongoing))`,
  'gi'
);
// education-related lines are not work experience
const EDU_LINE = new RegExp(
  `${L}(?:university|college|school|bachelor(?:'s|’s)?|degree|gpa|faculty|academy|studies|diploma|uni)${R}` +
    `|${L}master(?:'s|’s)?\\s+(?:of|degree|in|studies)${R}`,
  'iu'
);

const RANGE_TAIL = `(?:(?:${MONTH_RE})[a-z]*\\.?,?\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2}|present|current|now|today|ongoing)`;
const SPLIT_RANGE_RE = new RegExp(`((?:19|20)\\d{2})\\s*(to|-|–|—)\\s*(?=${RANGE_TAIL})`, 'gi');
const joinSplitRanges = (text) => text.replace(SPLIT_RANGE_RE, '$1 $2 ');

const toDecimalYear = (d) => d.getFullYear() + d.getMonth() / 12 + (d.getDate() - 1) / 365;
const nowYear = () => toDecimalYear(process.env.CV_NOW ? new Date(process.env.CV_NOW) : new Date());

function mergeSum(intervals) {
  const valid = intervals
    .filter(([s, e]) => e > s && e - s < 60)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let cur = null;
  for (const [s, e] of valid) {
    if (!cur) cur = [s, e];
    else if (s <= cur[1]) cur[1] = Math.max(cur[1], e);
    else {
      total += cur[1] - cur[0];
      cur = [s, e];
    }
  }
  if (cur) total += cur[1] - cur[0];
  return total;
}

function parseDbDate(s) {
  if (!s || String(s).startsWith('0000')) return null;
  const d = new Date(String(s).replace(' ', 'T'));
  return isNaN(d) ? null : d;
}

function yearsFromWork(workExperiences) {
  const intervals = [];
  for (const w of workExperiences) {
    const start = parseDbDate(w.startDate);
    if (!start) continue;
    const end = w.currentlyWorkingHere ? null : parseDbDate(w.endDate);
    intervals.push([toDecimalYear(start), end ? toDecimalYear(end) : nowYear()]);
  }
  return mergeSum(intervals);
}

// RANGE_RE groups: 1 month name, 2 numeric month, 3 year | 4 month name, 5 numeric month, 6 year | 7 "present"
function rangesFromLine(line) {
  const out = [];
  for (const m of line.matchAll(RANGE_RE)) {
    const mo = (name, num) => (name ? MONTHS.indexOf(name.toLowerCase().slice(0, 3)) : num ? Number(num) - 1 : null);
    let S = { y: Number(m[3]), m: mo(m[1], m[2]) };
    let E = m[7] ? 'present' : { y: Number(m[6]), m: mo(m[4], m[5]) };
    // some layouts print the later year first ("2020 - 2016"): swap
    if (E !== 'present' && (E.y < S.y || (E.y === S.y && E.m != null && S.m != null && E.m < S.m))) [S, E] = [E, S];
    const start = S.y + (S.m ?? 0) / 12;
    const end = Math.min(E === 'present' ? nowYear() : E.y + ((E.m ?? 11) + 1) / 12, nowYear());
    out.push([start, end]);
  }
  return out;
}

// A line that holds nothing but a date range, e.g. "September 2009 – April 2013"
function isDateOnly(line) {
  const rest = line.replace(RANGE_RE, ' ').replace(/[\s\-–—•|,.()/\d]+/g, ' ').trim();
  return rest === '';
}

const looksLikeDegree = (l) => educationLevelFromText(l) > 0 || /graduat|\bgpa\b|\bdegree\b/i.test(l);

// Is the date-only line at position k part of an education entry? (PDF layouts often split
// the degree, school and dates onto separate lines.)
function nearDegree(lines, k) {
  for (let j = k - 1; j >= Math.max(0, k - 3); j--) {
    if (rangesFromLine(lines[j]).length) break; // reached the previous entry's dates
    if (looksLikeDegree(lines[j])) return true;
  }
  const next = lines[k + 1];
  return Boolean(next && !rangesFromLine(next).length && looksLikeDegree(next));
}

function yearsFromText(text) {
  const lines = joinSplitRanges(text).split('\n').map((l) => l.trim()).filter(Boolean);
  const intervals = [];
  lines.forEach((line, k) => {
    if (EDU_LINE.test(line)) return; // don't count study periods as work
    const ranges = rangesFromLine(line);
    if (!ranges.length) return;
    if (isDateOnly(line) && nearDegree(lines, k)) return; // date-only line next to a degree = study period
    intervals.push(...ranges);
  });
  const fromRanges = mergeSum(intervals);

  let explicit = 0;
  const re = /(\d{1,2})\+?\s*(?:years?|yrs?)(?:\s+of)?(?:\s+\w+){0,3}\s+experience/gi;
  for (const m of text.matchAll(re)) explicit = Math.max(explicit, Number(m[1]));

  return Math.max(fromRanges, explicit);
}

// ---------- evidence vs. claims ----------
// A skill that only appears in a bare skills list is a claim. A skill that appears in the
// described experience (jobs, projects, education) is evidence. Keyword-stuffed CVs have claims only.
const SKILL_HEADING = /^(?:technical |key |core |professional |relevant )?(?:skills|competencies|competences|technologies|tech stack|expertise|tools)(?:\s*(?:&|and)\s*\w+)?$/i;
const INLINE_SKILLS = /^(?:technical |key |core |professional )?(?:skills|competencies|technologies|expertise)\s*:/i;
const ANY_HEADING = /^[A-Z][A-Z &/]{3,40}:?$|^[A-Za-z ]{3,30}:$/;

function splitNarrative(text) {
  const lines = String(text || '').split('\n');
  const listLines = new Set();
  let inSkills = false;

  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) { inSkills = false; return; }
    if (SKILL_HEADING.test(line.replace(/[:\s]+$/, ''))) { inSkills = true; listLines.add(i); return; }
    if (INLINE_SKILLS.test(line)) { listLines.add(i); inSkills = false; return; }
    if (inSkills) {
      if (ANY_HEADING.test(line)) inSkills = false;
      else { listLines.add(i); return; }
    }
    if (!/[.!?]$/.test(line)) {
      const items = line.split(/[,;|•·]/).map((s) => s.trim()).filter(Boolean);
      if (items.length >= 4 && items.every((it) => it.split(/\s+/).length <= 4)) listLines.add(i);
    }
  });

  return lines.filter((_, i) => !listLines.has(i)).join('\n');
}

function parseCv(text, { workExperiences = [], education = [] } = {}) {
  const yearsExperience = Math.max(yearsFromWork(workExperiences), yearsFromText(text));

  const educationLevel = Math.max(
    educationLevelFromText(text),
    ...education.map((e) => educationLevelFromDegreeType(e.degreeType)),
    0
  );

  const narrativeText = splitNarrative(text);

  return {
    skills: extractSkills(text), // everything mentioned anywhere (claims + evidence)
    evidencedSkills: extractSkills(narrativeText), // mentioned in described experience
    narrativeText,
    yearsExperience: Math.round(yearsExperience * 10) / 10,
    educationLevel,
    educationLevelName: LEVEL_NAMES[educationLevel],
    titles: workExperiences.map((w) => w.jobTitle).filter(Boolean),
  };
}

module.exports = {
  parseCv,
  educationLevelFromDegreeType,
  educationLevelFromText,
  LEVEL_NAMES,
};
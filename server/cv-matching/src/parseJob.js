const { htmlToText } = require('html-to-text');
const { extractSkills } = require('./skills');
const { educationLevelFromDegreeType, LEVEL_NAMES } = require('./parseCv');

const HEADINGS = {
  responsibilities: /^(key )?responsibilities/i,
  qualifications: /^(qualifications|requirements|required skills|what you(?:'|’)ll need)/i,
  preferred: /^(preferred( skills| qualifications)?|nice to have|bonus)/i,
  benefits: /^(benefits|what we offer|we offer|perks)/i,
};

function splitSections(text) {
  const sections = { intro: [], responsibilities: [], qualifications: [], preferred: [], benefits: [] };
  let current = 'intro';

  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/^[\s*•-]+/, '').replace(/[:\s]+$/, '').trim();
    if (!line) continue;
    if (line.length <= 40) {
      const hit = Object.keys(HEADINGS).find((k) => HEADINGS[k].test(line));
      if (hit) {
        current = hit;
        continue;
      }
    }
    sections[current].push(rawLine.trim());
  }
  return Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v.join('\n')]));
}

/**
 * @param {string} htmlOrText  jobposts.jobSummary (HTML) or plain text
 * @param {{education?: string, jobLocation?: string, positionName?: string}} meta
 */
function parseJob(htmlOrText, { education = null, jobLocation = null, positionName = null } = {}) {
  const raw = htmlOrText || '';
  // Plain-text jobs must NOT go through htmlToText, it collapses the line breaks
  const looksLikeHtml = /<\/?[a-z][^>]*>/i.test(raw);
  const text = looksLikeHtml
    ? htmlToText(raw, {
        wordwrap: false,
        selectors: [{ selector: 'a', options: { ignoreHref: true } }],
      })
    : String(raw);

  // Ignore unfilled template placeholders like "[specific industries like finance, etc.]"
  const cleanedText = text.replace(/\[[^\]]*\]/g, ' ');
  const s = splitSections(cleanedText);

  const requiredText = [s.intro, s.responsibilities, s.qualifications].join('\n');
  const preferredText = s.preferred;

  const requiredSkills = extractSkills(requiredText);
  const preferredSkills = extractSkills(preferredText).filter((x) => !requiredSkills.includes(x));

  let minYears = 0;
  for (const m of requiredText.matchAll(/(\d{1,2})\+?\s*(?:years?|yrs?)/gi)) {
    minYears = Math.max(minYears, Number(m[1]));
  }

  const educationLevel = educationLevelFromDegreeType(education);

  return {
    text: [positionName, requiredText, preferredText].filter(Boolean).join('\n'),
    requiredSkills,
    preferredSkills,
    minYears,
    educationLevel,
    educationLevelName: LEVEL_NAMES[educationLevel],
    location: jobLocation,
    positionName,
  };
}

module.exports = { parseJob };

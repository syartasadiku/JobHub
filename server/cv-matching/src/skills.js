const fs = require('fs');
const path = require('path');

let compiled = null;
const categories = new Map();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function load() {
  if (compiled) return compiled;
  const file = path.join(__dirname, '..', 'data', 'skills.csv');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).slice(1).filter((l) => l.trim());

  compiled = lines.map((line) => {
    const [skill, aliases = '', category = ''] = line.split(',');
    const name = skill.trim().toLowerCase();
    const terms = [name, ...aliases.split('|')]
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    categories.set(name, category.trim());
    // custom word boundaries so "java" doesn't match "javascript", "sql" doesn't match "mysql".
    // (?:s|es)? lets plurals match ("negotiation" -> "negotiations", "radiograph" -> "radiographs")
    const regex = new RegExp(
      `(?<![a-z0-9+#])(?:${terms.map(escapeRegex).join('|')})(?:s|es)?(?![a-z0-9+#])`,
      'i'
    );
    return { skill: name, regex };
  });
  return compiled;
}

function extractSkills(text) {
  const normalized = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  return load()
    .filter((s) => s.regex.test(normalized))
    .map((s) => s.skill);
}

// Soft skills (communication, teamwork...) appear in every job, so they are not used for scoring
function isSoft(skill) {
  load();
  return categories.get(skill) === 'soft';
}

module.exports = { extractSkills, isSoft };

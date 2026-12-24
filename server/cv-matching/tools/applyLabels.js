#!/usr/bin/env node
// node tools/applyLabels.js  -> fills eval/test/ground_truth.csv (backup: ground_truth.before_labels.csv)
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');

const FILE = path.resolve(__dirname, '..', 'eval', 'test', 'ground_truth.csv');
const BACKUP = FILE.replace('ground_truth.csv', 'ground_truth.before_labels.csv');

// the 36 rows that were blank: [relevance, rationale]
const LABELS = {
  't_001.pdf|11': [1, 'digital marketing with some creative work but not a designer'],
  't_002.pdf|8': [0, 'administrative assistant'],
  't_003.pdf|8': [1, 'IT support and network admin but no database work'],
  't_005.pdf|4': [0, 'healthcare application specialist'],
  't_006.pdf|8': [1, 'IT specialist and COBOL programmer but no DBA work'],
  't_007.pdf|12': [2, 'sales with cold calling and monthly quotas'],
  't_008.pdf|11': [0, 'teacher'],
  't_009.pdf|11': [0, 'teacher'],
  't_010.pdf|7': [0, 'purchasing agent without finance duties'],
  't_011.pdf|4': [0, 'customer service'],
  't_012.pdf|7': [2, 'staff accountant with tax and reporting but not a manager'],
  't_013.pdf|11': [3, 'graphic designer with print branding and web'],
  't_014.pdf|11': [0, 'office and operations coordinator'],
  't_015.pdf|4': [0, 'medical assistant'],
  't_016.pdf|8': [1, 'IT director without database specialisation'],
  't_017.pdf|12': [0, 'campus recruiter'],
  't_018.pdf|9': [0, 'financial technician'],
  't_018.pdf|10': [0, 'financial technician'],
  't_019.pdf|4': [0, 'banker'],
  't_020.pdf|7': [1, 'bank branch manager with profitability focus but no finance reporting'],
  't_023.pdf|9': [0, 'customer support manager'],
  't_023.pdf|10': [1, 'customer service management and the job accepts customer service experience'],
  't_025.pdf|9': [0, 'paralegal'],
  't_025.pdf|10': [0, 'paralegal'],
  't_026.pdf|9': [2, 'holds commercial multi-engine pilot certificate but works as avionics technician with no flight hours shown'],
  't_026.pdf|10': [0, 'avionics technician'],
  't_027.pdf|12': [2, 'B2B sales with cold calling training and full quota achievement'],
  't_028.pdf|4': [0, 'digital marketing manager'],
  't_029.pdf|9': [0, 'government relations'],
  't_029.pdf|10': [0, 'government relations'],
  't_031.pdf|9': [0, 'nonprofit program director'],
  't_031.pdf|10': [0, 'nonprofit program director'],
  't_032.pdf|7': [0, 'retail assistant manager'],
  't_033.pdf|12': [1, 'call center quality assurance and training but not sales'],
  't_034.pdf|8': [2, 'IT director with SQL data warehouses backup and recovery but not hands-on DBA'],
  't_035.pdf|7': [1, 'accountant at bookkeeping and receivables level'],
};

// pre-filled "different field (auto)" zeros that I changed after reading the CV
const OVERRIDES = {
  't_018.pdf|7': [2, 'financial technician with budget reconciliation audits and bachelor degree'],
  't_019.pdf|7': [1, 'banker with financial solutions but not a finance manager'],
  't_021.pdf|7': [1, 'MBA in management and finance but call center supervisor'],
  't_021.pdf|12': [1, 'call center supervisor but not a caller'],
  't_025.pdf|4': [1, 'licensed paralegal in litigation but no law degree'],
  't_029.pdf|7': [1, 'past budget director but current role is government relations'],
  't_011.pdf|12': [1, 'call center customer service with sales incentives'],
  't_011.pdf|10': [1, 'customer service experience'],
  't_007.pdf|10': [1, 'retail customer service'],
  't_024.pdf|12': [1, 'sales with CRM and early cold calling'],
  't_032.pdf|12': [1, 'retail sales above quota'],
};

if (!fs.existsSync(BACKUP)) fs.copyFileSync(FILE, BACKUP);
const rows = Papa.parse(fs.readFileSync(BACKUP, 'utf8'), { header: true, skipEmptyLines: true }).data;

const missing = [];
for (const r of rows) {
  const key = `${r.cv.trim()}|${String(r.job).trim()}`;
  const blank = String(r.relevance).trim() === '';
  if (blank) {
    if (LABELS[key]) [r.relevance, r.rationale] = LABELS[key];
    else missing.push(key);
  } else if (OVERRIDES[key] && String(r.relevance).trim() === '0') {
    [r.relevance, r.rationale] = OVERRIDES[key];
  }
}
if (missing.length) { console.error('Blank rows without a label:', missing.join(', ')); process.exit(1); }

fs.writeFileSync(FILE, Papa.unparse(rows, { quotes: true }), 'utf8');

const strong = {};
const all = {};
for (const r of rows) {
  all[r.job] = all[r.job] || [];
  all[r.job].push(Number(r.relevance));
  strong[r.job] = (strong[r.job] || 0) + (Number(r.relevance) >= 2 ? 1 : 0);
}
console.log('job  CVs  relevant(>=2)  max label');
for (const j of Object.keys(all)) console.log(`${j.padStart(3)}  ${String(all[j].length).padStart(3)}  ${String(strong[j]).padStart(13)}  ${Math.max(...all[j])}`);
#!/usr/bin/env node
// node tools/applyNewLabels.js -> labels t_037..t_074 for every job in eval/test/jobs.json
// backup: eval/test/ground_truth.before_newlabels.csv
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');

const T = path.resolve(__dirname, '..', 'eval', 'test');
const FILE = path.join(T, 'ground_truth.csv');
const BACKUP = path.join(T, 'ground_truth.before_newlabels.csv');
const jobIds = JSON.parse(fs.readFileSync(path.join(T, 'jobs.json'), 'utf8')).map((j) => String(j.id));

// job -> [relevance, rationale]. Any job not listed for a CV is 0 (different field).
const L = {
  't_037.pdf': { 5: [1, 'general manager of a small institute office and events'], 7: [1, 'bookkeeping and payroll as part of office management'] },
  't_038.pdf': { 7: [3, 'acting finance manager with IFRS reporting budgeting and ERP'], 5: [1, 'finance manager with team leadership but not an executive'] },
  't_039.pdf': { 8: [2, 'DB2 database administration certification but mainframe programmer role'] },
  't_040.pdf': { 12: [1, 'consultative retail sales without phone prospecting'] },
  't_041.pdf': { 11: [3, 'graphic designer with Adobe suite and print production'] },
  't_042.pdf': { 7: [1, 'commercial banking relationship manager with treasury focus'], 5: [1, 'bank vice president but relationship management scope'] },
  't_043.pdf': { 15: [1, 'tech support with network skills but short experience'] },
  't_044.pdf': { 12: [1, 'B2B account manager listing cold calling but field based'] },
  't_045.pdf': { 5: [2, 'director and VP of operations and engineering leading teams'] },
  't_046.pdf': {},
  't_047.pdf': { 7: [2, 'corporate accountant with SAP and financial statement analysis but junior'] },
  't_048.pdf': { 7: [2, 'account and finance manager with reporting and budgeting but entry level in US'] },
  't_049.pdf': { 12: [2, 'outbound titled call center role but mostly inbound service without quotas'] },
  't_050.pdf': { 5: [1, 'gym general manager leading a small team'] },
  't_051.pdf': { 7: [1, 'loan officer with credit and collections knowledge'], 5: [1, 'vice president owner of a small lending business'] },
  't_052.pdf': { 11: [3, 'lead senior graphic designer with Adobe and 3D tools'] },
  't_053.pdf': { 15: [2, 'IT support with network troubleshooting and security but support level'], 13: [1, 'telecom and VoIP support but not engineering'] },
  't_054.pdf': { 7: [3, 'finance manager handling reporting cash management and forecasting'], 5: [1, 'finance manager at a small agency'] },
  't_055.pdf': { 13: [3, 'RF systems engineer on satellite communications with MS in electrical engineering'] },
  't_056.pdf': { 7: [2, '35 years accounting with SAP budgeting and variance analysis but not a manager'] },
  't_057.pdf': { 15: [3, 'network administrator with DHCP DNS firewall and backups'], 13: [1, 'networking background but not telecom engineering'] },
  't_058.pdf': { 12: [2, 'inside sales with appointment booking in healthcare'] },
  't_059.pdf': {},
  't_060.pdf': { 5: [1, 'owner of a small freelance marketing business'], 11: [1, 'video and digital content creation'] },
  't_061.pdf': { 11: [2, 'graphic designer and illustrator but short experience'] },
  't_062.pdf': { 7: [3, 'finance manager with MBA and SAP and 20 years'], 5: [1, 'finance manager but not an executive'] },
  't_063.pdf': { 11: [1, 'multimedia producer with some graphic design'] },
  't_064.pdf': { 8: [2, 'data architect with deep database technology but leadership role'], 5: [2, 'vice president principal leading a technology team'] },
  't_065.pdf': { 5: [3, 'president and CEO of a nonprofit with board and budget'] },
  't_066.pdf': { 15: [2, 'IT administrator with server LAN and WAN work but desktop support emphasis'] },
  't_067.pdf': { 11: [3, 'web and graphic designer with Adobe suite'] },
  't_068.pdf': { 8: [1, 'software engineer with PL/SQL and SQL Server but no administration'] },
  't_069.pdf': { 11: [3, 'graphic designer with editorial and packaging work'] },
  't_070.pdf': { 15: [3, 'system administrator with detailed AD patching and security duties'] },
  't_071.pdf': { 15: [3, 'network administration veteran with servers firewalls and backups'], 8: [1, 'managed SQL servers as part of IT'], 13: [1, 'managed PBX and call servers'] },
  't_072.pdf': { 15: [2, 'systems administrator with Unix Linux and security certification'] },
  't_073.pdf': { 13: [2, '25 years telecom engineering support with CAD'] },
  't_074.pdf': { 12: [3, 'inside sales with cold calling and quota attainment'] },
};

if (!fs.existsSync(BACKUP)) fs.copyFileSync(FILE, BACKUP);
const rows = Papa.parse(fs.readFileSync(BACKUP, 'utf8'), { header: true, skipEmptyLines: true }).data;
const byKey = new Map(rows.map((r) => [`${r.cv.trim()}|${String(r.job).trim()}`, r]));

for (const [cv, labels] of Object.entries(L)) {
  if (!fs.existsSync(path.join(T, 'cvs', cv))) throw new Error(`CV not found: ${cv}`);
  for (const j of Object.keys(labels)) if (!jobIds.includes(j)) throw new Error(`${cv}: job ${j} is not in jobs.json`);
  for (const j of jobIds) {
    const [rel, why] = labels[j] || [0, 'different field'];
    const r = byKey.get(`${cv}|${j}`);
    if (r) { r.relevance = String(rel); r.rationale = why; }
    else rows.push({ cv, job: j, relevance: String(rel), rationale: why });
  }
}
const blank = rows.filter((r) => String(r.relevance).trim() === '');
if (blank.length) { console.error(`${blank.length} rows still blank, e.g. ${blank[0].cv}|${blank[0].job}`); process.exit(1); }
fs.writeFileSync(FILE, Papa.unparse(rows, { quotes: true }), 'utf8');
console.log(`Labelled ${Object.keys(L).length} CVs. Total rows: ${rows.length}`);
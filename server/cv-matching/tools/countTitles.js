#!/usr/bin/env node
// node tools/countTitles.js  -> counts Kaggle CVs per job (dry run, copies nothing)
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');

const RAW = path.resolve(__dirname, '..', 'eval', 'kaggle_raw');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : [p]; });
const csv = walk(RAW).find((f) => /Resume\.csv$/i.test(f));
const rows = Papa.parse(fs.readFileSync(csv, 'utf8'), { header: true, skipEmptyLines: true }).data;

// win = how many leading characters of the CV are searched
const JOBS = {
  '7 Financial Manager':      { re: /financ(e|ial)\s+(manager|director|controller)|controller|accounting manager/i, win: 80 },
  '11 Graphic Designer':      { re: /graphic design/i, win: 80 },
  '8 Database Administrator': { re: /database|\bdba\b|\bsql\b|data (engineer|warehouse|analyst)|oracle/i, win: 400 },
  '12 Telemarketer':          { re: /telemarket|cold call|outbound call|call cent(er|re)|inside sales/i, win: 600 },
  '13 Telecom Engineering':   { re: /telecom|wireless engineer|network engineer|\brf\b/i, win: 150 },
  '15 Network/Systems Admin': { re: /network (administrator|engineer|admin)|systems? administrator|sysadmin/i, win: 150 },
  '5 Chief Executive':        { re: /chief executive|\bceo\b|managing director|\bpresident\b/i, win: 80 },
  '4 Lawyer (fixed regex)':   { re: /attorney|\blawyer\b|general counsel|legal counsel/i, win: 80 },
};

for (const [name, { re, win }] of Object.entries(JOBS)) {
  const hits = rows.filter((r) => re.test(String(r.Resume_str || '').slice(0, win)));
  const byCat = {};
  hits.forEach((r) => { byCat[r.Category] = (byCat[r.Category] || 0) + 1; });
  console.log(`\n${name} (first ${win} chars): ${hits.length} CVs ${JSON.stringify(byCat)}`);
  hits.slice(0, 4).forEach((r) => console.log('   ', String(r.Resume_str).replace(/\s+/g, ' ').slice(0, 70)));
}
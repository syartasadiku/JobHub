#!/usr/bin/env node
/**
 * node tools/exportJobs.js --list          show jobs in the portal database (id, field, position)
 * node tools/exportJobs.js 21 30 35 41     export these job ids to eval/test/jobs/ and eval/test/jobs.json
 */
const fs = require('fs');
const path = require('path');
const pool = require('../src/db');

const OUT = path.resolve(__dirname, '..', 'eval', 'test');
const BASE = `SELECT jp.ID AS id, jp.jobSummary, jp.education, jp.jobLocation,
       pos.position AS positionName, jf.field AS fieldName
  FROM jobposts jp
  LEFT JOIN \`job positions\` pos ON pos.id = jp.JobPositionId
  LEFT JOIN jobfields jf ON jf.id = pos.JobFieldId`;

(async () => {
  const args = process.argv.slice(2);

  if (!args.length || args.includes('--list')) {
    const [rows] = await pool.query(`${BASE} ORDER BY jf.field, jp.ID`);
    console.table(rows.map((r) => ({
      id: r.id, field: r.fieldName, position: r.positionName, location: r.jobLocation,
      textLength: String(r.jobSummary || '').length,
    })));
    return;
  }

  fs.mkdirSync(path.join(OUT, 'jobs'), { recursive: true });
  const meta = [];
  for (const id of args.map(Number)) {
    const [rows] = await pool.query(`${BASE} WHERE jp.ID = ?`, [id]);
    if (!rows.length) { console.warn(`Job ${id} not found`); continue; }
    const r = rows[0];
    fs.writeFileSync(path.join(OUT, 'jobs', `job_${id}.html`), r.jobSummary || '', 'utf8');
    meta.push({
      id, file: `test/jobs/job_${id}.html`, position: r.positionName,
      education: r.education || null, location: r.jobLocation || null, group: r.fieldName,
    });
    console.log(`exported job ${id}: ${r.fieldName} / ${r.positionName}`);
  }
  fs.writeFileSync(path.join(OUT, 'jobs.json'), JSON.stringify(meta, null, 2), 'utf8');
  console.log('Saved eval/test/jobs.json');
})()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end && pool.end());
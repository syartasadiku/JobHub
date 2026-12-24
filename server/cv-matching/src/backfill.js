const pool = require('./db');
const { rankJob } = require('./matcher');

(async () => {
  try {
    const [jobs] = await pool.query(
      'SELECT DISTINCT JobPostID FROM applicantlists WHERE UserId IS NOT NULL AND JobPostID IS NOT NULL'
    );
    for (const { JobPostID } of jobs) {
      try {
        const ranked = await rankJob(JobPostID, { save: true });
        const scored = ranked.filter((r) => r.total != null).length;
        console.log(`job ${JobPostID}: scored ${scored}/${ranked.length}`);
      } catch (e) {
        console.error(`job ${JobPostID} failed: ${e.message}`);
      }
    }
  } finally {
    await pool.end();
  }
})();
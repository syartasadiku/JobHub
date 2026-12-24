const express = require('express');
const cors = require('cors');
const pool = require('./db');
const { matchUserToJob, rankJob } = require('./matcher');

const router = express.Router();

// POST /match  { "jobId": 1, "userId": 3 }
// Call this right after a candidate applies. Scores and saves the result.
router.post('/match', async (req, res) => {
  try {
    const { jobId, userId } = req.body;
    if (!jobId || !userId) return res.status(400).json({ error: 'jobId and userId are required' });
    const result = await matchUserToJob(Number(jobId), Number(userId), { save: true });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /jobs/:id/ranking            -> recompute and return ranking
// GET /jobs/:id/ranking?save=1     -> also save to the DB
router.get('//jobs/:jobId/users/:userId', async (req, res) => {
  try {
    const ranked = await rankJob(Number(req.params.id), { save: req.query.save === '1' });
    res.json(ranked);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /jobs/:id/ranking/stored  -> fast: reads saved scores only, no model needed
router.get('/jobs/:id/ranking/stored', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT m.UserId, u.firstName, u.lastName, m.totalScore, m.breakdown,
              m.matchedSkills, m.missingSkills, m.createdAt
         FROM match_results m
         JOIN users u ON u.id = m.UserId
        WHERE m.JobPostID = ?
        ORDER BY m.totalScore DESC`,
      [Number(req.params.id)]
    );
    res.json(
      rows.map((r) => ({
        ...r,
        breakdown: JSON.parse(r.breakdown || '{}'),
        matchedSkills: JSON.parse(r.matchedSkills || '[]'),
        missingSkills: JSON.parse(r.missingSkills || '[]'),
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/jobs/:jobId/users/:userId', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT totalScore, breakdown, matchedSkills, missingSkills, createdAt
         FROM match_results WHERE JobPostID = ? AND UserId = ?`,
      [Number(req.params.jobId), Number(req.params.userId)]
    );
    if (!rows.length) return res.status(404).json({ message: 'Not scored yet' });
    const r = rows[0];
    res.json({
      totalScore: Number(r.totalScore),
      breakdown: JSON.parse(r.breakdown || '{}'),
      matchedSkills: JSON.parse(r.matchedSkills || '[]'),
      missingSkills: JSON.parse(r.missingSkills || '[]'),
      createdAt: r.createdAt,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/health', (_req, res) => res.json({ ok: true }));

module.exports = router;

// Standalone mode: node src/server.js
if (require.main === module) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/cv', router);
  const port = process.env.PORT || 4000;
  app.listen(port, () => console.log(`CV matching API on http://localhost:${port}/cv`));
}
const express = require('express');
const pool = require('./db');
const config = require('./config');
const { matchUserToJob } = require('./matcher');

const router = express.Router();
const COMPONENTS = ['semantic', 'skills', 'experience', 'education', 'location'];

// effective weights (components that could not be determined are left out, the rest are rescaled)
// and the points each component adds to the total
function weightsAndPoints(breakdown) {
  const w = { ...config.weights };
  for (const k of COMPONENTS) if (breakdown[k] == null) w[k] = 0;
  const sum = COMPONENTS.reduce((a, k) => a + w[k], 0) || 1;
  const out = {};
  for (const k of COMPONENTS) {
    out[k] = {
      value: breakdown[k],
      weight: Math.round((w[k] / sum) * 1000) / 10,
      points: breakdown[k] == null ? null : Math.round(((breakdown[k] * w[k]) / sum) * 10) / 10,
    };
  }
  return out;
}

// GET /api/applicantlists/:id/score-details
router.get('/:id/score-details', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid applicant id' });

    const [[row]] = await pool.query(
      'SELECT id, JobPostID, UserId, resumeAIScore FROM applicantlists WHERE id = ?', [id]
    );

    if (!row) return res.status(404).json({ error: 'Applicant not found' });

    let resumeUrl = null;
    const [resumes] = await pool.query(
      'SELECT * FROM resumes WHERE UserId = ? ORDER BY updatedAt DESC LIMIT 1', 
      [row.UserId]
    );
    
    if (resumes && resumes.length > 0) {
      const fileName = resumes[0].s3_key || resumes[0].s3Key;
      if (fileName) {
        // Note: This assumes you are serving the files at http://localhost:5000/resumes/
        // If your static folder route is different, change the URL below.
        resumeUrl = `http://localhost:5000/api/resumes/${resumes[0].id}/file`; 
      }
    }

    let candidateLocation = 'Not specified';
    const [[workLoc]] = await pool.query(
      'SELECT city, country FROM workexperiences WHERE UserId = ? AND city IS NOT NULL AND city != "" ORDER BY startDate DESC LIMIT 1',
      [row.UserId]
    );
    if (workLoc && workLoc.city) {
      candidateLocation = `${workLoc.city}${workLoc.country ? ', ' + workLoc.country : ''}`;
    } else {
      const [[eduLoc]] = await pool.query(
        'SELECT city, country FROM education WHERE UserId = ? AND city IS NOT NULL AND city != "" LIMIT 1',
        [row.UserId]
      );
      if (eduLoc && eduLoc.city) {
        candidateLocation = `${eduLoc.city}${eduLoc.country ? ', ' + eduLoc.country : ''}`;
      }
    }
    // -------------------------------------------------------------------------------

    // 1. Calculate the score without saving
    let r = await matchUserToJob(row.JobPostID, row.UserId, { save: false });
    let scoreUpdated = false;

    // 2. Check if it's different. If so, save it to the DB!
    if (!r.notScored && r.total != null && Math.abs(r.total - row.resumeAIScore) > 0.01) {
      r = await matchUserToJob(row.JobPostID, row.UserId, { save: true });
      scoreUpdated = true;
    }

    // rank among this job's scored applicants, using the (possibly updated) score
    let rank = null;
    const currentScore = scoreUpdated ? r.total : row.resumeAIScore;
    if (currentScore != null) {
      const [[c]] = await pool.query(
        'SELECT COUNT(*) AS total, SUM(resumeAIScore > ?) AS better FROM applicantlists WHERE JobPostID = ? AND resumeAIScore IS NOT NULL',
        [currentScore, row.JobPostID]
      );
      rank = { position: Number(c.better || 0) + 1, outOf: Number(c.total) };
    }

    if (r.notScored) {
      return res.json({ 
        applicantId: row.id, 
        name: r.name, 
        notScored: true, 
        rank, 
        resumeUrl,
        warnings: r.warnings || [] 
      });
    }

    const notes = [...(r.notes || [])];
    if (r.semanticMethod && r.semanticMethod !== 'embeddings') {
      notes.push('Approximate text similarity was used because the language model was unavailable.');
    }

    res.json({
      applicantId: row.id,
      name: r.name,
      notScored: false,
      total: r.total,
      storedScore: currentScore,
      scoreUpdated, // <--- Tell the frontend we updated it
      rank,
      resumeUrl, // <--- Added here for the standard response
      components: weightsAndPoints(r.breakdown),
      skills: {
        required: [...r.matchedSkills, ...r.missingSkills],
        evidenced: r.matchedSkills.filter((s) => !r.claimedOnlySkills.includes(s)),
        claimedOnly: r.claimedOnlySkills,
        missing: r.missingSkills,
        preferredMatched: r.matchedPreferred,
      },
      cv: r.cvInfo,
      job: r.jobInfo,
      cvLocation: candidateLocation,
      notes,
      warnings: r.warnings || [],
    });
  } catch (err) {
    console.error('score-details failed:', err);
    res.status(500).json({ error: 'Could not calculate the score details' });
  }
});

module.exports = router;
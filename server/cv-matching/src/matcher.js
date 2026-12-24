const path = require('path');
const fs = require('fs/promises');
const pool = require('./db');
const config = require('./config');
const { extractText } = require('./extract');
const { parseCv } = require('./parseCv');
const { parseJob } = require('./parseJob');
const { scoreMatch } = require('./scoring');

const stripTags = (s) => String(s || '').replace(/<[^>]*>/g, ' ');
const MIN_READABLE_WORDS = 50; // same limit as the FAIL status in tools/checkResumes.js
const countWords = (s) => String(s || '').split(/\s+/).filter(Boolean).length;

// ---------- DB loaders ----------
async function loadJob(jobId) {
  const [rows] = await pool.query(
    `SELECT jp.*, pos.position AS positionName, jf.field AS fieldName
       FROM jobposts jp
       LEFT JOIN \`job positions\` pos ON pos.id = jp.JobPositionId
       LEFT JOIN jobfields jf ON jf.id = pos.JobFieldId
      WHERE jp.ID = ?`,
    [jobId]
  );
  if (!rows.length) throw new Error(`Job post ${jobId} not found`);
  return rows[0];
}

async function loadCandidate(userId) {
  const [[user]] = await pool.query('SELECT id, firstName, lastName FROM users WHERE id = ?', [userId]);
  if (!user) throw new Error(`User ${userId} not found`);
  const [resumes] = await pool.query(
    'SELECT * FROM resumes WHERE UserId = ? ORDER BY updatedAt DESC LIMIT 1',
    [userId]
  );
  const [education] = await pool.query('SELECT * FROM education WHERE UserId = ?', [userId]);
  const [work] = await pool.query('SELECT * FROM workexperiences WHERE UserId = ?', [userId]);
  return { user, resume: resumes[0] || null, education, work };
}

function structuredToText({ education, work }) {
  const edu = education.map((e) =>
    [e.degreeType, e.degreeName, e.schoolName, e.city, e.country, e.description].filter(Boolean).join(' ')
  );
  const exp = work.map((w) =>
    [w.jobTitle, w.companyName, w.city, w.country, stripTags(w.description)].filter(Boolean).join(' ')
  );
  return [...edu, ...exp].join('\n');
}

// ---------- building blocks ----------
function prepareJob(jobRow) {
  return parseJob(jobRow.jobSummary, {
    education: jobRow.education,
    jobLocation: jobRow.jobLocation,
    positionName: jobRow.positionName,
  });
}

async function buildCandidateProfile(userId) {
  const cand = await loadCandidate(userId);
  const warnings = [];
  let fileText = '';

  if (cand.resume) {
    const key = cand.resume.s3_key || cand.resume.s3Key;
    const filePath = path.join(config.resumesDir, key);
    try {
      fileText = await extractText(filePath, cand.resume.mime || '');
      if (fileText.length < 100) {
        warnings.push('CV text is very short (scanned PDF? OCR is not supported yet)');
      }
    } catch (err) {
      warnings.push(`Could not read CV file ${filePath}: ${err.message}`);
    }
  } else {
    warnings.push('User has no uploaded CV; using profile data only');
  }

  const cvText = [fileText, structuredToText(cand)].filter(Boolean).join('\n');
  const cv = parseCv(cvText, { workExperiences: cand.work, education: cand.education });
  return { cand, cv, cvText, fileText, warnings };
}

async function saveResult(jobId, userId, result, profile) {
  await pool.query(
    `INSERT INTO match_results (JobPostID, UserId, totalScore, breakdown, matchedSkills, missingSkills, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE totalScore = VALUES(totalScore), breakdown = VALUES(breakdown),
       matchedSkills = VALUES(matchedSkills), missingSkills = VALUES(missingSkills), createdAt = NOW()`,
    [
      jobId,
      userId,
      result.total,
      JSON.stringify(result.breakdown),
      JSON.stringify(result.matchedSkills),
      JSON.stringify(result.missingSkills),
    ]
  );
  await pool.query('UPDATE applicantlists SET resumeAIScore = ? WHERE JobPostID = ? AND UserId = ?', [
    result.total,
    jobId,
    userId,
  ]);
  if (profile.cand.resume) {
    await pool.query(
      `INSERT INTO cv_profiles (UserId, resumeId, rawText, skills, yearsExperience, educationLevel, parsedAt)
       VALUES (?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE rawText = VALUES(rawText), skills = VALUES(skills),
         yearsExperience = VALUES(yearsExperience), educationLevel = VALUES(educationLevel), parsedAt = NOW()`,
      [
        userId,
        profile.cand.resume.id,
        profile.fileText,
        JSON.stringify(profile.cv.skills),
        profile.cv.yearsExperience,
        profile.cv.educationLevelName,
      ]
    );
  }
}

// ---------- public API ----------
async function matchUserToJob(jobId, userId, { save = false, _job } = {}) {
  const jobRow = _job?.row || (await loadJob(jobId));
  const job = _job?.parsed || prepareJob(jobRow);
  const profile = await buildCandidateProfile(userId);
  const hasData = countWords(profile.cvText) >= MIN_READABLE_WORDS;
  if (!hasData) {
    return {
      userId,
      name: `${profile.cand.user.firstName || ''} ${profile.cand.user.lastName || ''}`.trim(),
      total: null,
      notScored: true,
      matchedSkills: [],
      missingSkills: [],
      warnings: [...profile.warnings, 'Not enough readable CV or profile text: candidate not scored'],
    };
  }

  const result = await scoreMatch({ cv: profile.cv, job, cvText: profile.cvText });

  if (save) await saveResult(jobId, userId, result, profile);

  return {
    userId,
    name: `${profile.cand.user.firstName || ''} ${profile.cand.user.lastName || ''}`.trim(),
    ...result,
    cvInfo: {
      yearsExperience: profile.cv.yearsExperience,
      educationLevel: profile.cv.educationLevelName,
    },
    jobInfo: {
      position: job.positionName,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      minYears: job.minYears,
      educationLevel: job.educationLevelName,
      location: job.location,
    },
    warnings: profile.warnings,
  };
}

async function rankJob(jobId, { save = false } = {}) {
  const row = await loadJob(jobId);
  const parsed = prepareJob(row);
  const [apps] = await pool.query(
    'SELECT DISTINCT UserId FROM applicantlists WHERE JobPostID = ? AND UserId IS NOT NULL',
    [jobId]
  );
  const results = [];
  for (const { UserId } of apps) {
    try {
      results.push(await matchUserToJob(jobId, UserId, { save, _job: { row, parsed } }));
    } catch (err) {
      results.push({ userId: UserId, name: '?', total: null, notScored: true, error: err.message, warnings: [] });
    }
  }
  return results.sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
}

// Test without a DB: CV file + job text file
async function matchFiles(cvPath, jobPath, jobMeta = {}) {
  const cvText = await extractText(cvPath);
  if (countWords(cvText) < MIN_READABLE_WORDS) {
    return { total: null, notScored: true, matchedSkills: [], missingSkills: [], warnings: ['Not enough readable CV or profile text: candidate not scored'] };
  }
  const cv = parseCv(cvText);
  const jobRaw = await fs.readFile(jobPath, 'utf8');
  const job = parseJob(jobRaw, jobMeta);
  const result = await scoreMatch({ cv, job, cvText });
  return {
    ...result,
    cvInfo: { yearsExperience: cv.yearsExperience, educationLevel: cv.educationLevelName },
    jobInfo: {
      position: job.positionName,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      minYears: job.minYears,
      educationLevel: job.educationLevelName,
      location: job.location,
    },
    warnings: cvText.length < 100 ? ['CV text is very short'] : [],
  };
}

async function rescoreUser(userId) {
  const [apps] = await pool.query(
    'SELECT DISTINCT JobPostID FROM applicantlists WHERE UserId = ? AND JobPostID IS NOT NULL',
    [userId]
  );
  const out = [];
  for (const { JobPostID } of apps) {
    out.push(await matchUserToJob(JobPostID, userId, { save: true }));
  }
  return out;
}

module.exports = { matchUserToJob, rankJob, matchFiles, loadJob, rescoreUser };
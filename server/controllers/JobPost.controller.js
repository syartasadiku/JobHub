import { Op, Sequelize } from "sequelize";
import JobPost from "../models/JobPost.entity.js";
import JobPosition from "../models/jobposition.entity.js";
import Company from "../models/Company.entity.js";
import CompanyLogo from "../models/CompanyLogo.entity.js";
import config from '../cv-matching/src/config.js';

// Import the AI Matcher
import { matchUserToJob } from '../cv-matching/src/matcher.js'; 

// Single place that decides "who is asking". Replace with real session/JWT auth when you add it.
const getUserId = (req) => Number(req.user?.id || req.query.userId);

// Builds the same shape that ScoreDetailsModal already renders for recruiters.
function toScoreDetails(match) {
  const position = match.jobInfo?.position || 'Job';
  if (match.notScored || match.total == null) {
    return { name: position, notScored: true, warnings: match.warnings || [], notes: [] };
  }

  const keys = ['semantic', 'skills', 'experience', 'education', 'location'];
  const b = match.breakdown || {};
  const included = keys.filter((k) => b[k] != null);
  const wSum = included.reduce((a, k) => a + config.weights[k], 0) || 1; // unknown components are left out and the rest rescaled
  const components = {};
  for (const k of keys) {
    components[k] = b[k] != null
      ? { value: b[k], weight: Math.round((config.weights[k] / wSum) * 1000) / 10 }
      : { value: null, weight: 0 };
  }

  const matched = match.matchedSkills || [];
  const missing = match.missingSkills || [];
  const claimedOnly = match.claimedOnlySkills || [];
  const evidenced = matched.filter((s) => !claimedOnly.includes(s));
  const years = match.cvInfo?.yearsExperience ?? 0;
  const edu = match.cvInfo?.educationLevel || 'unknown';

  const tips = [];
  if (missing.length) tips.push(`The job asks for skills that were not found in your CV: ${missing.slice(0, 6).join(', ')}. If you have them, name them and say where you used them.`);
  if (claimedOnly.length) tips.push('Skills that appear only in a skills list get half credit. Describe where you used them in your work experience.');
  if (!(years > 0)) tips.push('No work dates were found. Write each job with its dates (for example "March 2019 - June 2022") so your experience can be read.');
  if (edu === 'unknown') tips.push('No degree was detected. Add your education with the degree name and school.');
  if (b.location === 0 && match.jobInfo?.location) tips.push(`Your CV does not mention the job location (${match.jobInfo.location}). This is only a small part of the score.`);

  return {
    name: position,
    total: match.total,
    components,
    skills: { required: [...matched, ...missing], evidenced, claimedOnly, missing, preferredMatched: match.matchedPreferred || [] },
    cv: { yearsExperience: years, educationLevel: edu },
    tips,
    notes: match.notes || [],
    warnings: match.warnings || [],
  };
}

// Controller functions
const JobPostController = {
  // Create a new JobPost
  async createJobPost(req, res) {
    try {
      const { CompanyID } = req.body;
      const CompanyRecord = await Company.findByPk(CompanyID);
      if (!CompanyRecord) {
        return res.status(404).json({ message: "Company not found" });
      }

      CompanyRecord.FreeJobPosted = true;
      await CompanyRecord.save();

      const newJobPost = await JobPost.create(req.body);
      return res.status(201).json(newJobPost);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Get all JobPosts
  async getJobPosts(req, res) {
    try {
      const {
        page = 1,
        limit = 10,
        nat,
        q,
        loc,
        sFrom,
        sTo,
        ed,
        cf,
        jp,
      } = req.query;
      const offset = (page - 1) * limit;

      const filter = { is_Active: true };
      if (nat) filter.nationality = nat;
      if (loc) filter.interviewMethod = loc;
      if (sFrom) filter.salary_From = { [Op.gte]: sFrom };
      if (sTo) filter.salary_To = { [Op.lte]: sTo };
      if (ed) filter.education = ed;
      if (jp) filter.JobPositionId = jp;
      if (cf) filter.CompanyID = cf;

      if (q) {
        filter[Op.or] = [
          Sequelize.where(
            Sequelize.fn("LOWER", Sequelize.col("jobSummary")),
            "LIKE",
            `%${q.toLowerCase()}%`
          ),
          Sequelize.where(
            Sequelize.fn("LOWER", Sequelize.col("interviewMethod")),
            "LIKE",
            `%${q.toLowerCase()}%`
          ),
          Sequelize.where(
            Sequelize.fn("LOWER", Sequelize.col("Job Position.position")),
            "LIKE",
            `%${q.toLowerCase()}%`
          ),
          Sequelize.where(
            Sequelize.fn("LOWER", Sequelize.col("Company.CompanyName")),
            "LIKE",
            `%${q.toLowerCase()}%`
          ),
        ];
      }

      const { count, rows: jobPosts } = await JobPost.findAndCountAll({
        where: filter,
        include: [
          {
            model: JobPosition,
            as: "Job Position",
          },
          {
            model: Company,
            as: "Company",
            include: [
              {
                model: CompanyLogo,
                as: "CompanyLogo",
              },
            ],
          },
        ],
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [["createdAt", "DESC"]],
      });

      return res.status(200).json({
        totalItems: count,
        totalPages: Math.ceil(count / limit),
        currentPage: parseInt(page),
        jobPosts,
      });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  async getPopularJobs(req, res) {
    try {
      const jobPosts = await JobPost.findAll({
        include: [
          {
            model: JobPosition,
            as: "Job Position",
          },
        ],
      });

      const jobLikes = jobPosts.reduce((acc, jobPost) => {
        const position = jobPost["Job Position"].position;
        if (!acc[position]) {
          acc[position] = {
            ...jobPost["Job Position"].toJSON(),
            totalLikes: 0,
          };
        }
        acc[position].totalLikes += jobPost.likes;
        return acc;
      }, {});

      const jobLikesArray = Object.values(jobLikes).sort((a, b) => b.totalLikes - a.totalLikes);

      return res.status(200).json(jobLikesArray);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Get a JobPost by ID
  async getJobPostById(req, res) {
    const { id } = req.params;
    try {
      const JobPostRecord = await JobPost.findByPk(id, {
        include: [
          {
            model: Company, as: 'Company', include: [
              {
                model: CompanyLogo,
                as: "CompanyLogo",
              },
            ],
          },
          {
            model: JobPosition, as: 'Job Position'
          }
        ]
      });
      if (!JobPostRecord) {
        return res.status(404).json({ message: "Job Post not found" });
      }
      return res.status(200).json(JobPostRecord);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Get a JobPost by CompanyID
  async getJobPostByCompanyID(req, res) {
    const { CompanyID } = req.params;
    try {
      const JobPostRecords = await JobPost.findAll({ where: { CompanyID } });
      if (!JobPostRecords) {
        return res.status(404).json({ message: "Job Post not found" });
      }
      return res.status(200).json(JobPostRecords);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Get a JobPost by CompanyID (Interviews)
  async getJobPoststWithInterviews(req, res) {
    const { CompanyID } = req.params;
    try {
      const JobPostRecords = await JobPost.findAll({ where: { CompanyID, is_Active: 0 } });
      if (!JobPostRecords) {
        return res.status(404).json({ message: "Job Post not found" });
      }
      return res.status(200).json(JobPostRecords);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Update a JobPost
  async updateJobPost(req, res) {
    const { id } = req.params;
    const { body } = req;
    try {
      const [updatedRowsCount, updatedJobPost] = await JobPost.update(body, {
        where: { id },
        returning: true, 
      });
      if (updatedRowsCount === 0) {
        return res.status(404).json({ message: "Job Post not found" });
      }
      return res.status(200).json(updatedJobPost);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  async deleteJobPost(req, res) {
    const { id } = req.params;
    try {
      const jobPost = await JobPost.findByPk(id);
      if (!jobPost) {
        return res.status(404).json({ message: "Job Post not found" });
      }

      const CompanyID = jobPost.CompanyID;
      const deletedRowCount = await JobPost.destroy({ where: { id } });

      if (deletedRowCount === 0) {
        return res.status(404).json({ message: "Job Post not found" });
      }

      const count = await JobPost.count({ where: { CompanyID } });
      if (count === 0) {
        const CompanyRecord = await Company.findByPk(CompanyID);
        if (CompanyRecord) {
          CompanyRecord.FreeJobPosted = false;
          await CompanyRecord.save();
        }
      }

      return res.status(204).end();
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Like a Job Post
  async likeJobPost(req, res) {
    const { id } = req.params;
    try {
      const jobPost = await JobPost.findByPk(id);
      if (!jobPost) {
        return res.status(404).json({ message: "Job Post not found" });
      }
      jobPost.likes += 1;
      await jobPost.save();
      return res.status(200).json(jobPost);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Dislike a JobPost
  async dislikeJobPost(req, res) {
    const { id } = req.params;
    try {
      const jobPost = await JobPost.findByPk(id);
      if (!jobPost) {
        return res.status(404).json({ message: "Job Post not found" });
      }
      jobPost.likes -= 1;
      await jobPost.save();
      return res.status(200).json(jobPost);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // ==========================================
  // NEW: AI RECOMMENDATIONS
  // ==========================================
  async getRecommendations(req, res) {
    try {
      const userId = getUserId(req); 
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized. Please log in.' });
      }

      // Check if the user has a CV
      const resumes = await JobPost.sequelize.query(
        'SELECT * FROM resumes WHERE UserId = ? LIMIT 1',
        { replacements: [userId], type: Sequelize.QueryTypes.SELECT }
      );

      if (!resumes || resumes.length === 0) {
        return res.status(400).json({ error: 'No CV found', code: 'NO_CV' });
      }

      // Fetch all active jobs
      const jobs = await JobPost.findAll({
        where: { is_Active: true },
        include: [
          { model: JobPosition, as: "Job Position" }
        ]
      });

      if (jobs.length === 0) return res.status(200).json([]);

      const scoredJobs = [];
      
      // Score every job against the CV
      for (const job of jobs) {
        try {
          const match = await matchUserToJob(job.ID, userId, { save: false });
          
          if (!match.notScored && match.total != null) {
            scoredJobs.push({
              id: job.ID,
              positionName: job["Job Position"] ? job["Job Position"].position : "Unknown",
              location: job.jobLocation,
              score: match.total,
              matchedSkills: match.matchedSkills || [],
              missingSkills: match.missingSkills || []
            });
          }
        } catch (err) {
          console.error(`Failed to score job ${job.ID}:`, err.message);
        }
      }

      // Sort by highest score and return the top 15
      scoredJobs.sort((a, b) => b.score - a.score);
      return res.status(200).json(scoredJobs.slice(0, 15));

    } catch (error) {
      console.error("Recommendations Error:", error);
      return res.status(500).json({ error: error.message });
    }
  },
  async getMyScore(req, res) {
    try {
      const userId = getUserId(req);
      const jobId = Number(req.params.id);
      if (!Number.isInteger(userId) || userId <= 0) return res.status(401).json({ error: 'Unauthorized. Please log in.' });
      if (!Number.isInteger(jobId) || jobId <= 0) return res.status(400).json({ error: 'Invalid job id' });

      const match = await matchUserToJob(jobId, userId, { save: false });
      return res.status(200).json(toScoreDetails(match));
    } catch (error) {
      if (/not found/i.test(error.message)) return res.status(404).json({ error: 'Job or user not found' });
      console.error('my-score failed:', error);
      return res.status(500).json({ error: 'Could not calculate the score' });
    }
  },
};

export default JobPostController;
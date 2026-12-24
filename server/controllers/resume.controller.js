import Resume from "../models/resume.entity.js";
import fs from "fs";
import path from "path";
import { CV_DIR, CV_BUCKET } from "../config/cvPaths.mjs";

// Authorization is done in middleware/auth.mjs (resumeAccess) before these functions run.
const removeFile = async (s3Key) => {
  const file = path.resolve(CV_DIR, String(s3Key));
  if (file.startsWith(CV_DIR + path.sep) && fs.existsSync(file)) {
    await fs.promises.unlink(file);
    console.log(`File unlinked: ${file}`);
  }
};

const ResumeController = {
  // Create a new Resume (for the logged-in user)
  async createResume(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const resume = await Resume.create({
        UserId: req.authUser.id,
        s3Key: `${req.authUser.id}/${req.file.filename}`,
        bucket: CV_BUCKET,
        mime: req.file.mimetype,
      });

      return res.status(201).json({ message: 'File uploaded successfully', resume });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Get the Resume of a user (the :id is a user id; access already checked)
  async getResumeById(req, res) {
    const { id } = req.params;
    try {
      const ResumeRecord = await Resume.findOne({ where: { UserId: id } });
      if (!ResumeRecord) {
        return res.status(404).json({ message: "Resume not found" });
      }
      return res.status(200).json(ResumeRecord);
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Replace the Resume of the logged-in user
  async updateResume(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }
      const userId = req.authUser.id;
      let resume = await Resume.findOne({ where: { UserId: userId } });
      const newKey = `${userId}/${req.file.filename}`;

      if (resume) {
        if (resume.s3Key !== newKey) await removeFile(resume.s3Key);
        resume.set({ s3Key: newKey, bucket: CV_BUCKET, mime: req.file.mimetype });
        await resume.save();
      } else {
        resume = await Resume.create({ UserId: userId, s3Key: newKey, bucket: CV_BUCKET, mime: req.file.mimetype });
      }
      return res.status(200).json({ message: 'Resume updated successfully', resume });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },

  // Delete a Resume (the :id is the resume id; owner/admin already checked)
  async deleteResume(req, res) {
    const { id } = req.params;
    try {
      const resume = await Resume.findByPk(id);
      if (!resume) {
        return res.status(404).json({ message: "Resume not found" });
      }
      await removeFile(resume.s3Key);
      await resume.destroy();
      return res.status(204).end();
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  },
};

export default ResumeController;

import express from 'express';
import ResumeController from '../controllers/resume.controller.js';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import cvHook from '../cv-matching/src/applyHook.js';
import { CV_DIR } from '../config/cvPaths.mjs';

const { rescoreAfterResume } = cvHook;

// Access control runs BEFORE this router (auth.resumeAccess in index.mjs), so
// req.authUser is the logged-in user and only a "User" can reach POST/PUT.
// Files go to server/private/resumes/<userId>/ (not served statically).
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(CV_DIR, String(req.authUser.id));
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    cb(null, path.basename(file.originalname));
  },
});

const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// The owner is always the logged-in user, whatever the client sends in the form.
const forceOwner = (req, res, next) => {
  req.body = req.body || {};
  req.body.id = String(req.authUser.id);
  next();
};

const ResumeRouter = express.Router();

ResumeRouter.post('/', express.urlencoded({ extended: true }), upload.single('file'), forceOwner, rescoreAfterResume, ResumeController.createResume);

// GET /api/resumes (the list) is answered by auth.resumeAccess, filtered by the logged-in user.

ResumeRouter.get('/:id', ResumeController.getResumeById);

ResumeRouter.put('/:id', express.urlencoded({ extended: true }), upload.single('file'), forceOwner, rescoreAfterResume, ResumeController.updateResume);

ResumeRouter.delete('/:id', ResumeController.deleteResume);

export default ResumeRouter;

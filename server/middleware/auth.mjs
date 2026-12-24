// server/middleware/auth.mjs
// Authentication, role checks and CV ownership checks for the JobHub API.
// The login session already exists (AdminJS login + Sequelize session store);
// this file only READS it through getSessionData() from index.mjs.
import path from "path";
import fs from "fs";
import { CV_DIR } from "../config/cvPaths.mjs";

export function createAuth({ getSessionData, Models }) {
  // Session user, cached on the request. Roles: "User", "Company", "Admin" (and "Editor" from AdminJS).
  const currentUser = async (req) => {
    if (req.authUser === undefined) {
      const data = await getSessionData(req);
      req.authUser = data?.adminUser || null;
    }
    return req.authUser;
  };
  const roleOf = (u) => (u ? u.role || null : null);

  const requireAuth = async (req, res, next) => {
    try {
      if (!(await currentUser(req))) return res.status(401).json({ error: "Authentication required" });
      next();
    } catch (e) { next(e); }
  };

  const requireRole = (...roles) => async (req, res, next) => {
    try {
      const u = await currentUser(req);
      if (!u) return res.status(401).json({ error: "Authentication required" });
      if (!roles.includes(roleOf(u))) return res.status(403).json({ error: "Forbidden" });
      next();
    } catch (e) { next(e); }
  };

  // Reads (GET/HEAD) stay public; writes need one of the roles.
  const writeRoles = (...roles) => (req, res, next) =>
    req.method === "GET" || req.method === "HEAD" ? next() : requireRole(...roles)(req, res, next);

  // Users / companies: registration and password reset stay public, everything else needs a login.
  const accountRoutes = (req, res, next) => {
    const open = req.method === "POST" &&
      (req.path === "/" || req.path === "/forgot-password" || req.path === "/update-password");
    return open ? next() : requireAuth(req, res, next);
  };

  // Job posts: reading is public, personal views need a User, writing needs Company/Admin.
  const jobPostRoutes = (req, res, next) => {
    if (req.method === "GET" && (req.path === "/recommendations" || /\/my-score$/.test(req.path)))
      return requireRole("User", "Admin")(req, res, next);
    if (req.method === "GET") return next();
    if (/\/(like|dislike)$/.test(req.path)) return requireAuth(req, res, next);
    return requireRole("Company", "Admin")(req, res, next);
  };

  // Applicant lists: a User applies; Company/Admin read applicants and score details.
  const applicantRoutes = (req, res, next) => {
    if (req.method === "POST") return requireRole("User", "Admin")(req, res, next);
    if (/^\/(job|getselected)\//.test(req.path) || /\/score-details$/.test(req.path))
      return requireRole("Company", "Admin")(req, res, next);
    return requireAuth(req, res, next);
  };

  // Matching module (/cv): health is public, the rest only for Company/Admin.
  const cvRoutes = (req, res, next) =>
    req.path === "/health" ? next() : requireRole("Company", "Admin")(req, res, next);

  // ---------- CV ownership ----------
  // Ids of the users who applied to at least one job post of this company.
  const applicantUserIds = async (companyId) => {
    const jobs = await Models.JobPost.findAll({ where: { CompanyID: companyId }, attributes: ["ID"], raw: true });
    if (!jobs.length) return [];
    const apps = await Models.ApplicantList.findAll({
      where: { JobPostID: jobs.map((j) => j.ID) }, attributes: ["UserId"], raw: true,
    });
    return [...new Set(apps.map((a) => a.UserId).filter((x) => x != null))];
  };

  // May this session user see the CV(s) of the user with id `ownerId`?
  //   Admin   -> yes
  //   User    -> only their own
  //   Company -> only candidates who applied to one of its job posts
  const canAccessUser = async (u, ownerId) => {
    const role = roleOf(u);
    if (role === "Admin") return true;
    if (role === "User") return String(u.id) === String(ownerId);
    if (role === "Company") return (await applicantUserIds(u.ID)).map(String).includes(String(ownerId));
    return false;
  };

  // Mounted in front of ResumeRouter. After it, the controller can trust req.authUser.
  //   GET    /api/resumes            list, filtered by the logged-in user
  //   GET    /api/resumes/:userId    the CV record of that user (owner / applied-to company / admin)
  //   GET    /api/resumes/:id/file   the file itself, streamed from the private folder
  //   POST   /api/resumes            upload (User only, always for themselves)
  //   PUT    /api/resumes/:id        replace the CV (User only, always their own)
  //   DELETE /api/resumes/:id        delete a CV (its owner or Admin)
  const resumeAccess = async (req, res, next) => {
    try {
      const u = await currentUser(req);
      if (!u) return res.status(401).json({ error: "Authentication required" });
      const role = roleOf(u);
      const p = req.path;
      const forbidden = () => res.status(403).json({ error: "Forbidden" });
      let m;

      if (p === "/") {
        if (req.method === "GET") {
          if (role === "Admin") return res.json(await Models.Resume.findAll());
          if (role === "User") return res.json(await Models.Resume.findAll({ where: { UserId: u.id } }));
          if (role === "Company") {
            const ids = await applicantUserIds(u.ID);
            return res.json(ids.length ? await Models.Resume.findAll({ where: { UserId: ids } }) : []);
          }
          return forbidden();
        }
        if (req.method === "POST") return role === "User" ? next() : forbidden();
        return forbidden();
      }

      if ((m = p.match(/^\/(\d+)\/file$/))) {
        if (req.method !== "GET") return res.status(405).end();
        const resume = await Models.Resume.findByPk(m[1]);
        if (!resume) return res.status(404).json({ error: "Not found" });
        if (!(await canAccessUser(u, resume.UserId))) return forbidden();
        const file = path.resolve(CV_DIR, String(resume.s3Key));
        if (!file.startsWith(CV_DIR + path.sep) || !fs.existsSync(file))
          return res.status(404).json({ error: "File not found" });
        res.setHeader("Content-Disposition", "inline");
        return res.sendFile(file);
      }

      if ((m = p.match(/^\/(\d+)$/))) {
        if (req.method === "GET") return (await canAccessUser(u, m[1])) ? next() : forbidden();
        if (req.method === "PUT") return role === "User" ? next() : forbidden();
        if (req.method === "DELETE") {
          const resume = await Models.Resume.findByPk(m[1]);
          if (!resume) return res.status(404).json({ error: "Not found" });
          const owner = role === "User" && String(resume.UserId) === String(u.id);
          return owner || role === "Admin" ? next() : forbidden();
        }
      }
      return res.status(404).json({ error: "Not found" });
    } catch (e) { next(e); }
  };

  return { requireAuth, requireRole, writeRoles, accountRoutes, jobPostRoutes, applicantRoutes, cvRoutes, resumeAccess };
}

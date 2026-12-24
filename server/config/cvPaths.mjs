// server/config/cvPaths.mjs
// Single place that says where CV files live: OUTSIDE the public folder.
// Nothing here is served by express.static; files leave only through GET /api/resumes/:id/file.
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url)); // server/config
export const CV_DIR = path.resolve(here, "..", "private", "resumes"); // server/private/resumes
export const CV_BUCKET = "private/resumes"; // value stored in the resumes.bucket column

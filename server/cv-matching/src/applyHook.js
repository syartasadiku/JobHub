const { matchUserToJob, rescoreUser } = require('./matcher');

// One scoring job at a time: the embedding model is CPU-heavy
let queue = Promise.resolve();

function enqueue(label, fn) {
  queue = queue
    .then(fn)
    .then((r) => console.log(`[cv-match] ${label} done`, r))
    .catch((e) => console.error(`[cv-match] ${label} failed:`, e.message));
}

// After a successful application: score it (response is already sent)
function scoreAfterApply(req, res, next) {
  const jobId = Number(req.body && req.body.JobPostID);
  const userId = Number(req.body && req.body.UserId);
  res.on('finish', () => {
    if (res.statusCode >= 300 || !jobId || !userId) return;
    enqueue(`apply job ${jobId} user ${userId}`, async () => {
      const r = await matchUserToJob(jobId, userId, { save: true });
      return r.total ?? 'not scored';
    });
  });
  next();
}

// After a successful CV upload/replace: re-score all of that user's applications
// Must be placed AFTER upload.single('file'), because multer fills req.body.id
function rescoreAfterResume(req, res, next) {
  const userId = Number(req.body && req.body.id);
  res.on('finish', () => {
    if (res.statusCode >= 300 || !userId) return;
    enqueue(`resume user ${userId}`, async () => (await rescoreUser(userId)).map((r) => r.total));
  });
  next();
}

module.exports = { scoreAfterApply, rescoreAfterResume };
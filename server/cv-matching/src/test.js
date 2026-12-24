const { matchUserToJob, rankJob, matchFiles } = require('./matcher');

const args = process.argv.slice(2);
const get = (name) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};
const has = (name) => args.includes(`--${name}`);

function printResult(r, title) {
  if (r.notScored) {
    console.log(`\n${r.name} (user ${r.userId}): NOT SCORED - ${r.warnings.join('; ')}`);
    return;
  }
  console.log('\n' + '='.repeat(60));
  console.log(title || `Candidate: ${r.name} (user ${r.userId})`);
  console.log('='.repeat(60));
  console.log(`TOTAL SCORE: ${r.total} / 100   (semantic method: ${r.semanticMethod}, raw cos: ${r.semanticRaw})`);
  console.table(r.breakdown);
  console.log('CV      :', r.cvInfo);
  console.log('Job     :', r.jobInfo);
  console.log('Matched required skills :', r.matchedSkills.join(', ') || '-');
  console.log('Missing required skills :', r.missingSkills.join(', ') || '-');
  console.log('Matched preferred skills:', (r.matchedPreferred || []).join(', ') || '-');
  [...(r.notes || []), ...(r.warnings || [])].forEach((w) => console.log('⚠', w));
}

function usage() {
  console.log(`Usage:
  node src/test.js --cv samples/cv_sample.txt --job-file samples/job_sample.txt [--education bachelors] [--location Tirana] [--position "Software Developer"]
  node src/test.js --job 1 --user 3 [--save]
  node src/test.js --job 1 --rank [--save]`);
}

(async () => {
  try {
    if (get('cv') && get('job-file')) {
      const r = await matchFiles(get('cv'), get('job-file'), {
        education: get('education'),
        jobLocation: get('location'),
        positionName: get('position'),
      });
      printResult(r, `File test: ${get('cv')}`);
    } else if (get('job') && get('user')) {
      const r = await matchUserToJob(Number(get('job')), Number(get('user')), { save: has('save') });
      printResult(r);
      if (has('save') && !r.notScored) console.log('\nSaved to match_results + applicantlists.resumeAIScore');
    } else if (get('job') && has('rank')) {
      const ranked = await rankJob(Number(get('job')), { save: has('save') });
      console.log(`\nRanking for job ${get('job')}:`);
      console.table(
        ranked.map((r, i) => ({
          rank: i + 1,
          userId: r.userId,
          name: r.name,
          score: r.total ?? 'not scored',
          matched: (r.matchedSkills || []).length,
          missing: (r.missingSkills || []).length,
          note: r.error || (r.warnings || [])[0] || '',
        }))
      );
    } else {
      usage();
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exitCode = 1;
  } finally {
    try { await require('./db').end(); } catch (_) {}
  }
})();
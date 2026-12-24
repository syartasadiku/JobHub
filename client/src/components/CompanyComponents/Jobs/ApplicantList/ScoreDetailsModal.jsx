import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';

const LABELS = {
  semantic: ['Match with the job description', 'How similar the experience described is to the job.'],
  skills: ['Required skills', 'Required skills found in the CV.'],
  experience: ['Experience', 'Years estimated from dates in the CV.'],
  education: ['Education', 'Highest degree found, compared with the job.'],
  location: ['Location', 'Whether the job location appears in the CV.'],
};

const chip = 'inline-block px-2 py-0.5 rounded-full text-xs capitalize';

function ScoreCircle({ score }) {
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const safeScore = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeDashoffset = circumference - (safeScore / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center w-40 h-40 mx-auto">
      <svg className="transform -rotate-90 w-40 h-40">
        <circle cx="80" cy="80" r={radius} stroke="currentColor" strokeWidth="10" fill="transparent" className="text-gray-200" />
        <circle
          cx="80" cy="80" r={radius} stroke="currentColor" strokeWidth="10" fill="transparent"
          strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="round"
          className="text-blue-500 transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-gray-800">{safeScore.toFixed(1)}</span>
        <span className="text-xs text-gray-400 font-medium">/ 100</span>
      </div>
    </div>
  );
}

function SkillGroup({ title, skills, className }) {
  if (!skills || !skills.length) return null;
  return (
    <div className="mb-3">
      <p className="text-xs text-gray-500 mb-1">{title}</p>
      <div className="flex flex-wrap gap-1">
        {skills.map((s) => (
          <span key={s} className={`${chip} ${className}`}>{s}</span>
        ))}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="mt-6">
      <h3 className="text-sm font-semibold text-gray-900 mb-2">{title}</h3>
      {children}
    </div>
  );
}

/**
 * Props
 *  - applicantId: recruiter view, loads /api/applicantlists/:id/score-details
 *  - url:         candidate view, full URL of the endpoint to load (e.g. /api/jobposts/:id/my-score)
 *  - variant:     'recruiter' (default) or 'candidate' (changes wording and shows improvement tips)
 *  - onClose:     called when the modal is closed
 */
export default function ScoreDetailsModal({ applicantId, url, variant = 'recruiter', onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const isCandidate = variant === 'candidate';

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    const target = url || `http://localhost:5000/api/applicantlists/${applicantId}/score-details`;
    axios
      .get(target, url ? { withCredentials: true } : undefined)
      .then((res) => active && setData(res.data))
      .catch(() => active && setError('Could not load the score details.'));
    return () => { active = false; };
  }, [applicantId, url]);

  // Handle Escape key
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const known = (v) => (v && v !== 'unknown' ? v : null);

  return createPortal(
    // High z-index so it covers the header; clicking the backdrop closes it
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black bg-opacity-60 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white text-gray-800 rounded-xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col"
        style={{ maxHeight: '90vh' }}
        onClick={(e) => e.stopPropagation()} // clicks inside the modal must not close it
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-100 bg-white shrink-0">
          <div>
            <h2 className="text-xl font-bold">{data ? data.name : 'Score details'}</h2>
            {isCandidate && <p className="text-sm text-gray-600 mt-1">How your CV matches this job</p>}
            {data?.rank && (
              <p className="text-sm text-gray-600 mt-1">
                Rank {data.rank.position} of {data.rank.outOf} scored applicants
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 bg-gray-50 hover:bg-gray-200 rounded-full w-8 h-8 flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto">
          {!data && !error && <p className="text-sm text-gray-500">Calculating...</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}

          {data && data.notScored && (
            <div className="text-sm">
              <p className="font-medium">
                {isCandidate ? 'This job could not be scored against your CV.' : 'This candidate was not scored.'}
              </p>
              {(data.warnings || []).map((w) => <p key={w} className="text-gray-600 mt-1">{w}</p>)}
              <p className="text-gray-600 mt-2">
                {isCandidate
                  ? 'Check that your uploaded CV contains readable text (not a scanned image) and that your work experience and education are filled in.'
                  : 'Please review the CV manually.'}
              </p>
            </div>
          )}

          {data && !data.notScored && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

              <div className="md:col-span-2">
                {data.scoreUpdated && (
                  <p className="text-xs text-green-700 bg-green-50 p-2 rounded mb-4 inline-block border border-green-200">
                    The score was updated and saved to the database.
                  </p>
                )}

                <Section title="How the score is made up">
                  <div className="space-y-3">
                    {Object.entries(data.components).map(([key, c]) => (
                      <div key={key} title={LABELS[key][1]}>
                        <div className="flex justify-between text-sm mb-1">
                          <span>
                            {LABELS[key][0]}{' '}
                            <span className="text-gray-400">({c.weight}%)</span>
                          </span>
                          <span className="font-medium">
                            {c.value == null ? 'not determined' : `${c.value.toFixed(1)} / 100`}
                          </span>
                        </div>
                        <div className="h-2 bg-gray-100 rounded">
                          <div
                            className="h-2 rounded bg-blue-500"
                            style={{ width: `${c.value == null ? 0 : c.value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>

                {data.tips?.length > 0 && (
                  <Section title="How to improve this match">
                    <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                      {data.tips.map((t, i) => <li key={i}>{t}</li>)}
                    </ul>
                  </Section>
                )}

                {data.skills.required.length > 0 && (
                  <Section title="Required Skills Match">
                    <SkillGroup title="Found and shown in described work" skills={data.skills.evidenced} className="bg-green-100 text-green-800 border border-green-200" />
                    <SkillGroup title="Only listed in a skills section (half credit)" skills={data.skills.claimedOnly} className="bg-yellow-100 text-yellow-800 border border-yellow-200" />
                    <SkillGroup title="Not found" skills={data.skills.missing} className="bg-red-100 text-red-800 border border-red-200" />
                    <SkillGroup title="Preferred skills found" skills={data.skills.preferredMatched} className="bg-blue-100 text-blue-800 border border-blue-200" />
                  </Section>
                )}
              </div>

              <div className="md:col-span-1 border-t md:border-t-0 md:border-l border-gray-100 pt-6 md:pt-0 md:pl-6">
                <ScoreCircle score={data.total} />

                <Section title="What was read from the CV">
                  <div className="grid grid-cols-1 gap-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Experience</span>
                      <span>{data.cv.yearsExperience > 0 ? `${data.cv.yearsExperience} years` : 'not found'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Education</span>
                      <span className="capitalize">{known(data.cv.educationLevel) || 'not found'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500">Location match in CV text</span>
                      <div className="text-right">
                        {data.components.location.value > 0 ? (
                          <span className="text-sm text-green-600 font-semibold">Found</span>
                        ) : (
                          <span className="text-sm text-red-500 font-semibold">Not Found</span>
                        )}
                      </div>
                    </div>
                  </div>
                </Section>
                {data.resumeUrl && (
                  <a
                    href={data.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-100 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    Show CV
                  </a>
                )}
              </div>
            </div>
          )}

          {data && (data.notes?.length > 0 || data.warnings?.length > 0) && !data.notScored && (
            <Section title="Notes">
              <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                {[...(data.notes || []), ...(data.warnings || [])].map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-100 bg-gray-50 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-gray-500 max-w-2xl text-left">
            {isCandidate
              ? 'Automated decision support, not a hiring decision. It uses only the text of your CV and the job description. Scores for different jobs are not directly comparable, and skills are matched against a limited dictionary.'
              : 'Automated decision support, not a hiring decision. Scores are meant to be compared within the same job, not across jobs. Skills are matched against a limited dictionary.'}
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-800 text-white text-sm font-medium rounded-lg hover:bg-gray-900 transition-colors w-full sm:w-auto shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
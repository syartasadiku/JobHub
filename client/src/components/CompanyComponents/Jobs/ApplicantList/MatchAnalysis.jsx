import React, { useEffect, useState } from 'react';
import axios from 'axios';
import ScoreBadge from './ScoreBadge.jsx';

const LABELS = {
  semantic: 'Content similarity',
  skills: 'Skills match',
  experience: 'Relevant experience',
  education: 'Education',
  location: 'Location',
};

export default function MatchAnalysis({ jobPostId, userId }) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | none | error

  useEffect(() => {
    if (!jobPostId || !userId) return;
    setStatus('loading');
    axios
      .get(`http://localhost:5000/cv/jobs/${jobPostId}/users/${userId}`)
      .then((res) => {
        setData(res.data);
        setStatus('ready');
      })
      .catch((err) => setStatus(err.response?.status === 404 ? 'none' : 'error'));
  }, [jobPostId, userId]);

  return (
    <div className='rounded-lg bg-white border border-gray-300 p-5 mt-5'>
      <div className='flex items-center justify-between'>
        <p className='text-lg font-bold text-gray-600'>AI Match Analysis</p>
        {status === 'ready' && <ScoreBadge score={data.totalScore} />}
      </div>

      {status === 'loading' && <p className='text-gray-400 text-sm pt-3'>Loading analysis...</p>}
      {status === 'none' && (
        <p className='text-gray-500 text-sm pt-3'>Not scored yet. The score appears a few seconds after the candidate applies or uploads a CV.</p>
      )}
      {status === 'error' && <p className='text-red-500 text-sm pt-3'>Could not load the analysis.</p>}

      {status === 'ready' && (
        <div className='pt-4'>
          <div className='grid grid-cols-2 gap-x-10 gap-y-3'>
            {Object.keys(LABELS).map((key) => {
              const v = Number(data.breakdown[key] ?? 0);
              return (
                <div key={key}>
                  <div className='flex justify-between text-sm text-gray-600'>
                    <span>{LABELS[key]}</span>
                    <span className='font-bold'>{Math.round(v)}%</span>
                  </div>
                  <div className='w-full bg-gray-200 rounded-full h-2'>
                    <div className='bg-jobportal-pink h-2 rounded-full' style={{ width: `${Math.min(100, v)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className='pt-5'>
            <p className='text-sm font-bold text-gray-600 pb-1'>Required skills found in CV</p>
            <div className='flex flex-wrap gap-2'>
              {data.matchedSkills.length ? (
                data.matchedSkills.map((s) => (
                  <span key={s} className='px-2 py-0.5 rounded-full text-sm bg-green-100 text-green-700 border border-green-300'>
                    {s}
                  </span>
                ))
              ) : (
                <span className='text-sm text-gray-400'>None detected</span>
              )}
            </div>
          </div>

          <div className='pt-4'>
            <p className='text-sm font-bold text-gray-600 pb-1'>Required skills not found</p>
            <div className='flex flex-wrap gap-2'>
              {data.missingSkills.length ? (
                data.missingSkills.map((s) => (
                  <span key={s} className='px-2 py-0.5 rounded-full text-sm bg-red-100 text-red-700 border border-red-300'>
                    {s}
                  </span>
                ))
              ) : (
                <span className='text-sm text-gray-400'>All required skills found</span>
              )}
            </div>
          </div>

          <p className='text-xs text-gray-400 pt-5'>
            Automatic suggestion to support the recruiter, not a decision. Age, gender and nationality are not used in the score.
          </p>
        </div>
      )}
    </div>
  );
}
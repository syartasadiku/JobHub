import React from 'react';

// Colour thresholds are heuristic (green >= 70, yellow >= 40). Adjust after the evaluation.
export default function ScoreBadge({ score }) {
  if (score === null || score === undefined || score === '') {
    return <span className='text-gray-400 text-sm'>N/A</span>;
  }
  const value = Math.round(Number(score));
  const color =
    value >= 70
      ? 'bg-green-100 text-green-700 border-green-400'
      : value >= 40
      ? 'bg-yellow-100 text-yellow-700 border-yellow-400'
      : 'bg-red-100 text-red-700 border-red-400';

  return (
    <span className={`inline-block px-2 py-0.5 rounded-full border text-sm font-bold ${color}`} title='AI match score (0-100)'>
      {value}%
    </span>
  );
}
import React, { useState } from 'react';
import axios from 'axios';
import ScoreBadge from './ScoreBadge.jsx';
import ScoreDetailsModal from './ScoreDetailsModal.jsx';

// Utility function to format the date and time
function formatDateTime(dateTime) {
  const date = new Date(dateTime);

  const options = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: true,
  };

  return date.toLocaleString('en-US', options);
}

export default function ApplicantListItem(req) {
  const [applicantStatus, setApplicantStatus] = useState(req.isSelected);
  const [showDetails, setShowDetails] = useState(false);
  const applicantData = {
    id: req.id,
    isSelected: req.isSelected,
    resumeAIScore: req.resumeAIScore,
    createdAt: req.createdAt,
    updatedAt: req.updatedAt,
    JobPostID: req.JobPostID,
    UserId: req.UserId,
    applicantNo: req.applicantNo,
  };
  const applicantPersonalData = {
    email: req.User.email,
    firstName: req.User.firstName,
    lastName: req.User.lastName,
  };

  const handleStatusChange = (event) => {
    const newStatus = event.target.value === 'true'; // Parse the value as a boolean

    // Update the database
    axios
      .put(`http://localhost:5000/api/applicantlists/${applicantData.id}`, { isSelected: newStatus })
      .then((response) => {
        setApplicantStatus(newStatus);
      })
      .catch((error) => {
        console.error('Error updating status:', error);
      });
  };

  // Determine border color and background gradient based on applicantStatus
  const borderColor = applicantStatus === true ? 'border-green-500' : applicantStatus === false ? 'border-red-500' : '';
  const backgroundGradient =
    applicantStatus === true
      ? 'bg-gradient-to-r from-green-50 to-white hover:to-green-50 text-green-600'
      : applicantStatus === false
      ? 'bg-gradient-to-r from-red-50 to-white hover:to-red-50 text-red-600'
      : 'bg-white hover:bg-gray-50 hover:border-gray-600 text-gray-600';

  return (
    <div className={`applicantListItem flex items-center justify-between gap-5 rounded-lg w-full p-5 border ${borderColor} ${backgroundGradient}`}>
      <div className='flex items-center gap-10 w-full '>
        <p className=' text-gray-600 font-bold w-1/24'>{applicantData.applicantNo + 1}</p>
        <p className=' font-bold w-3/12'>{applicantPersonalData.firstName + ' ' + applicantPersonalData.lastName}</p>
        <p className='w-2/12'>{applicantPersonalData.email}</p>
        <div className='w-1/12 flex items-center justify-start'>
          <button 
            type='button' 
            onClick={() => setShowDetails(true)} 
            title='Click to view detailed AI score breakdown'
            className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50 hover:border-gray-400 hover:shadow transition-all cursor-pointer group"
          >
            <ScoreBadge score={applicantData.resumeAIScore} />
            
            {/* A small icon that changes color when hovering over the box */}
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-400 group-hover:text-blue-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
        </div>
        <p className=' text-sm w-3/12'>{formatDateTime(applicantData.createdAt)}</p>
      </div>
      <div className='Actions flex items-center gap-3 w-2/12'>
        <select
          className='focus:outline-none rounded-md bg-gray-50 border text-gray-900 block flex-1 min-w-0 w-full text-sm border-gray-400 p-2.5'
          value={applicantStatus}
          onChange={handleStatusChange}
        >
          <option>Pending</option>
          <option value={true}>Accepted</option>
          <option value={false}>Declined</option>
        </select>
        <button>
          <svg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' strokeWidth={1.5} stroke='currentColor' className='w-6 h-6'>
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              d='M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z'
            />
          </svg>
        </button>
      </div>
    {showDetails && <ScoreDetailsModal applicantId={applicantData.id} onClose={() => setShowDetails(false)} />}
    </div>
  );
}
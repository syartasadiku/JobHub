import React, { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import grayLogo from '../img/grayLogo.png';
import { Link, useNavigate } from 'react-router-dom';
import ScoreDetailsModal from '../components/CompanyComponents/Jobs/ApplicantList/ScoreDetailsModal.jsx';

const RecommendedJobs = ({ userData }) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [noCv, setNoCv] = useState(false);
  const navigate = useNavigate();

  // --- SLIDE PANEL STATES ---
  const [jobOpened, setJobOpened] = useState(false);
  const [currentJob, setCurrentJob] = useState(null);
  const [currentCompany, setCurrentCompany] = useState(null);
  const [applied, setApplied] = useState(null);
  const [saved, setSaved] = useState(null);
  const [liked, setLiked] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [animationClass, setAnimationClass] = useState('');
  const [fetchData, setFetchData] = useState(false);

  // --- SCORE EXPLANATION (which job's breakdown is open) ---
  const [scoreJobId, setScoreJobId] = useState(null);

  useEffect(() => {
    if (liked || saved) {
      setAnimationClass('animate-pulse-once');
    }
  }, [liked, saved]);

  // --- FETCH RECOMMENDATIONS ---
  useEffect(() => {
    window.scrollTo(0, 0);

    const fetchRecommendations = async () => {
      if (!userData || (!userData.id && !userData.ID)) return;

      try {
        const userId = userData.id || userData.ID;
        const res = await fetch(`http://localhost:5000/api/jobposts/recommendations?userId=${userId}`, {
          method: 'GET',
          credentials: 'include'
        });

        const data = await res.json();

        if (!res.ok) {
          if (data.code === 'NO_CV') {
            setNoCv(true);
          } else {
            setError(data.error || 'Failed to load recommendations');
          }
        } else {
          // Sanitize HTML just in case
          const sanitizedJobs = data.map((job) => ({
            ...job,
            jobSummary: DOMPurify.sanitize(job.jobSummary || ''),
          }));
          setJobs(sanitizedJobs);
        }
      } catch (err) {
        setError('Network error. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, [userData]);

  const openJob = (job) => {
    setApplied(false);
    setLiked(false);
    setSaved(false);
    setErrorMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (currentJob && job.id === currentJob.ID) {
      closeJob();
      return;
    }

    // 1. Fetch the full job details
    fetch(`http://localhost:5000/api/jobposts/${job.id}`)
      .then((res) => res.json())
      .then((fullJob) => {
        if (fullJob && fullJob.ID) {
          setCurrentJob({ ...fullJob, score: job.score, matchedSkills: job.matchedSkills });

          if (fullJob.CompanyID) {
            fetch(`http://localhost:5000/api/companyprofiles/company/${fullJob.CompanyID}`)
              .then((response) => response.json())
              .then((data) => setCurrentCompany(data))
              .catch((err) => console.error(err));
          }
        }
      })
      .catch((err) => console.error("Error fetching full job details:", err));

    // 2. Fetch Applied Status
    fetch(`http://localhost:5000/api/appliedjobs/user/${userData?.id}`)
      .then((response) => response.json())
      .then((data) => {
        if (data && data.length > 0) {
          data.forEach((item) => {
            // Check if job IDs match (string or number)
            if (job.id === item.JobPostID || job.id === Number(item.JobPostID)) {
              setApplied(true);
            }
          });
        }
      })
      .catch((err) => console.error("Error fetching applied jobs:", err));

    // 3. Fetch Liked Status
    fetch(`http://localhost:5000/api/likedJobs/user/${userData?.id}`)
      .then((response) => response.json())
      .then((data) => {
        if (data && data.length > 0) {
          data.forEach((item) => {
            if (job.id === item.JobPostID || job.id === Number(item.JobPostID)) setLiked(true);
          });
        }
      })
      .catch((err) => console.error(err));

    // 4. Fetch Saved Status
    fetch(`http://localhost:5000/api/savedJobs/user/${userData?.id}`)
      .then((response) => response.json())
      .then((data) => {
        if (data && data.length > 0) {
          data.forEach((item) => {
            if (job.id === item.JobPostID || job.id === Number(item.JobPostID)) setSaved(true);
          });
        }
      })
      .catch((err) => console.error(err));

    setJobOpened(true);
  };

  const closeJob = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setApplied(false);
    setSaved(false);
    setLiked(false);
    setCurrentJob(null);
    setJobOpened(false);
  };

  const handleApplyClick = async () => {
    if (!userData || !currentJob) return;

    const jobId = currentJob.ID || currentJob.id;
    const userId = userData.id || userData.ID;

    const requestBody = {
      isSelected: null,
      resumeAIScore: null,
      JobPostID: jobId,
      UserId: userId,
    };

    const requestBodyAppliedJob = {
      status: 0,
      appliedAt: new Date().toISOString(),
      JobPostID: jobId,
      UserId: userId,
    };

    try {
      const [response1, response2] = await Promise.all([
        fetch(`http://localhost:5000/api/applicantlists/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        }),
        fetch(`http://localhost:5000/api/appliedjobs/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBodyAppliedJob),
        }),
      ]);

      const data1 = await response1.json().catch(() => ({}));
      const data2 = await response2.json().catch(() => ({}));

      if (response1.ok && response2.ok) {
        setApplied(true);
        setErrorMessage('');
      } else {
        console.error("Backend Error 1:", data1);
        console.error("Backend Error 2:", data2);

        const errorMsg = data1.error || data1.message || data2.error || data2.message || 'There was an error applying for the job.';
        setErrorMessage(errorMsg);

        if (errorMsg.toLowerCase().includes('already applied')) {
          setApplied(true);
        }
      }
    } catch (error) {
      console.error('Network error:', error);
      setErrorMessage('Network error. Please try again.');
    }
  };

  const handleSaveClick = async () => {
    if (!userData || !currentJob) return;
    const requestBody = { status: 0, JobPostID: currentJob.ID, UserId: userData.id };
    try {
      const response = await fetch('http://localhost:5000/api/savedjobs/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });
      if (response.ok) {
        setSaved(true);
        setTimeout(() => setAnimationClass(''), 1000);
      }
    } catch (error) { console.error(error); }
  };

  const handleLikeClick = async () => {
    if (!userData || !currentJob) return;
    const requestBody = { status: 0, JobPostID: currentJob.ID, UserId: userData.id };
    try {
      const response = await fetch('http://localhost:5000/api/likedjobs/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });
      if (response.ok) {
        setLiked(true);
        setTimeout(() => setAnimationClass(''), 1000);
      }
    } catch (error) { console.error(error); }
  };

  const removeLikedJob = (id) => {
    const requestBody = { UserId: userData.id, JobPostID: id };
    fetch(`http://localhost:5000/api/likedjobs`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    }).then((response) => {
      if (response.ok) {
        setLiked(false);
        setFetchData(!fetchData);
      }
    });
  };

  const removeSavedJob = (id) => {
    const requestBody = { UserId: userData.id, JobPostID: id };
    fetch(`http://localhost:5000/api/savedjobs`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    }).then((response) => {
      if (response.ok) {
        setSaved(false);
        setFetchData(!fetchData);
      }
    });
  };

  // --- RENDER ---
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] flex-col">
        <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-6 text-lg text-gray-700 font-semibold">AI is analyzing your CV...</p>
      </div>
    );
  }

  if (noCv) {
    return (
      <div className="max-w-[600px] mx-auto mt-[100px] text-center bg-white p-10 rounded-xl shadow-lg border border-gray-100">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">No CV Found</h2>
        <p className="text-gray-600 mb-6 text-lg">Please upload your CV in your profile so our AI can find the perfect jobs for you.</p>
        <button onClick={() => navigate('/profile/detail')} className="bg-jobportal-pink text-white px-8 py-3 rounded-lg font-semibold hover:bg-[#b3009a] transition-colors">
          Go to Profile & Upload CV
        </button>
      </div>
    );
  }

  if (error) {
    return <div className="text-center mt-[100px] text-red-500 font-medium text-lg">{error}</div>;
  }

  return (
    <>
      {/* HEADER (Hides when a job is opened to match FindJobs behavior) */}
      {!jobOpened && (
        <div className="mb-10 text-center pt-10">
          <h1 className="text-4xl font-bold mb-3 text-gray-800">Jobs Recommended for You</h1>
          <p className="text-gray-500 text-lg">Based on the skills, experience, and education extracted from your CV.</p>
          <p className="text-gray-400 text-sm mt-1">Click the AI score on a job to see why it got that value.</p>
        </div>
      )}

      <div className={jobOpened ? 'bg-gray-100' : ''}>
        <div className='flex max-w-[1500px] mx-auto'>

          {/* LEFT SIDE: JOB CARDS */}
          <div className={`transition-all duration-300 ${jobOpened ? 'w-0 hidden md:block md:w-1/3' : 'w-full'}`}>
            <div className={jobOpened
              ? 'grid grid-cols-1 shadow-inner gap-4 px-5 mx-auto pt-5 max-h-[1200px] overflow-y-scroll'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 px-5 mx-auto mt-10'
            }>
              {jobs.length === 0 ? (
                <p className="col-span-3 text-center text-gray-600 text-lg mt-10">No recommendations found at this time.</p>
              ) : (
                jobs.map((job) => (
                  <div
                    key={job.id}
                    onClick={() => openJob(job)}
                    className="cursor-pointer bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col hover:shadow-xl hover:border-purple-200 transition-all duration-300 relative overflow-hidden group"
                  >
                    {/* Clickable AI score: opens the explanation without opening the job panel */}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setScoreJobId(job.id); }}
                      title="Click to see why you got this score"
                      className="absolute top-0 right-0 flex items-center gap-1.5 bg-purple-100 text-fuchsia-700 font-bold px-4 py-2 rounded-bl-lg text-sm border-b border-l border-purple-200 group-hover:bg-purple-600 group-hover:text-white transition-colors"
                    >
                      AI score {Math.round(job.score)}
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </button>

                    <h2 className="text-xl font-bold text-gray-800 mb-1 pr-32">{job.positionName}</h2>
                    <p className="text-sm text-gray-500 mb-5">{job.location || 'Location not specified'}</p>

                    <div className="mb-6 flex-1">
                      <p className="text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider">Top Matched Skills</p>
                      <div className="flex flex-wrap gap-2">
                        {job.matchedSkills.slice(0, 4).map(skill => (
                          <span key={skill} className="bg-green-50 text-green-700 text-xs px-2.5 py-1 rounded-md border border-green-200 capitalize font-medium">
                            {skill}
                          </span>
                        ))}
                        {job.matchedSkills.length > 4 && (
                          <span className="text-xs text-gray-400 self-center font-medium">+{job.matchedSkills.length - 4} more</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* RIGHT SIDE: SLIDE-OUT PANEL (Copied from FindJobs) */}
          <div className={`${jobOpened ? 'w-full md:w-2/3 pb-3' : 'w-0 hidden'} bg-gray-50 shadow-lg relative border transition-all flex relative`}>
            {currentJob ? (
              <>
                <div className='flex flex-col w-full gap-3'>
                  <div className='sticky top-0 bg-white flex flex-col w-full gap-3 shadow-lg px-10 py-6'>
                    <button
                      type='button'
                      className='flex items-center justify-center border rounded-full w-10 h-10 top-5 right-5 text-gray-500 border-gray-500 hover:bg-red-200 absolute'
                      onClick={closeJob}
                    >
                      X
                    </button>
                    <h1 className='text-2xl font-semibold'>{currentJob.positionName}</h1>
                    <hr className='w-full border border-1' />
                    <Link to={`/company/show/${currentJob?.CompanyID}`} className='w-fit p-2'>
                      <div className='flex items-center space-x-3'>
                        <img
                          src={currentJob.Company?.CompanyLogo ? `http://localhost:5000/companyLogos/${currentJob.Company?.CompanyLogo.s3Key}` : grayLogo}
                          className='w-10 h-10  select-none object-cover object-center rounded-full border border-gray-300'
                          alt="logo"
                        />
                        <div className='text-sm'>
                          <div className='font-medium select-none underline'>{currentJob.Company?.CompanyName || 'Company'}</div>
                        </div>
                      </div>
                    </Link>
                    <div>{currentJob.jobLocation || currentJob.location}</div>
                    <div>${currentJob.salary_from} - ${currentJob.salary_to} per hour</div>

                    {currentJob.score != null && (
                      <button
                        type="button"
                        onClick={() => setScoreJobId(currentJob.ID)}
                        className="w-fit text-sm text-fuchsia-700 underline"
                      >
                        AI score {Math.round(currentJob.score)}: why this score?
                      </button>
                    )}

                    {errorMessage && (
                      <div className="bg-red-100 text-red-700 p-3 rounded-lg text-sm">{errorMessage}</div>
                    )}

                    <div className='flex gap-3'>
                      {userData ? (
                        applied ? (
                          <button className='bg-green-500 text-white rounded-lg font-semibold flex items-center px-5 py-2'>
                            <span className="mr-2">Applied</span>
                            <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='currentColor' className='size-6'>
                                <path fillRule='evenodd' d='M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z' clipRule='evenodd' />
                            </svg>
                          </button>
                        ) : (
                          <>
                            <button onClick={handleApplyClick} className='bg-jobportal-pink hover:bg-fuchsia-700 text-white rounded-lg font-semibold flex items-center px-5 py-2'>
                              Apply Now
                            </button>
                            <button onClick={saved ? () => removeSavedJob(currentJob.ID) : handleSaveClick} className={`text-white p-2 rounded ${saved ? 'bg-blue-500' : 'bg-gray-400'} ${animationClass}`}>
                              <svg xmlns='http://www.w3.org/2000/svg' fill={saved ? 'white' : 'none'} viewBox='0 0 24 24' strokeWidth={1.5} stroke='currentColor' className='size-6'>
                                <path strokeLinecap='round' strokeLinejoin='round' d='M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z' />
                              </svg>
                            </button>
                            <button onClick={liked ? () => removeLikedJob(currentJob.ID) : handleLikeClick} className={`text-white p-2 rounded ${liked ? 'bg-green-500' : 'bg-gray-400'} ${animationClass}`}>
                              <svg xmlns='http://www.w3.org/2000/svg' fill={liked ? 'white' : 'none'} viewBox='0 0 24 24' strokeWidth={1.5} stroke='currentColor' className='size-6'>
                                <path strokeLinecap='round' strokeLinejoin='round' d='M6.633 10.25c.806 0 1.533-.446 2.031-1.08a9.041 9.041 0 0 1 2.861-2.4c.723-.384 1.35-.956 1.653-1.715a4.498 4.498 0 0 0 .322-1.672V2.75a.75.75 0 0 1 .75-.75 2.25 2.25 0 0 1 2.25 2.25c0 1.152-.26 2.243-.723 3.218-.266.558.107 1.282.725 1.282m0 0h3.126c1.026 0 1.945.694 2.054 1.715.045.422.068.85.068 1.285a11.95 11.95 0 0 1-2.649 7.521c-.388.482-.987.729-1.605.729H13.48c-.483 0-.964-.078-1.423-.23l-3.114-1.04a4.501 4.501 0 0 0-1.423-.23H5.904m10.598-9.75H14.25M5.904 18.5c.083.205.173.405.27.602.197.4-.078.898-.523.898h-.908c-.889 0-1.713-.518-1.972-1.368a12 12 0 0 1-.521-3.507c0-1.553.295-3.036.831-4.398C3.387 9.953 4.167 9.5 5 9.5h1.053c.472 0 .745.556.5.96a8.958 8.958 0 0 0-1.302 4.665c0 1.194.232 2.333.654 3.375Z' />
                              </svg>
                            </button>
                          </>
                        )
                      ) : (
                        <button className='bg-jobportal-pink text-white rounded-lg font-semibold px-5 py-2'>
                          <a href='http://localhost:5000/admin/login'>Sign in to Apply</a>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className='px-10 py-5'>
                    <h3 className='text-xl font-semibold'>Location</h3>
                    <h3 className='mt-3 ml-3 text-lg'>{currentJob.jobLocation || currentJob.location}</h3>
                  </div>
                  <hr />
                  <div className='px-10 py-5 flex gap-3 flex-col'>
                    <h3 className='text-xl font-semibold'>Company Info</h3>
                    <h3 className='text-lg mt-3 ml-3'><span className='font-semibold mr-2'>Address: </span> {currentCompany?.address || 'None specified'}</h3>
                    <h3 className='text-lg mt-3 ml-3'><span className='font-semibold mr-2'>Email: </span> {currentCompany?.companyEmail || 'None specified'}</h3>
                  </div>
                  <hr />
                  <div className='px-10 py-5 flex gap-3 flex-col'>
                    <h3 className='text-xl font-semibold'>Job Summary</h3>
                    <div
                      className='mt-3 text-gray-600 jobHtmlStyling'
                      dangerouslySetInnerHTML={{ __html: currentJob.jobSummary }}
                    ></div>
                  </div>
                </div>
              </>
            ) : (
              <h1 className='text-2xl font-semibold text-center mt-10'>Select a job to view details</h1>
            )}
          </div>
        </div>
      </div>

      {/* Score explanation for the logged-in candidate */}
      {scoreJobId && userData && (
        <ScoreDetailsModal
          variant="candidate"
          url={`http://localhost:5000/api/jobposts/${scoreJobId}/my-score?userId=${userData.id || userData.ID}`}
          onClose={() => setScoreJobId(null)}
        />
      )}
    </>
  );
};

export default RecommendedJobs;
-- Run AFTER moving the files from server/public/resumes to server/private/resumes
SELECT DISTINCT bucket FROM resumes;           -- check what is stored first
UPDATE resumes SET bucket = 'private/resumes' WHERE bucket LIKE '%public/resumes%';

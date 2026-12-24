ALTER TABLE `applicantlists`
  MODIFY `resumeAIScore` DECIMAL(5,2) DEFAULT NULL;

CREATE TABLE `cv_profiles` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `UserId` INT NOT NULL,
  `resumeId` INT NOT NULL,
  `rawText` LONGTEXT,
  `skills` JSON,
  `yearsExperience` FLOAT DEFAULT 0,
  `educationLevel` VARCHAR(50),
  `embedding` JSON,
  `parsedAt` DATETIME NOT NULL,
  UNIQUE KEY `uniq_resume` (`resumeId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `match_results` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `JobPostID` INT NOT NULL,
  `UserId` INT NOT NULL,
  `totalScore` DECIMAL(5,2) NOT NULL,
  `breakdown` JSON,
  `matchedSkills` JSON,
  `missingSkills` JSON,
  `createdAt` DATETIME NOT NULL,
  UNIQUE KEY `uniq_match` (`JobPostID`, `UserId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


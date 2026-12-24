const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

module.exports = {
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'job_portal',
  },
  resumesDir: path.join(__dirname, '../../private/resumes'), 
  useEmbeddings: (process.env.USE_EMBEDDINGS || 'true') === 'true',
  embeddingModel:
    process.env.EMBEDDING_MODEL || 'Xenova/paraphrase-multilingual-MiniLM-L12-v2',

  // Must sum to 1. Tune these in your evaluation chapter.
  weights: {
    semantic: 0.4,
    skills: 0.3,
    experience: 0.15,
    education: 0.1,
    location: 0.05,
  },
};
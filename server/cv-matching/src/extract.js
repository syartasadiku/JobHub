const fs = require('fs/promises');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

function clean(text) {
  return text
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractText(filePath, mime = '') {
  const ext = path.extname(filePath).toLowerCase();
  const buffer = await fs.readFile(filePath);

  if (ext === '.pdf' || mime === 'application/pdf') {
    const result = await pdfParse(buffer);
    return clean(result.text);
  }
  if (ext === '.docx' || mime.includes('wordprocessingml')) {
    const result = await mammoth.extractRawText({ buffer });
    return clean(result.value);
  }
  if (ext === '.txt' || ext === '.md') {
    return clean(buffer.toString('utf8'));
  }
  throw new Error(`Unsupported file type: ${ext || mime} (supported: pdf, docx, txt)`);
}

module.exports = { extractText };
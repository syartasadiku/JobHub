#!/usr/bin/env node
// node tools/checkTokens.js [chunkWords]   (default 150): do the chunks fit the embedding model's token limit?
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const { extractText } = require('../src/extract');

(async () => {
  const { AutoTokenizer } = await import('@xenova/transformers');
  const tok = await AutoTokenizer.from_pretrained(config.embeddingModel);
  const SIZE = Number(process.argv[2] || 150);
  console.log('model:', config.embeddingModel);
  console.log('tokenizer model_max_length:', tok.model_max_length);

  const dir = path.resolve(__dirname, '..', 'eval', 'test', 'cvs');
  const files = fs.readdirSync(dir).filter((f) => /\.pdf$/i.test(f)).sort().slice(0, 25);
  const counts = [];
  for (const f of files) {
    const words = (await extractText(path.join(dir, f))).split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length && i / SIZE < 20; i += SIZE) {
      counts.push(tok.encode(words.slice(i, i + SIZE).join(' ')).length);
    }
  }
  counts.sort((a, b) => a - b);
  const pct = (p) => counts[Math.floor(p * (counts.length - 1))];
  console.log(`chunk size ${SIZE} words, ${counts.length} chunks: tokens median ${pct(0.5)}, p90 ${pct(0.9)}, max ${counts[counts.length - 1]}`);
  console.log(`chunks above 128 tokens: ${((counts.filter((c) => c > 128).length / counts.length) * 100).toFixed(0)}%`);
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
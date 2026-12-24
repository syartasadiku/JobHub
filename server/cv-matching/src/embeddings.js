const config = require('./config');

let extractorPromise = null;
let embeddingsBroken = false;
const embedCache = new Map(); // same text is embedded only once (big speed-up for evaluation)

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      // @xenova/transformers is ESM-only, so we load it with dynamic import() from CommonJS
      const { pipeline } = await import('@xenova/transformers');
      return pipeline('feature-extraction', config.embeddingModel);
    })();
  }
  return extractorPromise;
}

function chunkText(text, size = 150, maxChunks = 20) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length && chunks.length < maxChunks; i += size) {
    chunks.push(words.slice(i, i + size).join(' '));
  }
  return chunks.length ? chunks : [''];
}

async function embedText(text) {
  if (embedCache.has(text)) return embedCache.get(text);
  const extractor = await getExtractor();
  let sum = null;
  const chunks = chunkText(text);
  for (const chunk of chunks) {
    const out = await extractor(chunk, { pooling: 'mean', normalize: true });
    const vec = Array.from(out.data);
    if (!sum) sum = new Array(vec.length).fill(0);
    for (let i = 0; i < vec.length; i++) sum[i] += vec[i];
  }
  const result = sum.map((v) => v / chunks.length);
  embedCache.set(text, result);
  return result;
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

// ---- lexical fallback (also used as the TF baseline in the evaluation) ----
const STOP = new Set(
  'a an the and or of to in on for with at by from as is are was were be been this that these those it its you your we our they their will can may must should have has had not but if than then so such via per etc experience work ability strong knowledge skills team'.split(' ')
);

function tokens(text) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length > 1 && !STOP.has(t));
}

function lexicalSimilarity(a, b) {
  const tf = (text) => {
    const m = new Map();
    for (const t of tokens(text)) m.set(t, (m.get(t) || 0) + 1);
    for (const [k, v] of m) m.set(k, 1 + Math.log(v));
    return m;
  };
  const ta = tf(a), tb = tf(b);
  let dot = 0, na = 0, nb = 0;
  for (const [k, v] of ta) {
    na += v * v;
    if (tb.has(k)) dot += v * tb.get(k);
  }
  for (const v of tb.values()) nb += v * v;
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

async function semanticSimilarity(cvText, jobText) {
  if (config.useEmbeddings && !embeddingsBroken) {
    try {
      const a = await embedText(cvText);
      const b = await embedText(jobText);
      return { raw: cosine(a, b), method: 'embeddings' };
    } catch (err) {
      embeddingsBroken = true;
      console.warn(`[embeddings] failed (${String(err.message).split('\n')[0]}), falling back to lexical similarity`);
    }
  }
  return { raw: lexicalSimilarity(cvText, jobText), method: 'lexical' };
}

module.exports = { semanticSimilarity, lexicalSimilarity, embedText, cosine };

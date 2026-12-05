/**
 * Pure-JavaScript text preprocessing, TF-IDF, and cosine similarity utilities.
 * Used by CollabLab recommendation algorithms without any external AI APIs.
 */

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from",
  "has", "have", "he", "her", "his", "i", "in", "into", "is", "it", "its",
  "me", "my", "no", "not", "of", "on", "or", "our", "out", "she", "so",
  "some", "such", "that", "the", "their", "them", "then", "there", "these",
  "they", "this", "to", "up", "us", "was", "we", "were", "what", "when",
  "where", "which", "who", "will", "with", "you", "your", "using", "build",
  "create", "make", "work", "project", "task", "app", "application", "system",
]);

/**
 * Tokenizes text into normalized lowercase alphanumeric terms without stop words.
 */
export function tokenizeText(text) {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/[\s/]+/)
    .map((token) => token.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

/**
 * Computes TF-IDF cosine similarity (0..1) between a query string and a list of documents.
 * Returns an array of scores aligned with `documents`.
 */
export function computeTfIdfSimilarities(queryText, documents = []) {
  const queryTokens = tokenizeText(queryText);
  if (queryTokens.length === 0 || documents.length === 0) {
    return documents.map(() => 0);
  }

  const docTokenLists = documents.map((doc) => tokenizeText(doc));
  const corpus = [queryTokens, ...docTokenLists];
  const totalDocs = corpus.length;

  const docFreq = new Map();
  corpus.forEach((tokens) => {
    const unique = new Set(tokens);
    unique.forEach((term) => {
      docFreq.set(term, (docFreq.get(term) || 0) + 1);
    });
  });

  function buildVector(tokens) {
    const tf = new Map();
    tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));

    const vec = new Map();
    const len = tokens.length || 1;
    tf.forEach((count, term) => {
      const df = docFreq.get(term) || 1;
      const idf = Math.log((totalDocs + 1) / (df + 1)) + 1;
      vec.set(term, (count / len) * idf);
    });
    return vec;
  }

  function cosineSimilarity(vecA, vecB) {
    let dot = 0;
    let normA = 0;
    let normB = 0;

    vecA.forEach((valA, term) => {
      normA += valA * valA;
      const valB = vecB.get(term);
      if (valB) dot += valA * valB;
    });

    vecB.forEach((valB) => {
      normB += valB * valB;
    });

    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom > 0 ? Math.min(Math.max(dot / denom, 0), 1) : 0;
  }

  const queryVec = buildVector(queryTokens);
  return docTokenLists.map((tokens) => {
    if (tokens.length === 0) return 0;
    return cosineSimilarity(queryVec, buildVector(tokens));
  });
}

export function clampScore(value, min = 0, max = 100) {
  return Math.round(Math.min(Math.max(Number(value) || 0, min), max));
}

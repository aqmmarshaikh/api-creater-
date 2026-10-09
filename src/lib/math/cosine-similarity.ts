/**
 * Computes the cosine similarity between two numerical vectors.
 * Returns a score between -1.0 and 1.0 (typically 0.0 to 1.0 for normalized text embeddings).
 */
export function cosineSimilarity(vectorA: number[], vectorB: number[]): number {
  if (!vectorA || !vectorB) return 0;
  if (vectorA.length !== vectorB.length || vectorA.length === 0) return 0;

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vectorA.length; i++) {
    const valA = vectorA[i];
    const valB = vectorB[i];
    dotProduct += valA * valB;
    normA += valA * valA;
    normB += valB * valB;
  }

  if (normA <= 0 || normB <= 0) {
    return 0;
  }

  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  // Bound to [-1, 1] to avoid float precision drift
  return Math.max(-1, Math.min(1, similarity));
}

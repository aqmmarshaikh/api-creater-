export interface VectorContentChunk {
  id: string;
  pageUrl: string;
  pageTitle: string;
  sectionHeading?: string;
  text: string;
  embedding: number[]; // 768-dimension Gemini vector
  charCount: number;
}

export interface SnapshotEmbeddingIndex {
  id: string;
  snapshotId: string;
  domain: string;
  model: string;
  dimensions: number;
  totalChunks: number;
  chunks: VectorContentChunk[];
  createdAt: number;
  updatedAt: number;
}

export interface SemanticSearchMatch {
  chunkId: string;
  pageUrl: string;
  pageTitle: string;
  sectionHeading?: string;
  text: string;
  similarity: number; // 0.0 to 1.0
  percentage: number; // e.g. 94%
  relevance: "HIGH" | "MEDIUM" | "LOW";
}

export interface SemanticSearchResponse {
  query: string;
  snapshotId: string;
  domain: string;
  totalChunksSearched: number;
  matches: SemanticSearchMatch[];
  latencyMs: number;
}

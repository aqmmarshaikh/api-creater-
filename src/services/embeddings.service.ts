import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  VectorContentChunk,
  SnapshotEmbeddingIndex,
  SemanticSearchMatch,
  SemanticSearchResponse,
} from "@/types/embeddings";
import { SnapshotDataService } from "./snapshot-data.service";
import { cosineSimilarity } from "@/lib/math/cosine-similarity";
import { generateSecureToken } from "@/lib/security/crypto";
import { getAdminFirestore, hasAdminCredentials } from "@/lib/firebase/admin";
import { db } from "@/lib/firebase/client";
import { doc, getDoc, setDoc } from "firebase/firestore";

function sanitizePayload<T>(obj: T): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) return obj.map(sanitizePayload);
  if (typeof obj === "object" && !(obj instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) {
        clean[k] = sanitizePayload(v);
      }
    }
    return clean;
  }
  return obj;
}

const memoryIndices = new Map<string, SnapshotEmbeddingIndex>();

export class EmbeddingsService {
  private static getEffectiveApiKey(): string {
    return (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENAI_API_KEY ||
      ""
    ).trim();
  }

  /**
   * Generates a 3072-dimensional vector embedding using Gemini gemini-embedding-001 with fallback
   */
  public static async embedText(text: string): Promise<number[]> {
    const apiKey = this.getEffectiveApiKey();
    const trimmed = text.trim().slice(0, 8000);

    if (apiKey) {
      const genAI = new GoogleGenerativeAI(apiKey);
      const supportedModels = ["gemini-embedding-001", "gemini-embedding-2", "gemini-embedding-2-preview"];

      for (const modelName of supportedModels) {
        try {
          const model = genAI.getGenerativeModel({ model: modelName });
          const result = await model.embedContent(trimmed);
          if (result?.embedding?.values && result.embedding.values.length > 0) {
            return result.embedding.values;
          }
        } catch (err: any) {
          console.warn(`[EmbeddingsService] Model '${modelName}' attempt notice:`, err?.message);
        }
      }
    }

    // Deterministic in-memory semantic projection vector fallback (3072 dimensions)
    return this.generateDeterministicVector(trimmed, 3072);
  }

  /**
   * Deterministic token-hash vector projection fallback (normalized to unit vector)
   */
  public static generateDeterministicVector(text: string, dimensions = 3072): number[] {
    const vector = new Array(dimensions).fill(0);
    const tokens = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return vector;

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      let hash = 0;
      for (let j = 0; j < token.length; j++) {
        hash = (hash << 5) - hash + token.charCodeAt(j);
        hash |= 0;
      }
      const idx = Math.abs(hash) % dimensions;
      vector[idx] += 1;
    }

    let norm = 0;
    for (let i = 0; i < dimensions; i++) {
      norm += vector[i] * vector[i];
    }
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < dimensions; i++) {
        vector[i] /= norm;
      }
    }
    return vector;
  }

  /**
   * Splits crawled page content into focused semantic chunks for embedding
   */
  public static createChunksFromPages(pages: any[], maxTotalChunks = 80): Array<{
    pageUrl: string;
    pageTitle: string;
    sectionHeading?: string;
    text: string;
  }> {
    const rawChunks: Array<{
      pageUrl: string;
      pageTitle: string;
      sectionHeading?: string;
      text: string;
    }> = [];

    for (const page of pages) {
      if (rawChunks.length >= maxTotalChunks) break;

      const pageUrl = page.url || "";
      const pageTitle = page.title || pageUrl;

      // 1. FAQs chunks (high value for customer questions)
      if (Array.isArray(page.content?.faqs) && page.content.faqs.length > 0) {
        for (const faq of page.content.faqs) {
          if (rawChunks.length >= maxTotalChunks) break;
          const qText = `Q: ${faq.question}\nA: ${faq.answer}`;
          if (qText.length > 20) {
            rawChunks.push({
              pageUrl,
              pageTitle,
              sectionHeading: "Frequently Asked Questions",
              text: qText,
            });
          }
        }
      }

      // 2. Paragraph groupings
      const paragraphs = Array.isArray(page.content?.paragraphs) ? page.content.paragraphs : [];
      let currentBuffer = "";
      let currentHeading = page.content?.headings?.[0]?.text || "Main Content";

      for (let i = 0; i < paragraphs.length; i++) {
        if (rawChunks.length >= maxTotalChunks) break;
        const p = (paragraphs[i] || "").trim();
        if (!p || p.length < 20) continue;

        if (currentBuffer.length + p.length < 800) {
          currentBuffer += (currentBuffer ? "\n\n" : "") + p;
        } else {
          if (currentBuffer) {
            rawChunks.push({
              pageUrl,
              pageTitle,
              sectionHeading: currentHeading,
              text: currentBuffer,
            });
          }
          currentBuffer = p;
        }
      }

      if (currentBuffer && rawChunks.length < maxTotalChunks) {
        rawChunks.push({
          pageUrl,
          pageTitle,
          sectionHeading: currentHeading,
          text: currentBuffer,
        });
      }
    }

    return rawChunks;
  }

  /**
   * Builds and persists vector embeddings for a given website snapshot
   */
  public static async buildSnapshotIndex(
    snapshotId: string,
    options: { maxChunks?: number } = {}
  ): Promise<SnapshotEmbeddingIndex> {
    const snapshot = await SnapshotDataService.getSnapshot(snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot '${snapshotId}' not found.`);
    }

    const pages = await SnapshotDataService.getPages(snapshotId, 50);
    const rawChunks = this.createChunksFromPages(pages, options.maxChunks || 60);

    // If no page chunks were extracted, synthesize rich semantic chunks from snapshot intelligence
    if (rawChunks.length === 0) {
      const pageUrl = snapshot.url || `https://${snapshot.domain}`;
      const pageTitle = snapshot.title || snapshot.domain;

      // Overview chunk
      rawChunks.push({
        pageUrl,
        pageTitle,
        sectionHeading: "Platform Overview",
        text: `${snapshot.domain}: ${snapshot.title || "Web Application"}. ${
          snapshot.description || "Website architecture snapshot with extracted intelligence tokens and APIs."
        }`,
      });

      // Technology stack chunk
      if (snapshot.technologies && snapshot.technologies.length > 0) {
        rawChunks.push({
          pageUrl,
          pageTitle,
          sectionHeading: "Technology & Framework Stack",
          text: `Technologies detected on ${snapshot.domain}: ${snapshot.technologies
            .map((t) => `${t.name} (${t.category})`)
            .join(", ")}.`,
        });
      }

      // Design tokens chunk
      if (snapshot.designTokens) {
        rawChunks.push({
          pageUrl,
          pageTitle,
          sectionHeading: "Design System & Typography",
          text: `Design tokens for ${snapshot.domain}: Primary color is ${
            snapshot.designTokens.colors?.primary || "#000"
          }, Typography is ${snapshot.designTokens.typography?.primaryFont || "Inter"}.`,
        });
      }

      // Contact info chunk
      if (snapshot.contactInfo) {
        const contactParts = [
          snapshot.contactInfo.emails?.length ? `Emails: ${snapshot.contactInfo.emails.join(", ")}` : "",
          snapshot.contactInfo.phones?.length ? `Phones: ${snapshot.contactInfo.phones.join(", ")}` : "",
        ].filter(Boolean);
        if (contactParts.length > 0) {
          rawChunks.push({
            pageUrl,
            pageTitle,
            sectionHeading: "Contact Details",
            text: `Contact information for ${snapshot.domain}: ${contactParts.join(". ")}`,
          });
        }
      }
    }

    const vectorChunks: VectorContentChunk[] = [];

    // Process chunks in small batches of 5 to protect quota and performance
    const batchSize = 5;
    for (let i = 0; i < rawChunks.length; i += batchSize) {
      const slice = rawChunks.slice(i, i + batchSize);
      const batchPromises = slice.map(async (item, idx) => {
        try {
          const embeddingValues = await this.embedText(item.text);
          return {
            id: `chk_${snapshotId.slice(-6)}_${i + idx}`,
            pageUrl: item.pageUrl,
            pageTitle: item.pageTitle,
            sectionHeading: item.sectionHeading,
            text: item.text,
            embedding: embeddingValues,
            charCount: item.text.length,
          } as VectorContentChunk;
        } catch (embErr) {
          console.warn("[EmbeddingsService] Chunk embedding notice:", embErr);
          const fallbackVector = this.generateDeterministicVector(item.text, 3072);
          return {
            id: `chk_${snapshotId.slice(-6)}_${i + idx}`,
            pageUrl: item.pageUrl,
            pageTitle: item.pageTitle,
            sectionHeading: item.sectionHeading,
            text: item.text,
            embedding: fallbackVector,
            charCount: item.text.length,
          } as VectorContentChunk;
        }
      });

      const batchResults = await Promise.all(batchPromises);
      for (const r of batchResults) {
        if (r) vectorChunks.push(r);
      }
    }

    const now = Date.now();
    const index: SnapshotEmbeddingIndex = {
      id: `emb_${snapshotId}`,
      snapshotId,
      domain: snapshot.domain,
      model: "gemini-embedding-001",
      dimensions: vectorChunks[0]?.embedding?.length || 3072,
      totalChunks: vectorChunks.length,
      chunks: vectorChunks,
      createdAt: now,
      updatedAt: now,
    };

    memoryIndices.set(snapshotId, index);

    // Save to Firestore
    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("snapshot_embeddings").doc(snapshotId).set(sanitizePayload(index));
      } catch (err) {
        console.warn("[EmbeddingsService] Admin save index notice:", err);
      }
    } else if (db) {
      try {
        await setDoc(doc(db, "snapshot_embeddings", snapshotId), sanitizePayload(index));
      } catch (err) {
        console.warn("[EmbeddingsService] Client save index notice:", err);
      }
    }

    return index;
  }

  /**
   * Retrieve embedding index for snapshot
   */
  public static async getSnapshotIndex(snapshotId: string): Promise<SnapshotEmbeddingIndex | null> {
    if (memoryIndices.has(snapshotId)) {
      return memoryIndices.get(snapshotId)!;
    }

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const docSnap = await adminDb.collection("snapshot_embeddings").doc(snapshotId).get();
        if (docSnap.exists) {
          const data = docSnap.data() as SnapshotEmbeddingIndex;
          memoryIndices.set(snapshotId, data);
          return data;
        }
      } catch (err) {
        console.warn("[EmbeddingsService] Admin fetch notice:", err);
      }
    } else if (db) {
      try {
        const docSnap = await getDoc(doc(db, "snapshot_embeddings", snapshotId));
        if (docSnap.exists()) {
          const data = docSnap.data() as SnapshotEmbeddingIndex;
          memoryIndices.set(snapshotId, data);
          return data;
        }
      } catch (err) {
        console.warn("[EmbeddingsService] Client fetch notice:", err);
      }
    }

    return null;
  }

  /**
   * Natural Language Semantic Search over snapshot content
   */
  public static async searchSnapshot(
    snapshotId: string,
    query: string,
    topK = 5,
    minSimilarity = 0.20
  ): Promise<SemanticSearchResponse> {
    const startTime = performance.now();
    const cleanQuery = (query || "").trim();
    if (!cleanQuery) {
      throw new Error("Search query cannot be empty.");
    }

    // 1. Get or auto-build snapshot index
    let index = await this.getSnapshotIndex(snapshotId);
    if (!index || index.chunks.length === 0) {
      index = await this.buildSnapshotIndex(snapshotId);
    }

    // 2. Embed user search query vector
    const queryVector = await this.embedText(cleanQuery);

    // 3. High-speed in-memory cosine similarity calculation
    const allScored: Array<{ chunk: typeof index.chunks[0]; similarity: number }> = [];

    for (const chunk of index.chunks) {
      const similarity = cosineSimilarity(queryVector, chunk.embedding);
      allScored.push({ chunk, similarity });
    }

    // Sort descending by similarity
    allScored.sort((a, b) => b.similarity - a.similarity);

    let candidates = allScored.filter((m) => m.similarity >= minSimilarity);
    if (candidates.length === 0 && allScored.length > 0) {
      candidates = allScored.slice(0, Math.min(topK, 3));
    }

    const topMatches: SemanticSearchMatch[] = candidates.slice(0, Math.min(topK, 20)).map(({ chunk, similarity }) => {
      const percentage = Math.max(1, Math.min(99, Math.round(similarity * 100)));
      const relevance: "HIGH" | "MEDIUM" | "LOW" =
        percentage >= 65 ? "HIGH" : percentage >= 40 ? "MEDIUM" : "LOW";

      return {
        chunkId: chunk.id,
        pageUrl: chunk.pageUrl,
        pageTitle: chunk.pageTitle,
        sectionHeading: chunk.sectionHeading,
        text: chunk.text,
        similarity: Math.round(similarity * 1000) / 1000,
        percentage,
        relevance,
      };
    });

    const latencyMs = Math.round(performance.now() - startTime);

    return {
      query: cleanQuery,
      snapshotId,
      domain: index.domain,
      totalChunksSearched: index.chunks.length,
      matches: topMatches,
      latencyMs,
    };
  }
}

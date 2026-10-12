import { db } from "@/lib/firebase/client";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  limit,
} from "firebase/firestore";
import { AiAnalysisJob, AiAnalysisArtifact, WebsiteKnowledgeDataset } from "@/types/ai";

function sanitize<T extends Record<string, any>>(data: T): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      if (value !== null && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
        clean[key] = sanitize(value);
      } else {
        clean[key] = value;
      }
    }
  }
  return clean;
}

const memoryJobs = new Map<string, AiAnalysisJob>();
const memoryArtifacts = new Map<string, AiAnalysisArtifact>(); // snapshotId -> artifact
const memoryFacts = new Map<string, WebsiteKnowledgeDataset["knowledge"]>(); // snapshotId -> facts

export class AiAnalysisRepository {
  /**
   * Save or update an AI Analysis Job record.
   */
  static async saveJob(job: AiAnalysisJob): Promise<void> {
    memoryJobs.set(job.jobId, job);
    try {
      if (db) {
        const jobRef = doc(db, "ai_jobs", job.jobId);
        await setDoc(jobRef, sanitize(job));
      }
    } catch (e) {
      console.warn("[AiAnalysisRepository.saveJob] Firestore warning:", e);
    }
  }

  /**
   * Get an AI Analysis Job by ID.
   */
  static async getJob(jobId: string): Promise<AiAnalysisJob | null> {
    if (memoryJobs.has(jobId)) {
      return memoryJobs.get(jobId)!;
    }
    try {
      if (db) {
        const jobRef = doc(db, "ai_jobs", jobId);
        const snap = await getDoc(jobRef);
        if (snap.exists()) {
          const data = snap.data() as AiAnalysisJob;
          memoryJobs.set(jobId, data);
          return data;
        }
      }
    } catch (e) {
      console.warn("[AiAnalysisRepository.getJob] Firestore warning:", e);
    }
    return null;
  }

  /**
   * Update Job progress and stage.
   */
  static async updateJobProgress(
    jobId: string,
    updates: Partial<AiAnalysisJob>
  ): Promise<void> {
    const existing = memoryJobs.get(jobId);
    if (existing) {
      memoryJobs.set(jobId, { ...existing, ...updates });
    }

    try {
      if (db) {
        const jobRef = doc(db, "ai_jobs", jobId);
        await updateDoc(jobRef, sanitize(updates));
      }
    } catch (e) {
      console.warn("[AiAnalysisRepository.updateJobProgress] Firestore warning:", e);
    }
  }

  /**
   * Save complete AI Analysis Artifact.
   */
  static async saveArtifact(artifact: AiAnalysisArtifact): Promise<void> {
    memoryArtifacts.set(artifact.snapshotId, artifact);

    try {
      if (db) {
        const artRef = doc(db, "ai_analyses", artifact.analysisId);
        await setDoc(artRef, sanitize(artifact));
      }
    } catch (e) {
      console.warn("[AiAnalysisRepository.saveArtifact] Firestore warning:", e);
    }
  }

  /**
   * Get AI Analysis Artifact for a snapshot.
   */
  static async getArtifactBySnapshot(snapshotId: string): Promise<AiAnalysisArtifact | null> {
    if (memoryArtifacts.has(snapshotId)) {
      return memoryArtifacts.get(snapshotId)!;
    }

    try {
      if (db) {
        const q = query(
          collection(db, "ai_analyses"),
          where("snapshotId", "==", snapshotId),
          where("status", "==", "completed"),
          limit(1)
        );
        const snaps = await getDocs(q);
        if (!snaps.empty) {
          const data = snaps.docs[0].data() as AiAnalysisArtifact;
          memoryArtifacts.set(snapshotId, data);
          return data;
        }
      }
    } catch (e) {
      console.warn("[AiAnalysisRepository.getArtifactBySnapshot] Firestore warning:", e);
    }

    return null;
  }

  /**
   * Save individual Knowledge Facts.
   */
  static async saveKnowledgeFacts(
    snapshotId: string,
    facts: WebsiteKnowledgeDataset["knowledge"]
  ): Promise<void> {
    memoryFacts.set(snapshotId, facts);

    try {
      if (db) {
        for (const fact of facts) {
          const factRef = doc(db, "knowledge_facts", `${snapshotId}_${fact.knowledgeId}`);
          await setDoc(factRef, sanitize({
            ...fact,
            snapshotId,
            createdAt: Date.now(),
          }));
        }
      }
    } catch (e) {
      console.warn("[AiAnalysisRepository.saveKnowledgeFacts] Firestore warning:", e);
    }
  }

  /**
   * List Knowledge Facts for a snapshot with pagination.
   */
  static async listKnowledgeFacts(
    snapshotId: string,
    maxLimit = 50
  ): Promise<WebsiteKnowledgeDataset["knowledge"]> {
    if (memoryFacts.has(snapshotId)) {
      return memoryFacts.get(snapshotId)!.slice(0, maxLimit);
    }

    try {
      if (db) {
        const q = query(
          collection(db, "knowledge_facts"),
          where("snapshotId", "==", snapshotId),
          limit(maxLimit)
        );
        const snaps = await getDocs(q);
        const facts = snaps.docs.map((d) => d.data() as any);
        if (facts.length > 0) {
          memoryFacts.set(snapshotId, facts);
          return facts;
        }
      }
    } catch (e) {
      console.warn("[AiAnalysisRepository.listKnowledgeFacts] Firestore warning:", e);
    }

    return [];
  }

  /**
   * Clear in-memory caches for a deleted snapshot.
   */
  static deleteBySnapshot(snapshotId: string): void {
    memoryArtifacts.delete(snapshotId);
    memoryFacts.delete(snapshotId);
    for (const [jobId, job] of Array.from(memoryJobs.entries())) {
      if (job.snapshotId === snapshotId) {
        memoryJobs.delete(jobId);
      }
    }
  }
}

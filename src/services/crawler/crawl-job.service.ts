import { CrawlJobRecord, CrawlProgressEvent } from "@/types/snapshot";
import { db } from "@/lib/firebase/client";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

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

const memoryJobs = new Map<string, CrawlJobRecord>();
const activeControllers = new Map<string, AbortController>();

export class CrawlJobService {
  /**
   * Registers a new crawl job and associates an AbortController for safe cancellation
   */
  public static registerJob(
    jobId: string,
    userId: string,
    targetUrl: string,
    domain: string,
    maxPages: number,
    initialEvent: CrawlProgressEvent
  ): { controller: AbortController; job: CrawlJobRecord } {
    const controller = new AbortController();
    activeControllers.set(jobId, controller);

    const jobRecord: CrawlJobRecord = {
      jobId,
      userId,
      targetUrl,
      domain,
      maxPages,
      status: "crawling",
      progressEvent: initialEvent,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    memoryJobs.set(jobId, jobRecord);

    // Persist to Firestore asynchronously (fire-and-forget, with in-memory fallback)
    this.persistJobToFirestore(jobRecord).catch(() => {});

    return { controller, job: jobRecord };
  }

  /**
   * Updates progress event for an active job
   */
  public static updateProgress(jobId: string, event: CrawlProgressEvent): void {
    const existing = memoryJobs.get(jobId);
    if (existing) {
      existing.status = event.status;
      existing.progressEvent = event;
      existing.updatedAt = Date.now();
      if (event.status === "completed" || event.status === "failed" || event.status === "cancelled") {
        existing.completedAt = Date.now();
        activeControllers.delete(jobId);
      }
    }

    // Dual storage: update in Firestore if client db is active
    if (event.status === "completed" || event.status === "failed" || event.status === "cancelled") {
      this.persistJobToFirestore(existing || null).catch(() => {});
    }
  }

  /**
   * Gets the current job record (in-memory first, Firestore fallback)
   */
  public static async getJob(jobId: string): Promise<CrawlJobRecord | null> {
    if (memoryJobs.has(jobId)) {
      return memoryJobs.get(jobId)!;
    }

    try {
      if (db) {
        const ref = doc(db, "crawl_jobs", jobId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as CrawlJobRecord;
          memoryJobs.set(jobId, data);
          return data;
        }
      }
    } catch {
      // In-memory fallback
    }

    return null;
  }

  /**
   * Checks if there is an ongoing active crawl for this user and domain
   * to prevent duplicate crawls on page refresh or double submit
   */
  public static getActiveJobForUrl(userId: string, targetDomain: string): CrawlJobRecord | null {
    for (const job of Array.from(memoryJobs.values())) {
      if (
        job.userId === userId &&
        job.domain.toLowerCase() === targetDomain.toLowerCase() &&
        (job.status === "crawling" || job.status === "queued") &&
        Date.now() - job.updatedAt < 60000 // consider active if updated within last 60s
      ) {
        return job;
      }
    }
    return null;
  }

  /**
   * Safely cancels an active crawl job
   */
  public static cancelJob(jobId: string): boolean {
    const controller = activeControllers.get(jobId);
    if (controller) {
      controller.abort();
      activeControllers.delete(jobId);
    }

    const job = memoryJobs.get(jobId);
    if (job) {
      job.status = "cancelled";
      job.updatedAt = Date.now();
      job.completedAt = Date.now();
      job.progressEvent = {
        ...job.progressEvent,
        type: "crawl_cancelled",
        status: "cancelled",
        currentStage: "Crawl was cancelled by user.",
        stageName: "cancelled",
        updatedAt: Date.now(),
      };
      this.persistJobToFirestore(job).catch(() => {});
      return true;
    }

    return false;
  }

  /**
   * Clean up old memory jobs older than 1 hour
   */
  public static pruneOldJobs(): void {
    const oneHourAgo = Date.now() - 3600000;
    for (const [id, job] of Array.from(memoryJobs.entries())) {
      if (job.updatedAt < oneHourAgo && job.status !== "crawling") {
        memoryJobs.delete(id);
        activeControllers.delete(id);
      }
    }
  }

  private static async persistJobToFirestore(job: CrawlJobRecord | null): Promise<void> {
    if (!job || !db) return;
    try {
      const ref = doc(db, "crawl_jobs", job.jobId);
      await setDoc(ref, sanitize(job), { merge: true });
    } catch {
      // In-memory fallback
    }
  }
}

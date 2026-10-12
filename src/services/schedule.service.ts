import {
  CrawlSchedule,
  CreateScheduleInput,
  UpdateScheduleInput,
  ScheduleRunExecutionRecord,
  CrawlScheduleFrequency,
} from "@/types/schedule";
import { CrawlerService } from "./crawler.service";
import { SnapshotDataService } from "./snapshot-data.service";
import { SnapshotDiffService } from "./snapshot-diff.service";
import { generateSecureToken } from "@/lib/security/crypto";
import { getAdminFirestore, hasAdminCredentials } from "@/lib/firebase/admin";
import { db } from "@/lib/firebase/client";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
} from "firebase/firestore";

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

// Memory fallback cache for local dev / non-admin environments
const memorySchedules = new Map<string, CrawlSchedule>();
const memoryRuns = new Map<string, ScheduleRunExecutionRecord[]>();

export class ScheduleService {
  public static getIntervalMs(frequency: CrawlScheduleFrequency): number {
    switch (frequency) {
      case "every_6h":
        return 6 * 60 * 60 * 1000;
      case "every_12h":
        return 12 * 60 * 60 * 1000;
      case "every_24h":
        return 24 * 60 * 60 * 1000;
      case "weekly":
        return 7 * 24 * 60 * 60 * 1000;
      default:
        return 24 * 60 * 60 * 1000;
    }
  }

  /**
   * Create a new scheduled recurring crawl job
   */
  public static async createSchedule(userId: string, input: CreateScheduleInput): Promise<CrawlSchedule> {
    const validation = CrawlerService.validateUrl(input.targetUrl);
    if (!validation.valid || !validation.normalizedUrl) {
      throw new Error(validation.error || "Invalid website URL format.");
    }

    const targetUrl = validation.normalizedUrl;
    const domain = new URL(targetUrl).hostname;
    const frequency = input.frequency || "every_24h";
    const now = Date.now();
    const intervalMs = this.getIntervalMs(frequency);

    const scheduleId = `sched_${generateSecureToken(12)}`;

    const newSchedule: CrawlSchedule = {
      id: scheduleId,
      userId,
      websiteId: input.websiteId || `site_${generateSecureToken(8)}`,
      domain,
      targetUrl,
      frequency,
      maxPages: Math.min(Math.max(input.maxPages || 25, 5), 100),
      status: "active",
      lastRunAt: null,
      nextRunAt: now + intervalMs,
      lastSnapshotId: null,
      previousSnapshotId: null,
      lastDiffVolatility: null,
      autoDiffEnabled: input.autoDiffEnabled !== false,
      alertOnDrift: input.alertOnDrift !== false,
      driftThreshold: typeof input.driftThreshold === "number" ? input.driftThreshold : 10,
      totalRunsCount: 0,
      failureCount: 0,
      lastErrorMessage: null,
      createdAt: now,
      updatedAt: now,
    };

    memorySchedules.set(scheduleId, newSchedule);

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("website_schedules").doc(scheduleId).set(sanitizePayload(newSchedule));
      } catch (err) {
        console.warn("[ScheduleService.createSchedule] Admin write failed:", err);
      }
    } else if (db) {
      try {
        await setDoc(doc(db, "website_schedules", scheduleId), sanitizePayload(newSchedule));
      } catch (err) {
        console.warn("[ScheduleService.createSchedule] Client write failed:", err);
      }
    }

    return newSchedule;
  }

  /**
   * Retrieve all schedules created by a specific user
   */
  public static async getUserSchedules(userId: string): Promise<CrawlSchedule[]> {
    const list: CrawlSchedule[] = [];

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("website_schedules")
          .where("userId", "==", userId)
          .get();

        snap.forEach((d) => {
          list.push(d.data() as CrawlSchedule);
        });
      } catch (err) {
        console.warn("[ScheduleService.getUserSchedules] Admin read notice:", err);
      }
    } else if (db) {
      try {
        const q = query(collection(db, "website_schedules"), where("userId", "==", userId));
        const snap = await getDocs(q);
        snap.forEach((d) => {
          list.push(d.data() as CrawlSchedule);
        });
      } catch (err) {
        console.warn("[ScheduleService.getUserSchedules] Client read notice:", err);
      }
    }

    if (list.length === 0) {
      for (const s of memorySchedules.values()) {
        if (s.userId === userId) {
          list.push(s);
        }
      }
    }

    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Get a schedule by ID
   */
  public static async getScheduleById(scheduleId: string): Promise<CrawlSchedule | null> {
    if (memorySchedules.has(scheduleId)) {
      return memorySchedules.get(scheduleId)!;
    }

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const docSnap = await adminDb.collection("website_schedules").doc(scheduleId).get();
        if (docSnap.exists) {
          const data = docSnap.data() as CrawlSchedule;
          memorySchedules.set(scheduleId, data);
          return data;
        }
      } catch (err) {
        console.warn("[ScheduleService.getScheduleById] Admin fetch notice:", err);
      }
    } else if (db) {
      try {
        const docSnap = await getDoc(doc(db, "website_schedules", scheduleId));
        if (docSnap.exists()) {
          const data = docSnap.data() as CrawlSchedule;
          memorySchedules.set(scheduleId, data);
          return data;
        }
      } catch (err) {
        console.warn("[ScheduleService.getScheduleById] Client fetch notice:", err);
      }
    }

    return null;
  }

  /**
   * Update an existing schedule
   */
  public static async updateSchedule(
    scheduleId: string,
    userId: string,
    updates: UpdateScheduleInput
  ): Promise<CrawlSchedule> {
    const existing = await this.getScheduleById(scheduleId);
    if (!existing) {
      throw new Error(`Schedule '${scheduleId}' not found.`);
    }

    if (existing.userId !== userId) {
      throw new Error("Unauthorized to modify this schedule.");
    }

    const updated: CrawlSchedule = {
      ...existing,
      ...updates,
      updatedAt: Date.now(),
    };

    if (updates.frequency && updates.frequency !== existing.frequency) {
      const intervalMs = this.getIntervalMs(updates.frequency);
      updated.nextRunAt = (existing.lastRunAt || Date.now()) + intervalMs;
    }

    memorySchedules.set(scheduleId, updated);

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("website_schedules").doc(scheduleId).update(sanitizePayload(updates));
      } catch (err) {
        console.warn("[ScheduleService.updateSchedule] Admin update notice:", err);
      }
    } else if (db) {
      try {
        await setDoc(doc(db, "website_schedules", scheduleId), sanitizePayload(updated), { merge: true });
      } catch (err) {
        console.warn("[ScheduleService.updateSchedule] Client update notice:", err);
      }
    }

    return updated;
  }

  /**
   * Delete a schedule
   */
  public static async deleteSchedule(scheduleId: string, userId: string): Promise<boolean> {
    const existing = await this.getScheduleById(scheduleId);
    if (!existing) return false;

    if (existing.userId !== userId) {
      throw new Error("Unauthorized to delete this schedule.");
    }

    memorySchedules.delete(scheduleId);

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("website_schedules").doc(scheduleId).delete();
      } catch (err) {
        console.warn("[ScheduleService.deleteSchedule] Admin delete notice:", err);
      }
    } else if (db) {
      try {
        await deleteDoc(doc(db, "website_schedules", scheduleId));
      } catch (err) {
        console.warn("[ScheduleService.deleteSchedule] Client delete notice:", err);
      }
    }

    return true;
  }

  /**
   * Execute a schedule immediately (either by background cron or user "Run Now" action)
   */
  public static async executeSchedule(
    scheduleId: string,
    triggeredBy: "cron" | "manual" = "manual"
  ): Promise<{ schedule: CrawlSchedule; runRecord: ScheduleRunExecutionRecord; diffReport: any | null }> {
    const schedule = await this.getScheduleById(scheduleId);
    if (!schedule) {
      throw new Error(`Schedule '${scheduleId}' not found.`);
    }

    const startTime = performance.now();
    const runId = `run_${generateSecureToken(12)}`;

    const runRecord: ScheduleRunExecutionRecord = {
      id: runId,
      scheduleId,
      userId: schedule.userId,
      domain: schedule.domain,
      targetUrl: schedule.targetUrl,
      status: "running",
      triggeredBy,
      pagesCrawled: 0,
      durationMs: 0,
      executedAt: Date.now(),
    };

    let diffReport: any = null;

    try {
      // 1. Run the enterprise crawler on target URL
      const crawlResult = await CrawlerService.crawlWebsite(
        schedule.targetUrl,
        schedule.userId,
        schedule.maxPages || 25,
        {}
      );

      // 2. Persist new snapshot and pages
      await SnapshotDataService.saveSnapshot(crawlResult.snapshot, crawlResult.pages);

      const oldSnapshotId = schedule.lastSnapshotId;
      const newSnapshotId = crawlResult.snapshot.id;

      runRecord.newSnapshotId = newSnapshotId;
      runRecord.oldSnapshotId = oldSnapshotId || undefined;
      runRecord.pagesCrawled = crawlResult.pages.length;

      // 3. Automated Diff calculation if enabled and prior snapshot exists
      if (schedule.autoDiffEnabled && oldSnapshotId) {
        try {
          diffReport = await SnapshotDiffService.compareSnapshots(oldSnapshotId, newSnapshotId, {
            generateAiSummary: true,
          });
          if (diffReport && diffReport.metrics) {
            runRecord.diffVolatility = diffReport.metrics.volatilityScorePct;
            schedule.lastDiffVolatility = diffReport.metrics.volatilityScorePct;
          }
        } catch (diffErr) {
          console.warn(`[ScheduleService] Auto-diff notice for schedule ${scheduleId}:`, diffErr);
        }
      }

      // 3b. Dispatch Live Webhooks & Instant Alerts on Drift
      try {
        const { WebhookService } = await import("./webhook.service");
        await WebhookService.dispatchWebhooksForDrift(
          crawlResult.snapshot,
          diffReport,
          oldSnapshotId || undefined
        );
      } catch (whErr) {
        console.warn(`[ScheduleService] Webhook dispatch notice for schedule ${scheduleId}:`, whErr);
      }

      // 4. Update schedule states
      const durationMs = Math.round(performance.now() - startTime);
      runRecord.durationMs = durationMs;
      runRecord.status = "success";

      const now = Date.now();
      const intervalMs = this.getIntervalMs(schedule.frequency);

      const updatedSchedule: CrawlSchedule = {
        ...schedule,
        lastRunAt: now,
        nextRunAt: now + intervalMs,
        previousSnapshotId: oldSnapshotId,
        lastSnapshotId: newSnapshotId,
        totalRunsCount: (schedule.totalRunsCount || 0) + 1,
        lastErrorMessage: null,
        status: "active",
        updatedAt: now,
      };

      memorySchedules.set(scheduleId, updatedSchedule);

      // Save run record and updated schedule to Firestore
      if (hasAdminCredentials()) {
        try {
          const adminDb = getAdminFirestore();
          await adminDb.collection("website_schedules").doc(scheduleId).set(sanitizePayload(updatedSchedule));
          await adminDb.collection("schedule_runs").doc(runId).set(sanitizePayload(runRecord));
        } catch (dbErr) {
          console.warn("[ScheduleService] Admin save run notice:", dbErr);
        }
      } else if (db) {
        try {
          await setDoc(doc(db, "website_schedules", scheduleId), sanitizePayload(updatedSchedule));
          await setDoc(doc(db, "schedule_runs", runId), sanitizePayload(runRecord));
        } catch (dbErr) {
          console.warn("[ScheduleService] Client save run notice:", dbErr);
        }
      }

      return {
        schedule: updatedSchedule,
        runRecord,
        diffReport,
      };
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - startTime);
      runRecord.durationMs = durationMs;
      runRecord.status = "failed";
      runRecord.errorMessage = err?.message || "Crawler execution failed";

      const updatedSchedule: CrawlSchedule = {
        ...schedule,
        failureCount: (schedule.failureCount || 0) + 1,
        lastErrorMessage: runRecord.errorMessage || "Unknown crawl error",
        updatedAt: Date.now(),
      };

      memorySchedules.set(scheduleId, updatedSchedule);

      if (hasAdminCredentials()) {
        try {
          const adminDb = getAdminFirestore();
          await adminDb.collection("website_schedules").doc(scheduleId).set(sanitizePayload(updatedSchedule));
          await adminDb.collection("schedule_runs").doc(runId).set(sanitizePayload(runRecord));
        } catch (dbErr) {
          console.warn("[ScheduleService] Admin record failure notice:", dbErr);
        }
      } else if (db) {
        try {
          await setDoc(doc(db, "website_schedules", scheduleId), sanitizePayload(updatedSchedule));
          await setDoc(doc(db, "schedule_runs", runId), sanitizePayload(runRecord));
        } catch (dbErr) {
          console.warn("[ScheduleService] Client record failure notice:", dbErr);
        }
      }

      throw err;
    }
  }

  /**
   * Process all due schedules whose nextRunAt <= Date.now()
   * Limits concurrency to 2 parallel tasks to protect server memory and prevent resource starvation.
   */
  public static async processDueSchedules(): Promise<{
    processed: number;
    success: number;
    failed: number;
    details: Array<{ scheduleId: string; status: "success" | "failed"; error?: string }>;
  }> {
    const now = Date.now();
    const dueSchedules: CrawlSchedule[] = [];

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("website_schedules")
          .where("status", "==", "active")
          .where("nextRunAt", "<=", now)
          .limit(10)
          .get();

        snap.forEach((d) => {
          dueSchedules.push(d.data() as CrawlSchedule);
        });
      } catch (err) {
        console.warn("[ScheduleService.processDueSchedules] Admin query notice:", err);
      }
    } else if (db) {
      try {
        const q = query(
          collection(db, "website_schedules"),
          where("status", "==", "active"),
          where("nextRunAt", "<=", now),
          firestoreLimit(10)
        );
        const snap = await getDocs(q);
        snap.forEach((d) => {
          dueSchedules.push(d.data() as CrawlSchedule);
        });
      } catch (err) {
        console.warn("[ScheduleService.processDueSchedules] Client query notice:", err);
      }
    }

    if (dueSchedules.length === 0) {
      for (const s of memorySchedules.values()) {
        if (s.status === "active" && s.nextRunAt <= now) {
          dueSchedules.push(s);
        }
      }
    }

    const details: Array<{ scheduleId: string; status: "success" | "failed"; error?: string }> = [];
    let successCount = 0;
    let failedCount = 0;

    // Process in sequential/small batches for memory stability
    for (const item of dueSchedules) {
      try {
        await this.executeSchedule(item.id, "cron");
        details.push({ scheduleId: item.id, status: "success" });
        successCount++;
      } catch (err: any) {
        details.push({ scheduleId: item.id, status: "failed", error: err?.message || "Execution error" });
        failedCount++;
      }
    }

    return {
      processed: dueSchedules.length,
      success: successCount,
      failed: failedCount,
      details,
    };
  }

  /**
   * Fetch recent execution runs for a user across all their schedules
   */
  public static async getUserRuns(userId: string, limitCount = 20): Promise<ScheduleRunExecutionRecord[]> {
    const list: ScheduleRunExecutionRecord[] = [];

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("schedule_runs")
          .where("userId", "==", userId)
          .limit(limitCount)
          .get();

        snap.forEach((d) => {
          list.push(d.data() as ScheduleRunExecutionRecord);
        });
      } catch (err) {
        console.warn("[ScheduleService.getUserRuns] Admin fetch notice:", err);
      }
    } else if (db) {
      try {
        const q = query(
          collection(db, "schedule_runs"),
          where("userId", "==", userId),
          firestoreLimit(limitCount)
        );
        const snap = await getDocs(q);
        snap.forEach((d) => {
          list.push(d.data() as ScheduleRunExecutionRecord);
        });
      } catch (err) {
        console.warn("[ScheduleService.getUserRuns] Client fetch notice:", err);
      }
    }

    return list.sort((a, b) => b.executedAt - a.executedAt);
  }

  /**
   * Fetch recent execution runs for a specific schedule
   */
  public static async getScheduleRuns(scheduleId: string, limitCount = 10): Promise<ScheduleRunExecutionRecord[]> {
    const list: ScheduleRunExecutionRecord[] = [];

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("schedule_runs")
          .where("scheduleId", "==", scheduleId)
          .limit(limitCount)
          .get();

        snap.forEach((d) => {
          list.push(d.data() as ScheduleRunExecutionRecord);
        });
      } catch (err) {
        console.warn("[ScheduleService.getScheduleRuns] Admin fetch notice:", err);
      }
    } else if (db) {
      try {
        const q = query(
          collection(db, "schedule_runs"),
          where("scheduleId", "==", scheduleId),
          firestoreLimit(limitCount)
        );
        const snap = await getDocs(q);
        snap.forEach((d) => {
          list.push(d.data() as ScheduleRunExecutionRecord);
        });
      } catch (err) {
        console.warn("[ScheduleService.getScheduleRuns] Client fetch notice:", err);
      }
    }

    return list.sort((a, b) => b.executedAt - a.executedAt);
  }
}

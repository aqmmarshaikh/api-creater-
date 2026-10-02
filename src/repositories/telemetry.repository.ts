import { db } from "@/lib/firebase/client";
import { GeminiTelemetryRecord, TelemetryDailyAggregate } from "@/types/telemetry";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  increment,
} from "firebase/firestore";

export class TelemetryRepository {
  /**
   * Logs sanitized metadata-only telemetry record into Firestore
   */
  static async logTelemetry(record: GeminiTelemetryRecord): Promise<void> {
    try {
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          const adminDb = getAdminFirestore();
          const admin = await import("firebase-admin");
          const docId = record.id || `telem_${Math.random().toString(36).slice(2, 10)}`;
          await adminDb.collection("telemetryLogs").doc(docId).set({
            ...record,
            id: docId,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
          });
          return;
        }
      }

      if (!db) return;
      const ref = doc(collection(db, "telemetryLogs"));
      const payload = {
        ...record,
        id: ref.id,
        timestamp: serverTimestamp(),
      };
      await setDoc(ref, payload);
    } catch (err) {
      console.error("[TelemetryRepository.logTelemetry] Error:", err);
    }
  }

  /**
   * Atomically updates daily telemetry aggregate bucket for user
   */
  static async updateDailyAggregate(userId: string, record: GeminiTelemetryRecord): Promise<void> {
    if (!userId) return;
    try {
      const dateStr = new Date(record.startedAt || Date.now()).toISOString().split("T")[0]; // YYYY-MM-DD
      const docId = `${userId}_${dateStr}`;
      const isSuccess = record.success;
      const isRateLimit = record.statusCode === 429;
      const safeModel = (record.model || "gemini-3.5-flash").replace(/\./g, "_");
      const safeStatus = `status_${record.statusCode}`;
      const safeError = record.errorCategory ? `err_${record.errorCategory}` : null;

      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          const adminDb = getAdminFirestore();
          const admin = await import("firebase-admin");
          const updateData: Record<string, any> = {
            userId,
            date: dateStr,
            totalRequests: admin.firestore.FieldValue.increment(1),
            successful: admin.firestore.FieldValue.increment(isSuccess ? 1 : 0),
            failed: admin.firestore.FieldValue.increment(isSuccess ? 0 : 1),
            totalLatencyMs: admin.firestore.FieldValue.increment(record.latencyMs || 0),
            rateLimitEvents: admin.firestore.FieldValue.increment(isRateLimit ? 1 : 0),
            [`modelCounts.${safeModel}`]: admin.firestore.FieldValue.increment(1),
            [`statusCounts.${safeStatus}`]: admin.firestore.FieldValue.increment(1),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          };
          if (safeError) {
            updateData[`errorCounts.${safeError}`] = admin.firestore.FieldValue.increment(1);
          }
          await adminDb.collection("telemetryAggregates").doc(docId).set(updateData, { merge: true });
          return;
        }
      }

      if (!db) return;
      const ref = doc(db, "telemetryAggregates", docId);
      const updateData: Record<string, any> = {
        userId,
        date: dateStr,
        totalRequests: increment(1),
        successful: increment(isSuccess ? 1 : 0),
        failed: increment(isSuccess ? 0 : 1),
        totalLatencyMs: increment(record.latencyMs || 0),
        rateLimitEvents: increment(isRateLimit ? 1 : 0),
        [`modelCounts.${safeModel}`]: increment(1),
        [`statusCounts.${safeStatus}`]: increment(1),
        updatedAt: serverTimestamp(),
      };

      if (safeError) {
        updateData[`errorCounts.${safeError}`] = increment(1);
      }

      await setDoc(ref, updateData, { merge: true });
    } catch (err) {
      console.error("[TelemetryRepository.updateDailyAggregate] Error:", err);
    }
  }

  /**
   * Realtime subscription for user's recent telemetry logs
   */
  static subscribeUserTelemetry(
    userId: string,
    onLogsUpdate: (logs: GeminiTelemetryRecord[]) => void,
    onError?: (error: Error) => void,
    maxLimit: number = 50
  ): () => void {
    if (!db || !userId) return () => {};

    const parseTime = (t: any): number => {
      if (!t) return 0;
      if (typeof t === "number") return t;
      if (typeof t.toMillis === "function") return t.toMillis();
      if (typeof t.toDate === "function") return t.toDate().getTime();
      if (t.seconds) return t.seconds * 1000;
      const parsed = new Date(t).getTime();
      return isNaN(parsed) ? 0 : parsed;
    };

    try {
      // Query without composite index requirement so it immediately works across all environments
      const q = query(
        collection(db, "telemetryLogs"),
        where("userId", "==", userId),
        limit(maxLimit * 2)
      );

      return onSnapshot(
        q,
        (snap) => {
          const records: GeminiTelemetryRecord[] = [];
          snap.forEach((d) => {
            records.push({ ...d.data(), id: d.id } as GeminiTelemetryRecord);
          });
          // Sort newest first in memory
          records.sort((a, b) => parseTime(b.timestamp) - parseTime(a.timestamp));
          onLogsUpdate(records.slice(0, maxLimit));
        },
        (err) => {
          console.warn("[TelemetryRepository.subscribeUserTelemetry] onSnapshot notice:", err);
          if (onError) onError(err);
        }
      );
    } catch (err: any) {
      console.warn("[TelemetryRepository.subscribeUserTelemetry] Setup notice:", err);
      if (onError) onError(err);
      return () => {};
    }
  }

  /**
   * Realtime subscription for user's daily aggregated telemetry metrics
   */
  static subscribeUserAggregates(
    userId: string,
    onAggregatesUpdate: (aggregates: TelemetryDailyAggregate[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    if (!db || !userId) return () => {};

    try {
      const q = query(
        collection(db, "telemetryAggregates"),
        where("userId", "==", userId),
        limit(60)
      );

      return onSnapshot(
        q,
        (snap) => {
          const records: TelemetryDailyAggregate[] = [];
          snap.forEach((d) => {
            records.push({ ...d.data(), id: d.id } as TelemetryDailyAggregate);
          });
          records.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
          onAggregatesUpdate(records.slice(0, 30));
        },
        (err) => {
          console.warn("[TelemetryRepository.subscribeUserAggregates] onSnapshot notice:", err);
          if (onError) onError(err);
        }
      );
    } catch (err: any) {
      console.warn("[TelemetryRepository.subscribeUserAggregates] Setup notice:", err);
      if (onError) onError(err);
      return () => {};
    }
  }
}

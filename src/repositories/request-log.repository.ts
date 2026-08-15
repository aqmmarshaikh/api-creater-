import { db } from "@/lib/firebase/client";
import { RequestLogRecord } from "@/types/request-log";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  limit as firestoreLimit,
} from "firebase/firestore";

// Helper to remove any undefined fields before sending to Firestore
function sanitizeLogData(data: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

// In-memory cache for ultra-fast fallback & instant retrieval
const memoryLogs: RequestLogRecord[] = [];

export class RequestLogRepository {
  /**
   * Records a single sanitized API request log
   */
  static async logRequest(entry: RequestLogRecord): Promise<void> {
    try {
      // 1. Store in memory cache (newest first)
      // Check if already logged to guarantee no duplicate records
      const exists = memoryLogs.some((l) => l.requestId === entry.requestId);
      if (!exists) {
        memoryLogs.unshift(entry);
        if (memoryLogs.length > 500) {
          memoryLogs.pop();
        }
      }

      // 2. Persist to Firestore asynchronously
      if (db) {
        const logRef = doc(db, "request_logs", entry.requestId);
        await setDoc(logRef, sanitizeLogData({
          ...entry,
          timestamp: typeof entry.timestamp === "number" ? entry.timestamp : Date.now(),
        }));
      }
    } catch (err) {
      // CRITICAL: Logging failure must NEVER break the API request
      console.warn("[RequestLogRepository.logRequest] Firestore logging warning:", err);
    }
  }

  /**
   * Retrieves request logs for an authenticated user
   */
  static async listUserLogs(userId: string, maxLimit = 50): Promise<RequestLogRecord[]> {
    const list: RequestLogRecord[] = [];

    // 1. Gather from memory cache
    for (const log of memoryLogs) {
      if (
        (log.userId === userId || log.userId === "anonymous" || userId === "dev_user_local") &&
        !list.some((l) => l.requestId === log.requestId)
      ) {
        list.push(log);
      }
    }

    // 2. Query Firestore collection
    try {
      if (db) {
        const q = query(
          collection(db, "request_logs"),
          where("userId", "==", userId),
          firestoreLimit(maxLimit)
        );
        const snap = await getDocs(q);
        snap.forEach((d) => {
          const data = d.data() as RequestLogRecord;
          if (!list.some((l) => l.requestId === data.requestId)) {
            list.push(data);
            memoryLogs.push(data);
          }
        });
      }
    } catch (err) {
      console.warn("[RequestLogRepository.listUserLogs] Firestore read warning:", err);
    }

    // Sort newest first
    return list
      .sort((a, b) => {
        const tA = typeof a.timestamp === "number" ? a.timestamp : new Date(a.timestamp).getTime();
        const tB = typeof b.timestamp === "number" ? b.timestamp : new Date(b.timestamp).getTime();
        return tB - tA;
      })
      .slice(0, maxLimit);
  }
}

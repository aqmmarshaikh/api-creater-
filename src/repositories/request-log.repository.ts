import { db } from "@/lib/firebase/client";
import { RequestLogRecord } from "@/types/request-log";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  onSnapshot,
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
      let savedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            await adminDb.collection("request_logs").doc(entry.requestId).set(sanitizeLogData({
              ...entry,
              timestamp: typeof entry.timestamp === "number" ? entry.timestamp : Date.now(),
            }));
            savedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[RequestLogRepository.logRequest] Admin logging failed, falling back to client db:", adminErr);
          }
        }
      }

      if (!savedViaAdmin && db) {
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
      let fetchedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const snap = await adminDb.collection("request_logs")
              .where("userId", "==", userId)
              .limit(maxLimit)
              .get();
            snap.forEach((d) => {
              const data = d.data() as RequestLogRecord;
              if (!list.some((l) => l.requestId === data.requestId)) {
                list.push(data);
                memoryLogs.push(data);
              }
            });
            fetchedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[RequestLogRepository.listUserLogs] Admin query failed, falling back to client db:", adminErr);
          }
        }
      }

      if (!fetchedViaAdmin && db) {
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

  /**
   * Subscribes to real-time updates for user request logs using Firestore onSnapshot
   */
  static subscribeUserLogs(
    userId: string,
    onLogsUpdate: (logs: RequestLogRecord[]) => void,
    onError?: (error: Error) => void,
    maxLimit = 100
  ): () => void {
    // Deliver initial memory snapshot immediately for zero-delay display
    const initialList: RequestLogRecord[] = [];
    for (const log of memoryLogs) {
      if (
        (log.userId === userId || log.userId === "anonymous" || userId === "dev_user_local") &&
        !initialList.some((l) => l.requestId === log.requestId)
      ) {
        initialList.push(log);
      }
    }
    initialList.sort((a, b) => {
      const tA = typeof a.timestamp === "number" ? a.timestamp : new Date(a.timestamp).getTime();
      const tB = typeof b.timestamp === "number" ? b.timestamp : new Date(b.timestamp).getTime();
      return tB - tA;
    });

    if (initialList.length > 0) {
      onLogsUpdate(initialList.slice(0, maxLimit));
    }

    if (!db) {
      return () => {};
    }

    try {
      const q = query(
        collection(db, "request_logs"),
        where("userId", "==", userId),
        firestoreLimit(maxLimit)
      );

      const unsubscribe = onSnapshot(
        q,
        (snap) => {
          const liveList: RequestLogRecord[] = [];
          const snapIds = new Set<string>();
          snap.forEach((doc) => {
            const data = doc.data() as RequestLogRecord;
            liveList.push(data);
            snapIds.add(data.requestId);
            if (!memoryLogs.some((l) => l.requestId === data.requestId)) {
              memoryLogs.unshift(data);
            }
          });

          // Remove any deleted error entries from memory cache
          for (let i = memoryLogs.length - 1; i >= 0; i--) {
            if (!snapIds.has(memoryLogs[i].requestId) && (memoryLogs[i].statusCode >= 400 || memoryLogs[i].success === false)) {
              memoryLogs.splice(i, 1);
            }
          }

          // Merge any recent memory entries for local development
          for (const memLog of memoryLogs) {
            if (
              (memLog.userId === userId || memLog.userId === "anonymous" || userId === "dev_user_local") &&
              !liveList.some((l) => l.requestId === memLog.requestId)
            ) {
              liveList.push(memLog);
            }
          }

          liveList.sort((a, b) => {
            const tA = typeof a.timestamp === "number" ? a.timestamp : new Date(a.timestamp).getTime();
            const tB = typeof b.timestamp === "number" ? b.timestamp : new Date(b.timestamp).getTime();
            return tB - tA;
          });

          onLogsUpdate(liveList.slice(0, maxLimit));
        },
        (err) => {
          console.warn("[RequestLogRepository.subscribeUserLogs] onSnapshot warning:", err);
          if (onError) onError(err);
        }
      );

      return unsubscribe;
    } catch (err: any) {
      console.warn("[RequestLogRepository.subscribeUserLogs] Setup error:", err);
      if (onError) onError(err);
      return () => {};
    }
  }
}

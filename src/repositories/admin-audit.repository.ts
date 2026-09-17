import { db } from "@/lib/firebase/client";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { doc, setDoc } from "firebase/firestore";

export interface AdminAuditRecord {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  target?: string;
  metadata?: Record<string, any>;
  timestamp: number | Date;
}

export class AdminAuditRepository {
  /**
   * Records an administrative action in the adminAuditLogs collection
   */
  static async logAction(entry: Omit<AdminAuditRecord, "id">): Promise<void> {
    const logId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const record: AdminAuditRecord = {
      ...entry,
      id: logId,
      timestamp: Date.now(),
    };

    try {
      if (typeof window === "undefined") {
        const adminDb = getAdminFirestore();
        await adminDb.collection("adminAuditLogs").doc(logId).set(record);
      } else if (db) {
        await setDoc(doc(db, "adminAuditLogs", logId), record);
      }
    } catch (err) {
      console.warn("[AdminAuditRepository.logAction] Logging warning:", err);
    }
  }

  /**
   * Retrieves recent admin audit logs
   */
  static async listRecentLogs(limitCount = 50): Promise<AdminAuditRecord[]> {
    try {
      if (typeof window === "undefined") {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("adminAuditLogs")
          .orderBy("timestamp", "desc")
          .limit(limitCount)
          .get();

        return snap.docs.map((d) => d.data() as AdminAuditRecord);
      }
    } catch (err) {
      console.warn("[AdminAuditRepository.listRecentLogs] Read warning:", err);
    }
    return [];
  }
}

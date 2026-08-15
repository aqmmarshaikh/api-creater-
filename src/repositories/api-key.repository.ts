import { db } from "@/lib/firebase/client";
import { ApiKeyRecord, ApiSlotStats, CreateApiKeyInput, CreateApiKeyResult } from "@/types/api-key";
import { generateSecureApiKey, hashApiKey } from "@/lib/security/crypto";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  serverTimestamp,
  runTransaction,
} from "firebase/firestore";

// Helper to remove any undefined fields before sending to Firestore
function sanitizeFirestoreData<T extends Record<string, any>>(data: T): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

export class ApiKeyRepository {
  /**
   * Fast O(1) indexed lookup by SHA-256 hash for the Gateway
   */
  static async getByHash(keyHash: string): Promise<ApiKeyRecord | null> {
    try {
      const q = query(collection(db, "apiKeys"), where("keyHash", "==", keyHash));
      const snap = await getDocs(q);
      if (snap.empty) return null;
      const docData = snap.docs[0].data();
      return {
        ...docData,
        id: snap.docs[0].id,
      } as ApiKeyRecord;
    } catch (err) {
      console.error("[ApiKeyRepository.getByHash] Error:", err);
      return null;
    }
  }

  /**
   * Retrieves single API key by ID ensuring owner authorization
   */
  static async getById(keyId: string, userId?: string): Promise<ApiKeyRecord | null> {
    try {
      const ref = doc(db, "apiKeys", keyId);
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const data = snap.data() as ApiKeyRecord;
      if (userId && data.userId !== userId) return null;
      return { ...data, id: snap.id };
    } catch (err) {
      console.error("[ApiKeyRepository.getById] Error:", err);
      return null;
    }
  }

  /**
   * Lists all keys for an authenticated user with dynamic expiration evaluation
   */
  static async listByUser(userId: string): Promise<ApiKeyRecord[]> {
    try {
      const q = query(collection(db, "apiKeys"), where("userId", "==", userId));
      const snap = await getDocs(q);
      
      const records: ApiKeyRecord[] = [];
      const now = Date.now();

      snap.forEach((d) => {
        const item = { ...d.data(), id: d.id } as ApiKeyRecord;
        
        // Dynamically check expiration
        const expiresAtMs = typeof item.expiresAt === "object" && "seconds" in item.expiresAt
          ? (item.expiresAt as { seconds: number }).seconds * 1000
          : new Date(item.expiresAt).getTime();

        if (item.status === "active" && (now >= expiresAtMs || item.requestCount >= item.requestLimit)) {
          item.status = "expired";
        }
        records.push(item);
      });

      // Sort newest first
      return records.sort((a, b) => {
        const timeA = typeof a.createdAt === "object" && "seconds" in a.createdAt 
          ? (a.createdAt as { seconds: number }).seconds * 1000 
          : new Date(a.createdAt).getTime();
        const timeB = typeof b.createdAt === "object" && "seconds" in b.createdAt 
          ? (b.createdAt as { seconds: number }).seconds * 1000 
          : new Date(b.createdAt).getTime();
        return timeB - timeA;
      });
    } catch (err) {
      console.error("[ApiKeyRepository.listByUser] Error:", err);
      return [];
    }
  }

  /**
   * Calculates slot usage stats for user (max 5 active slots)
   */
  static async getSlotStats(userId: string): Promise<ApiSlotStats> {
    const keys = await this.listByUser(userId);
    const active = keys.filter((k) => k.status === "active");
    const expired = keys.filter((k) => k.status === "expired");
    const revoked = keys.filter((k) => k.status === "revoked");

    const usedSlots = active.length;
    const totalSlots = 5;

    return {
      usedSlots,
      totalSlots,
      availableSlots: Math.max(0, totalSlots - usedSlots),
      activeCount: active.length,
      expiredCount: expired.length,
      revokedCount: revoked.length,
    };
  }

  /**
   * Creates an API key ensuring the 5-slot constraint
   */
  static async createKey(userId: string, input: CreateApiKeyInput): Promise<CreateApiKeyResult> {
    // 1. Verify slots
    const stats = await this.getSlotStats(userId);
    if (stats.usedSlots >= 5) {
      throw new Error("You have reached your maximum limit of 5 active API slots.");
    }

    // 2. Generate secure key and SHA-256 hash
    const generated = generateSecureApiKey("TB_live_");
    const keyRef = doc(collection(db, "apiKeys"));
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // 3 days

    const record: ApiKeyRecord = {
      id: keyRef.id,
      userId,
      name: input.name.trim(),
      description: input.description?.trim() || "",
      type: input.type || "generic",
      websiteId: input.websiteId || null as any,
      snapshotId: input.snapshotId || null as any,
      keyPrefix: generated.keyPrefix,
      keyLastFour: generated.keyLastFour,
      keyHash: generated.keyHash,
      status: "active",
      permissions: input.permissions || ["generic.read"],
      requestCount: 0,
      requestLimit: 100, // Non-negotiable 100 request quota
      createdAt: now,
      updatedAt: now,
      expiresAt: expiresAt,
      lastUsedAt: null,
      revokedAt: null,
      disabledAt: null,
    };

    const payload = sanitizeFirestoreData({
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(keyRef, payload);

    return {
      apiKey: record,
      rawSecret: generated.rawSecret,
    };
  }

  /**
   * Revokes an API key permanently
   */
  static async revokeKey(keyId: string, userId: string): Promise<boolean> {
    const key = await this.getById(keyId, userId);
    if (!key) throw new Error("API key not found or unauthorized.");
    if (key.status === "revoked") return true;

    const ref = doc(db, "apiKeys", keyId);
    await updateDoc(ref, {
      status: "revoked",
      revokedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  }

  /**
   * Atomically verifies and reserves 1 request quota unit (Max 100)
   */
  static async incrementQuotaAtomic(keyId: string): Promise<{ success: boolean; count: number; limit: number; error?: string }> {
    const keyRef = doc(db, "apiKeys", keyId);

    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(keyRef);
        if (!snap.exists()) {
          return { success: false, count: 0, limit: 100, error: "INVALID_API_KEY" };
        }

        const data = snap.data() as ApiKeyRecord;
        const now = Date.now();
        const expiresAtMs = typeof data.expiresAt === "object" && "seconds" in data.expiresAt
          ? (data.expiresAt as { seconds: number }).seconds * 1000
          : new Date(data.expiresAt).getTime();

        if (data.status !== "active") {
          return { success: false, count: data.requestCount, limit: data.requestLimit, error: `API_${data.status.toUpperCase()}` };
        }

        if (now >= expiresAtMs) {
          tx.update(keyRef, { status: "expired", updatedAt: serverTimestamp() });
          return { success: false, count: data.requestCount, limit: data.requestLimit, error: "API_EXPIRED" };
        }

        if (data.requestCount >= data.requestLimit) {
          tx.update(keyRef, { status: "expired", updatedAt: serverTimestamp() });
          return { success: false, count: data.requestCount, limit: data.requestLimit, error: "API_QUOTA_EXCEEDED" };
        }

        const nextCount = data.requestCount + 1;
        const updates: Partial<ApiKeyRecord> = {
          requestCount: nextCount,
          lastUsedAt: new Date(),
        };

        if (nextCount >= data.requestLimit) {
          updates.status = "expired";
        }

        tx.update(keyRef, {
          ...updates,
          lastUsedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return { success: true, count: nextCount, limit: data.requestLimit };
      });
    } catch (err) {
      console.error("[ApiKeyRepository.incrementQuotaAtomic] Transaction error:", err);
      return { success: false, count: 0, limit: 100, error: "INTERNAL_ERROR" };
    }
  }
}

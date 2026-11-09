import { auth, db } from "@/lib/firebase/client";
import { ApiKeyRecord, ApiSlotStats, CreateApiKeyInput, CreateApiKeyResult } from "@/types/api-key";
import { generateSecureApiKey, hashApiKey } from "@/lib/security/crypto";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  runTransaction,
  onSnapshot,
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

// Helper to safely extract milliseconds from Firestore Timestamps, Dates, strings, or nulls
function parseTimestampMs(value: any, fallback: number = Date.now()): number {
  if (value === null || value === undefined) return fallback;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "object" && "seconds" in value) {
    return Number(value.seconds || 0) * 1000;
  }
  if (typeof value === "number") return value;
  const parsed = new Date(value).getTime();
  return isNaN(parsed) ? fallback : parsed;
}

export class ApiKeyRepository {
  /**
   * Fast O(1) indexed lookup by SHA-256 hash for the Gateway
   */
  static async getByHash(keyHash: string): Promise<ApiKeyRecord | null> {
    try {
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const snap = await adminDb.collection("apiKeys").where("keyHash", "==", keyHash).limit(1).get();
            if (!snap.empty) {
              const docSnap = snap.docs[0];
              const docData = docSnap.data();
              return { ...docData, id: docSnap.id } as ApiKeyRecord;
            }
            return null;
          } catch (adminErr) {
            console.warn("[ApiKeyRepository.getByHash] Admin lookup failed, trying client db:", adminErr);
          }
        }
      }

      if (db) {
        const q = query(collection(db, "apiKeys"), where("keyHash", "==", keyHash));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const docData = snap.docs[0].data();
          return { ...docData, id: snap.docs[0].id } as ApiKeyRecord;
        }
      }
      return null;
    } catch (err) {
      console.error("[ApiKeyRepository.getByHash] Error:", err);
      return null;
    }
  }

  /**
   * Fetches an API key document by ID ensuring user isolation
   */
  static async getById(keyId: string, userId: string): Promise<ApiKeyRecord | null> {
    try {
      const docRef = doc(db, "apiKeys", keyId);
      const snap = await getDoc(docRef);
      if (!snap.exists()) return null;

      const data = { ...snap.data(), id: snap.id } as ApiKeyRecord;
      if (data.userId !== userId) {
        return null; // Enforce owner isolation
      }

      // Check dynamic expiration
      const now = Date.now();
      const expiresAtMs = parseTimestampMs(data.expiresAt, now + 3 * 86400000);
      const isUnrestricted = isUnrestrictedAdminUser(userId) || isUnrestrictedAdminUser(data.userId);

      if (!isUnrestricted && data.status === "active" && (now >= expiresAtMs || data.requestCount >= data.requestLimit)) {
        data.status = "expired";
      }

      return data;
    } catch (err) {
      console.error("[ApiKeyRepository.getById] Error:", err);
      return null;
    }
  }

  /**
   * Lists all API keys belonging to a user (ordered by creation descending)
   */
  static async listByUser(userId: string): Promise<ApiKeyRecord[]> {
    try {
      let fetchedViaAdmin = false;
      const records: ApiKeyRecord[] = [];
      const now = Date.now();
      const isUnrestricted = isUnrestrictedAdminUser(userId);

      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const snap = await adminDb.collection("apiKeys").where("userId", "==", userId).get();
            snap.forEach((d) => {
              const item = { ...d.data(), id: d.id } as ApiKeyRecord;
              const expiresAtMs = parseTimestampMs(item.expiresAt, now + 3 * 86400000);

              if (!isUnrestricted && item.status === "active" && (now >= expiresAtMs || item.requestCount >= item.requestLimit)) {
                item.status = "expired";
              }
              records.push(item);
            });
            fetchedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[ApiKeyRepository.listByUser] Admin query failed, falling back to client db:", adminErr);
          }
        }
      }

      if (!fetchedViaAdmin && db) {
        const q = query(collection(db, "apiKeys"), where("userId", "==", userId));
        const snap = await getDocs(q);
        snap.forEach((d) => {
          const item = { ...d.data(), id: d.id } as ApiKeyRecord;
          const expiresAtMs = parseTimestampMs(item.expiresAt, now + 3 * 86400000);

          if (!isUnrestricted && item.status === "active" && (now >= expiresAtMs || item.requestCount >= item.requestLimit)) {
            item.status = "expired";
          }
          records.push(item);
        });
      }

      return records.sort((a, b) => {
        const timeA = parseTimestampMs(a.createdAt, now);
        const timeB = parseTimestampMs(b.createdAt, now);
        return timeB - timeA;
      });
    } catch (err) {
      console.error("[ApiKeyRepository.listByUser] Error:", err);
      return [];
    }
  }

  /**
   * Calculates slot usage stats for user (max 5 active slots for normal users, unlimited for super-admin)
   */
  static async getSlotStats(userId: string): Promise<ApiSlotStats> {
    const keys = await this.listByUser(userId);
    const active = keys.filter((k) => k.status === "active");
    const expired = keys.filter((k) => k.status === "expired");
    const revoked = keys.filter((k) => k.status === "revoked");

    const isUnrestricted = isUnrestrictedAdminUser(userId);
    const totalSlots = isUnrestricted ? 999 : 5;
    const usedSlots = active.length;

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
   * Subscribes to real-time changes to user API keys using Firestore onSnapshot
   */
  static subscribeUserKeys(
    userId: string,
    onKeysUpdate: (keys: ApiKeyRecord[], stats: ApiSlotStats) => void,
    onError?: (error: Error) => void
  ): () => void {
    if (!db) {
      if (onError) onError(new Error("Firestore database not initialized"));
      return () => {};
    }

    try {
      const q = query(collection(db, "apiKeys"), where("userId", "==", userId));
      const unsubscribe = onSnapshot(
        q,
        (snap) => {
          const records: ApiKeyRecord[] = [];
          const now = Date.now();
          const isUnrestricted = isUnrestrictedAdminUser(userId);

          snap.forEach((d) => {
            const item = { ...d.data(), id: d.id } as ApiKeyRecord;
            const expiresAtMs = parseTimestampMs(item.expiresAt, now + 3 * 86400000);

            if (!isUnrestricted && item.status === "active" && (now >= expiresAtMs || item.requestCount >= item.requestLimit)) {
              item.status = "expired";
            }
            records.push(item);
          });

          // Sort newest first
          records.sort((a, b) => {
            const timeA = parseTimestampMs(a.createdAt, now);
            const timeB = parseTimestampMs(b.createdAt, now);
            return timeB - timeA;
          });

          const active = records.filter((k) => k.status === "active");
          const expired = records.filter((k) => k.status === "expired");
          const revoked = records.filter((k) => k.status === "revoked");

          const totalSlots = isUnrestricted ? 999 : 5;
          const stats: ApiSlotStats = {
            usedSlots: active.length,
            totalSlots,
            availableSlots: Math.max(0, totalSlots - active.length),
            activeCount: active.length,
            expiredCount: expired.length,
            revokedCount: revoked.length,
          };

          onKeysUpdate(records, stats);
        },
        (err) => {
          console.warn("[ApiKeyRepository.subscribeUserKeys] onSnapshot warning:", err);
          if (onError) onError(err);
        }
      );

      return unsubscribe;
    } catch (err: any) {
      console.warn("[ApiKeyRepository.subscribeUserKeys] Setup error:", err);
      if (onError) onError(err);
      return () => {};
    }
  }

  /**
   * Subscribes to real-time changes to a single API key document
   */
  static subscribeKeyById(
    keyId: string,
    onKeyUpdate: (key: ApiKeyRecord | null) => void,
    onError?: (error: Error) => void
  ): () => void {
    if (!db) return () => {};

    try {
      const ref = doc(db, "apiKeys", keyId);
      const unsubscribe = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            onKeyUpdate(null);
            return;
          }
          const item = { ...snap.data(), id: snap.id } as ApiKeyRecord;
          const now = Date.now();
          const expiresAtMs = parseTimestampMs(item.expiresAt, now + 3 * 86400000);
          const isUnrestricted = isUnrestrictedAdminUser(item.userId);

          if (!isUnrestricted && item.status === "active" && (now >= expiresAtMs || item.requestCount >= item.requestLimit)) {
            item.status = "expired";
          }

          onKeyUpdate(item);
        },
        (err) => {
          console.warn("[ApiKeyRepository.subscribeKeyById] onSnapshot warning:", err);
          if (onError) onError(err);
        }
      );

      return unsubscribe;
    } catch (err: any) {
      console.warn("[ApiKeyRepository.subscribeKeyById] Setup error:", err);
      if (onError) onError(err);
      return () => {};
    }
  }

  /**
   * Creates an API key ensuring the 5-slot constraint
   */
  static async createKey(userId: string, input: CreateApiKeyInput): Promise<CreateApiKeyResult> {
    const isUnrestricted = isUnrestrictedAdminUser(userId);

    // 1. Verify slots (Standard users restricted to 5 slots, super-admin has unlimited)
    const stats = await this.getSlotStats(userId);
    if (!isUnrestricted && stats.usedSlots >= 5) {
      throw new Error("SLOTS_FULL: You have reached your maximum limit of 5 active API slots.");
    }

    // 2. Generate secure key and SHA-256 hash
    const generated = generateSecureApiKey("TB_live_");
    const now = new Date();
    // Super-admin keys do not expire (100-year validity) and have unlimited quota
    const expiresAt = isUnrestricted
      ? new Date(now.getTime() + 100 * 365 * 24 * 60 * 60 * 1000)
      : new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // 3 days for standard users
    const requestLimit = isUnrestricted ? 999999999 : 100;

    if (typeof window === "undefined") {
      const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
      if (hasAdminCredentials()) {
        try {
          const adminDb = getAdminFirestore();
          const keyRef = adminDb.collection("apiKeys").doc();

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
            requestLimit,
            createdAt: now,
            updatedAt: now,
            expiresAt,
            lastUsedAt: null,
            revokedAt: null,
            disabledAt: null,
          };

          await keyRef.set(sanitizeFirestoreData({
            ...record,
            createdAt: new Date(),
            updatedAt: new Date(),
          }));

          return {
            apiKey: record,
            rawSecret: generated.rawSecret,
          };
        } catch (adminErr: any) {
          console.warn("[ApiKeyRepository.createKey] Admin write failed:", adminErr);
          throw new Error(`ADMIN_WRITE_FAILED: ${adminErr?.message || "Failed to persist API key on server."}`);
        }
      } else {
        throw new Error("SERVER_CREDENTIALS_MISSING: Firebase Admin service account credentials are not configured on the server.");
      }
    }

    const keyRef = doc(collection(db, "apiKeys"));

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
      requestLimit,
      createdAt: now,
      updatedAt: now,
      expiresAt,
      lastUsedAt: null,
      revokedAt: null,
      disabledAt: null,
    };

    const payload = sanitizeFirestoreData({
      ...record,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await setDoc(keyRef, payload);

    return {
      apiKey: record,
      rawSecret: generated.rawSecret,
    };
  }

  /**
   * Revokes and deletes an API key permanently from database, cascading to linked website snapshots.
   */
  static async revokeKey(keyId: string, userId: string): Promise<boolean> {
    // 1. In browser environments, call the server route for authoritative, credentialed cascade deletion
    if (typeof window !== "undefined") {
      try {
        const token = await auth?.currentUser?.getIdToken();
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const res = await fetch(`/api/v1/apis?id=${encodeURIComponent(keyId)}&userId=${encodeURIComponent(userId)}`, {
          method: "DELETE",
          headers,
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success) {
            return true;
          }
        }
      } catch (fetchErr) {
        console.warn("[ApiKeyRepository.revokeKey] Server delete call notice, falling back to direct Firestore:", fetchErr);
      }
    }

    const key = await this.getById(keyId, userId);
    if (!key) throw new Error("API key not found or unauthorized.");

    const targetSnapshotIds = new Set<string>();
    if (key.snapshotId) targetSnapshotIds.add(key.snapshotId);
    if (key.websiteId && key.websiteId.startsWith("snap_")) targetSnapshotIds.add(key.websiteId);

    let deletedViaAdmin = false;
    if (typeof window === "undefined") {
      const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
      if (hasAdminCredentials()) {
        try {
          const adminDb = getAdminFirestore();

          // Find any snapshots linked via apiId or websiteId
          const snapByApi = await adminDb.collection("website_snapshots").where("apiId", "==", keyId).get();
          snapByApi.forEach((d) => targetSnapshotIds.add(d.id));

          if (key.websiteId) {
            const snapByWeb = await adminDb.collection("website_snapshots").where("websiteId", "==", key.websiteId).get();
            snapByWeb.forEach((d) => targetSnapshotIds.add(d.id));
          }

          await adminDb.collection("apiKeys").doc(keyId).delete();
          deletedViaAdmin = true;
        } catch (adminErr) {
          console.warn("[ApiKeyRepository.revokeKey] Admin delete failed, falling back to client db:", adminErr);
        }
      }
    }

    if (!deletedViaAdmin && db) {
      try {
        const qSnapByApi = query(collection(db, "website_snapshots"), where("apiId", "==", keyId));
        const apiSnaps = await getDocs(qSnapByApi);
        apiSnaps.forEach((d) => targetSnapshotIds.add(d.id));

        if (key.websiteId) {
          const qSnapByWeb = query(collection(db, "website_snapshots"), where("websiteId", "==", key.websiteId));
          const webSnaps = await getDocs(qSnapByWeb);
          webSnaps.forEach((d) => targetSnapshotIds.add(d.id));
        }
      } catch (qErr) {
        console.warn("[ApiKeyRepository.revokeKey] Client snapshot lookup notice:", qErr);
      }

      const ref = doc(db, "apiKeys", keyId);
      await deleteDoc(ref);
    }

    // Cascade delete any discovered snapshots
    for (const snapId of Array.from(targetSnapshotIds)) {
      try {
        await SnapshotDataService.deleteSnapshot(snapId, userId);
      } catch (e) {
        console.warn("[ApiKeyRepository.revokeKey] Snapshot cleanup warning:", e);
      }
    }

    return true;
  }

  /**
   * Atomically verifies and reserves 1 request quota unit (Max 100)
   */
  static async incrementQuotaAtomic(keyId: string): Promise<{ success: boolean; count: number; limit: number; error?: string }> {
    try {
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const keyRef = adminDb.collection("apiKeys").doc(keyId);

            return await adminDb.runTransaction(async (tx) => {
              const snap = await tx.get(keyRef);
              if (!snap.exists) {
                return { success: false, count: 0, limit: 100, error: "INVALID_API_KEY" };
              }

              const data = snap.data() as ApiKeyRecord;
              const now = Date.now();
              const expiresAtMs = parseTimestampMs(data.expiresAt, now + 3 * 86400000);
              const isUnrestricted = isUnrestrictedAdminUser(data.userId);

              if (data.status !== "active") {
                return { success: false, count: data.requestCount, limit: data.requestLimit, error: `API_${data.status.toUpperCase()}` };
              }

              // Standard users enforce 3-day expiration and 100-request limit
              if (!isUnrestricted) {
                if (now >= expiresAtMs) {
                  tx.update(keyRef, { status: "expired", updatedAt: new Date() });
                  return { success: false, count: data.requestCount, limit: data.requestLimit, error: "API_EXPIRED" };
                }

                if (data.requestCount >= data.requestLimit) {
                  tx.update(keyRef, { status: "expired", updatedAt: new Date() });
                  return { success: false, count: data.requestCount, limit: data.requestLimit, error: "API_QUOTA_EXCEEDED" };
                }
              }

              const nextCount = data.requestCount + 1;
              const updates: Record<string, any> = {
                requestCount: nextCount,
                lastUsedAt: new Date(),
                updatedAt: new Date(),
              };

              if (!isUnrestricted && nextCount >= data.requestLimit) {
                updates.status = "expired";
              }

              tx.update(keyRef, updates);

              return { success: true, count: nextCount, limit: data.requestLimit };
            });
          } catch (adminErr) {
            console.warn("[ApiKeyRepository.incrementQuotaAtomic] Admin transaction failed, falling back to client db:", adminErr);
          }
        }
      }

      const keyRef = doc(db, "apiKeys", keyId);
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(keyRef);
        if (!snap.exists()) {
          return { success: false, count: 0, limit: 100, error: "INVALID_API_KEY" };
        }

        const data = snap.data() as ApiKeyRecord;
        const now = Date.now();
        const expiresAtMs = parseTimestampMs(data.expiresAt, now + 3 * 86400000);
        const isUnrestricted = isUnrestrictedAdminUser(data.userId);

        if (data.status !== "active") {
          return { success: false, count: data.requestCount, limit: data.requestLimit, error: `API_${data.status.toUpperCase()}` };
        }

        // Standard users enforce 3-day expiration and 100-request limit
        if (!isUnrestricted) {
          if (now >= expiresAtMs) {
            tx.update(keyRef, { status: "expired", updatedAt: serverTimestamp() });
            return { success: false, count: data.requestCount, limit: data.requestLimit, error: "API_EXPIRED" };
          }

          if (data.requestCount >= data.requestLimit) {
            tx.update(keyRef, { status: "expired", updatedAt: serverTimestamp() });
            return { success: false, count: data.requestCount, limit: data.requestLimit, error: "API_QUOTA_EXCEEDED" };
          }
        }

        const nextCount = data.requestCount + 1;
        const updates: Partial<ApiKeyRecord> = {
          requestCount: nextCount,
          lastUsedAt: new Date(),
        };

        if (!isUnrestricted && nextCount >= data.requestLimit) {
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

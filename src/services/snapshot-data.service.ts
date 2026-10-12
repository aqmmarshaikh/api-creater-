import { db } from "@/lib/firebase/client";
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  limit as firestoreLimit,
} from "firebase/firestore";
import { WebsiteSnapshotRecord, PageSnapshotRecord } from "@/types/snapshot";
import { WebsiteKnowledgeDataset } from "@/types/ai";
import { AiAnalysisRepository } from "@/repositories/ai-analysis.repository";

// Deep sanitization to purge undefined values before Firestore writes
function sanitizePayload<T>(obj: T): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) {
    return obj.map(sanitizePayload);
  }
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

// In-memory cache for ultra-fast fallback & instant retrieval
const memorySnapshots = new Map<string, WebsiteSnapshotRecord>();
const memoryPages = new Map<string, PageSnapshotRecord[]>();

export class SnapshotDataService {
  /**
   * Save a completed snapshot and its pages to Firestore and memory cache.
   */
  static async saveSnapshot(snapshot: WebsiteSnapshotRecord, pages: PageSnapshotRecord[]): Promise<void> {
    memorySnapshots.set(snapshot.id, snapshot);
    memoryPages.set(snapshot.id, pages);

    try {
      let savedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            await adminDb.collection("website_snapshots").doc(snapshot.id).set(sanitizePayload(snapshot));
            for (const p of pages) {
              const docId = `${snapshot.id}_${p.pageId}`;
              await adminDb.collection("page_snapshots").doc(docId).set(sanitizePayload(p));
            }
            savedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[SnapshotDataService] Admin write failed, falling back to client SDK:", adminErr);
          }
        }
      }

      if (!savedViaAdmin && db) {
        await setDoc(doc(db, "website_snapshots", snapshot.id), sanitizePayload(snapshot));
        for (const p of pages) {
          const docId = `${snapshot.id}_${p.pageId}`;
          await setDoc(doc(db, "page_snapshots", docId), sanitizePayload(p));
        }
      }
    } catch (e) {
      console.warn("[SnapshotDataService] Firestore write failed; cached in-memory:", e);
    }
  }

  /**
   * Updates an existing snapshot record in Firestore
   */
  static async updateSnapshot(snapshotId: string, updates: Partial<WebsiteSnapshotRecord>): Promise<void> {
    if (memorySnapshots.has(snapshotId)) {
      const existing = memorySnapshots.get(snapshotId)!;
      memorySnapshots.set(snapshotId, { ...existing, ...updates });
    }

    try {
      let updatedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            await adminDb.collection("website_snapshots").doc(snapshotId).set(sanitizePayload(updates), { merge: true });
            updatedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[SnapshotDataService] Admin update failed, falling back to client SDK:", adminErr);
          }
        }
      }

      if (!updatedViaAdmin && db) {
        await setDoc(doc(db, "website_snapshots", snapshotId), sanitizePayload(updates), { merge: true });
      }
    } catch (e) {
      console.warn("[SnapshotDataService] Firestore updateSnapshot failed:", e);
    }
  }

  /**
   * List all website snapshots for a user.
   */
  static async listUserSnapshots(userId: string): Promise<WebsiteSnapshotRecord[]> {
    const list: WebsiteSnapshotRecord[] = [];

    try {
      let fetchedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const snaps = await adminDb.collection("website_snapshots").where("userId", "==", userId).limit(50).get();
            for (const d of snaps.docs) {
              const data = d.data() as WebsiteSnapshotRecord;
              list.push(data);
              memorySnapshots.set(data.id, data);
            }
            fetchedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[SnapshotDataService] Admin list failed, falling back to client SDK:", adminErr);
          }
        }
      }

      if (!fetchedViaAdmin && db) {
        const q = query(
          collection(db, "website_snapshots"),
          where("userId", "==", userId),
          firestoreLimit(50)
        );
        const snaps = await getDocs(q);
        for (const docSnap of snaps.docs) {
          const data = docSnap.data() as WebsiteSnapshotRecord;
          if (!list.some((s) => s.id === data.id)) {
            list.push(data);
            memorySnapshots.set(data.id, data);
          }
        }
      }
    } catch (e) {
      console.warn("[SnapshotDataService] Firestore list query failed; using memory snapshots:", e);
    }

    return list.sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
  }


  /**
   * Subscribes to real-time updates for user website snapshots using Firestore onSnapshot
   */
  static subscribeUserSnapshots(
    userId: string,
    onSnapshotsUpdate: (snapshots: WebsiteSnapshotRecord[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    // Deliver memory items immediately
    const list: WebsiteSnapshotRecord[] = [];
    for (const snap of Array.from(memorySnapshots.values())) {
      if (snap.userId === userId && !list.some((s) => s.id === snap.id)) {
        list.push(snap);
      }
    }
    list.sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
    if (list.length > 0) {
      onSnapshotsUpdate(list);
    }

    if (!db) return () => {};

    try {
      const q = query(
        collection(db, "website_snapshots"),
        where("userId", "==", userId),
        firestoreLimit(50)
      );

      const unsubscribe = onSnapshot(
        q,
        (snap) => {
          const liveList: WebsiteSnapshotRecord[] = [];
          const firestoreIds = new Set<string>();

          snap.forEach((d) => {
            const data = d.data() as WebsiteSnapshotRecord;
            liveList.push(data);
            firestoreIds.add(data.id);
            memorySnapshots.set(data.id, data);
          });

          // Purge deleted snapshots from memory cache so they never resurrect
          for (const [id, memSnap] of Array.from(memorySnapshots.entries())) {
            if (memSnap.userId === userId && !firestoreIds.has(id)) {
              memorySnapshots.delete(id);
            }
          }

          liveList.sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
          onSnapshotsUpdate(liveList);
        },
        (error) => {
          console.warn("[SnapshotDataService] Realtime listener error:", error);
          if (onError) onError(error);
        }
      );

      return unsubscribe;
    } catch (err: any) {
      console.warn("[SnapshotDataService] Failed to set up snapshot listener:", err);
      if (onError) onError(err);
      return () => {};
    }
  }

  /**
   * Subscribes to a single snapshot document
   */
  static subscribeSnapshotById(
    snapshotId: string,
    onUpdate: (snapshot: WebsiteSnapshotRecord | null) => void,
    onError?: (error: Error) => void
  ): () => void {
    if (memorySnapshots.has(snapshotId)) {
      onUpdate(memorySnapshots.get(snapshotId)!);
    }

    if (!db) return () => {};

    try {
      const ref = doc(db, "website_snapshots", snapshotId);
      const unsubscribe = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            onUpdate(null);
            return;
          }
          const data = snap.data() as WebsiteSnapshotRecord;
          memorySnapshots.set(snapshotId, data);
          onUpdate(data);
        },
        (error) => {
          console.warn("[SnapshotDataService] Single snapshot listener error:", error);
          if (onError) onError(error);
        }
      );

      return unsubscribe;
    } catch (err: any) {
      console.warn("[SnapshotDataService] Failed to set up single snapshot listener:", err);
      if (onError) onError(err);
      return () => {};
    }
  }

  /**
   * Fetch snapshot record bound to an API key.
   */
  static async getSnapshot(snapshotId: string): Promise<WebsiteSnapshotRecord | null> {
    if (!snapshotId) return null;

    try {
      let fetchedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const snap = await adminDb.collection("website_snapshots").doc(snapshotId).get();
            if (snap.exists) {
              const data = snap.data() as WebsiteSnapshotRecord;
              memorySnapshots.set(snapshotId, data);
              return data;
            }
            fetchedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[SnapshotDataService] Admin getSnapshot failed, falling back to client SDK:", adminErr);
          }
        }
      }

      if (!fetchedViaAdmin && db) {
        const snapRef = doc(db, "website_snapshots", snapshotId);
        const snap = await getDoc(snapRef);
        if (snap.exists()) {
          const data = snap.data() as WebsiteSnapshotRecord;
          memorySnapshots.set(snapshotId, data);
          return data;
        }
      }
    } catch (e) {
      console.warn("[SnapshotDataService] Firestore getSnapshot failed:", e);
    }

    if (memorySnapshots.has(snapshotId)) {
      return memorySnapshots.get(snapshotId)!;
    }

    return null;
  }

  /**
   * Fetch crawled pages for a snapshot with pagination.
   */
  static async getPages(snapshotId: string, limitCount = 50): Promise<PageSnapshotRecord[]> {
    if (!snapshotId) return [];

    try {
      let fetchedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const snaps = await adminDb.collection("page_snapshots")
              .where("snapshotId", "==", snapshotId)
              .limit(Math.min(limitCount, 500))
              .get();
            const pages = snaps.docs.map((d) => d.data() as PageSnapshotRecord);
            if (pages.length > 0) {
              memoryPages.set(snapshotId, pages);
              return pages;
            }
            fetchedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[SnapshotDataService] Admin getPages failed, falling back to client SDK:", adminErr);
          }
        }
      }

      if (!fetchedViaAdmin && db) {
        const q = query(
          collection(db, "page_snapshots"),
          where("snapshotId", "==", snapshotId),
          firestoreLimit(Math.min(limitCount, 500))
        );
        const snaps = await getDocs(q);
        const pages = snaps.docs.map((d) => d.data() as PageSnapshotRecord);
        if (pages.length > 0) {
          memoryPages.set(snapshotId, pages);
          return pages;
        }
      }
    } catch (e) {
      console.warn("[SnapshotDataService] Firestore getPages failed:", e);
    }

    if (memoryPages.has(snapshotId)) {
      return memoryPages.get(snapshotId)!.slice(0, limitCount);
    }

    return [];
  }

  /**
   * Fetch single page by pageId.
   */
  static async getPageById(snapshotId: string, pageId: string): Promise<PageSnapshotRecord | null> {
    const pages = await this.getPages(snapshotId, 100);
    return pages.find((p) => p.pageId === pageId) || null;
  }

  /**
   * Fetch AI knowledge dataset for a snapshot.
   */
  static async getKnowledgeDataset(snapshotId: string): Promise<WebsiteKnowledgeDataset | null> {
    const artifact = await AiAnalysisRepository.getArtifactBySnapshot(snapshotId);
    return artifact?.results || null;
  }

  /**
   * Delete a website snapshot and its associated page snapshots, AI data, and linked API keys permanently.
   */
  static async deleteSnapshot(snapshotId: string, userId: string): Promise<void> {
    memorySnapshots.delete(snapshotId);
    memoryPages.delete(snapshotId);
    AiAnalysisRepository.deleteBySnapshot(snapshotId);

    try {
      // 1. Retrieve snapshot metadata first to identify linked apiId & websiteId
      let linkedWebsiteId: string | undefined;
      let linkedApiId: string | undefined;

      const cached = memorySnapshots.get(snapshotId);
      if (cached) {
        linkedWebsiteId = cached.websiteId;
        linkedApiId = cached.apiId;
      }

      let deletedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();

            // Fetch snapshot doc if metadata not yet resolved
            if (!linkedWebsiteId || !linkedApiId) {
              const snapDoc = await adminDb.collection("website_snapshots").doc(snapshotId).get();
              if (snapDoc.exists) {
                const sData = snapDoc.data();
                linkedWebsiteId = linkedWebsiteId || sData?.websiteId;
                linkedApiId = linkedApiId || sData?.apiId;
              }
            }

            // A. Delete main snapshot doc
            await adminDb.collection("website_snapshots").doc(snapshotId).delete();

            // B. Delete page snapshots
            const pagesSnap = await adminDb.collection("page_snapshots").where("snapshotId", "==", snapshotId).get();
            if (!pagesSnap.empty) {
              const batch = adminDb.batch();
              pagesSnap.docs.forEach((d) => batch.delete(d.ref));
              await batch.commit();
            }

            // C. Delete AI artifacts & facts
            try {
              const aiSnap = await adminDb.collection("ai_analyses").where("snapshotId", "==", snapshotId).get();
              if (!aiSnap.empty) {
                const aiBatch = adminDb.batch();
                aiSnap.docs.forEach((d) => aiBatch.delete(d.ref));
                await aiBatch.commit();
              }
              const factsSnap = await adminDb.collection("knowledge_facts").where("snapshotId", "==", snapshotId).get();
              if (!factsSnap.empty) {
                const fBatch = adminDb.batch();
                factsSnap.docs.forEach((d) => fBatch.delete(d.ref));
                await fBatch.commit();
              }
            } catch (aiErr) {
              console.warn("[SnapshotDataService.deleteSnapshot] Admin AI cleanup notice:", aiErr);
            }

            // D. CASCADE DELETE API KEYS: Purge all keys linked to this snapshot
            const keyIdsToDelete = new Set<string>();
            if (linkedApiId) keyIdsToDelete.add(linkedApiId);

            const bySnap = await adminDb.collection("apiKeys").where("snapshotId", "==", snapshotId).get();
            bySnap.forEach((d) => keyIdsToDelete.add(d.id));

            if (linkedWebsiteId) {
              const byWeb = await adminDb.collection("apiKeys").where("websiteId", "==", linkedWebsiteId).get();
              byWeb.forEach((d) => keyIdsToDelete.add(d.id));
            }
            const byWebSnapshotId = await adminDb.collection("apiKeys").where("websiteId", "==", snapshotId).get();
            byWebSnapshotId.forEach((d) => keyIdsToDelete.add(d.id));

            for (const kId of Array.from(keyIdsToDelete)) {
              await adminDb.collection("apiKeys").doc(kId).delete().catch(() => {});
            }

            deletedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[SnapshotDataService] Admin deleteSnapshot failed, falling back to client SDK:", adminErr);
          }
        }
      }

      if (!deletedViaAdmin && db) {
        // Fetch snapshot doc if needed on client
        if (!linkedWebsiteId || !linkedApiId) {
          try {
            const snapDoc = await getDoc(doc(db, "website_snapshots", snapshotId));
            if (snapDoc.exists()) {
              const sData = snapDoc.data();
              linkedWebsiteId = linkedWebsiteId || sData?.websiteId;
              linkedApiId = linkedApiId || sData?.apiId;
            }
          } catch (e) {
            console.warn("[SnapshotDataService.deleteSnapshot] Client metadata lookup notice:", e);
          }
        }

        // 1. Delete main snapshot doc
        const snapRef = doc(db, "website_snapshots", snapshotId);
        await deleteDoc(snapRef).catch(() => {});

        // 2. Delete page snapshots docs
        try {
          const q = query(
            collection(db, "page_snapshots"),
            where("snapshotId", "==", snapshotId)
          );
          const pagesSnap = await getDocs(q);
          for (const pageDoc of pagesSnap.docs) {
            await deleteDoc(pageDoc.ref).catch(() => {});
          }
        } catch (pErr) {
          console.warn("[SnapshotDataService.deleteSnapshot] Client page snapshots delete notice:", pErr);
        }

        // 3. CASCADE DELETE API KEYS on client
        try {
          const keyIdsToDelete = new Set<string>();
          if (linkedApiId) keyIdsToDelete.add(linkedApiId);

          const qKeysSnap = query(collection(db, "apiKeys"), where("snapshotId", "==", snapshotId));
          const snapKeys = await getDocs(qKeysSnap);
          snapKeys.forEach((d) => keyIdsToDelete.add(d.id));

          if (linkedWebsiteId) {
            const qKeysWeb = query(collection(db, "apiKeys"), where("websiteId", "==", linkedWebsiteId));
            const webKeys = await getDocs(qKeysWeb);
            webKeys.forEach((d) => keyIdsToDelete.add(d.id));
          }

          const qKeysWebSnap = query(collection(db, "apiKeys"), where("websiteId", "==", snapshotId));
          const webSnapKeys = await getDocs(qKeysWebSnap);
          webSnapKeys.forEach((d) => keyIdsToDelete.add(d.id));

          for (const kId of Array.from(keyIdsToDelete)) {
            await deleteDoc(doc(db, "apiKeys", kId)).catch(() => {});
          }
        } catch (kErr) {
          console.warn("[SnapshotDataService.deleteSnapshot] Client apiKeys delete notice:", kErr);
        }
      }
    } catch (e) {
      console.warn("[SnapshotDataService] Firestore deleteSnapshot error:", e);
    }
  }
}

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
      if (db) {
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
   * List all website snapshots for a user.
   */
  static async listUserSnapshots(userId: string): Promise<WebsiteSnapshotRecord[]> {
    const list: WebsiteSnapshotRecord[] = [];

    // Check memory store
    for (const snap of Array.from(memorySnapshots.values())) {
      if (snap.userId === userId && !list.some((s) => s.id === snap.id)) {
        list.push(snap);
      }
    }

    try {
      if (db) {
        const q = query(
          collection(db, "website_snapshots"),
          where("userId", "==", userId),
          firestoreLimit(50)
        );
        const snaps = await getDocs(q);
        for (const doc of snaps.docs) {
          const data = doc.data() as WebsiteSnapshotRecord;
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
          snap.forEach((d) => {
            const data = d.data() as WebsiteSnapshotRecord;
            liveList.push(data);
            memorySnapshots.set(data.id, data);
          });

          // Merge any recent memory snapshots
          for (const memSnap of Array.from(memorySnapshots.values())) {
            if (memSnap.userId === userId && !liveList.some((s) => s.id === memSnap.id)) {
              liveList.push(memSnap);
            }
          }

          liveList.sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
          onSnapshotsUpdate(liveList);
        },
        (err) => {
          console.warn("[SnapshotDataService.subscribeUserSnapshots] onSnapshot warning:", err);
          if (onError) onError(err);
        }
      );

      return unsubscribe;
    } catch (err: any) {
      console.warn("[SnapshotDataService.subscribeUserSnapshots] Setup error:", err);
      if (onError) onError(err);
      return () => {};
    }
  }

  /**
   * Fetch snapshot record bound to an API key.
   */
  static async getSnapshot(snapshotId: string): Promise<WebsiteSnapshotRecord | null> {
    if (!snapshotId) return null;

    if (memorySnapshots.has(snapshotId)) {
      return memorySnapshots.get(snapshotId)!;
    }

    try {
      if (db) {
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

    return null;
  }

  /**
   * Fetch crawled pages for a snapshot with pagination.
   */
  static async getPages(snapshotId: string, limitCount = 50): Promise<PageSnapshotRecord[]> {
    if (!snapshotId) return [];

    if (memoryPages.has(snapshotId)) {
      return memoryPages.get(snapshotId)!.slice(0, limitCount);
    }

    try {
      if (db) {
        const q = query(
          collection(db, "page_snapshots"),
          where("snapshotId", "==", snapshotId),
          firestoreLimit(Math.min(limitCount, 100))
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
   * Delete a website snapshot and its associated page snapshots permanently.
   */
  static async deleteSnapshot(snapshotId: string, userId: string): Promise<void> {
    memorySnapshots.delete(snapshotId);
    memoryPages.delete(snapshotId);

    try {
      if (db) {
        // 1. Delete main snapshot doc
        const snapRef = doc(db, "website_snapshots", snapshotId);
        await deleteDoc(snapRef);

        // 2. Delete page snapshots docs
        const q = query(
          collection(db, "page_snapshots"),
          where("snapshotId", "==", snapshotId)
        );
        const pagesSnap = await getDocs(q);
        for (const pageDoc of pagesSnap.docs) {
          await deleteDoc(pageDoc.ref);
        }
      }
    } catch (e) {
      console.warn("[SnapshotDataService] Firestore deleteSnapshot error:", e);
    }
  }
}

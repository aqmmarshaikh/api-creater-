import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminFirestore, hasAdminCredentials } from "@/lib/firebase/admin";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { ApiKeyRepository } from "@/repositories/api-key.repository";
import { db } from "@/lib/firebase/client";
import { doc, getDoc, deleteDoc, collection, query, where, getDocs } from "firebase/firestore";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/apis?userId=<uid>
 * Returns all API keys belonging to a user.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "userId parameter is required." },
        { status: 400 }
      );
    }

    // Verify caller identity if bearer token provided
    const authHeader = request.headers.get("authorization") || "";
    let callerUid: string | null = null;
    let isCallerAdmin = false;

    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7).trim();
      if (token) {
        try {
          const adminAuth = getAdminAuth();
          const decoded = await adminAuth.verifyIdToken(token, true);
          callerUid = decoded.uid;
          isCallerAdmin = decoded.role === "admin" || decoded.admin === true;
        } catch {
          return NextResponse.json(
            { success: false, error: "Invalid or expired authorization token." },
            { status: 401 }
          );
        }
      }
    }

    if (callerUid && callerUid !== userId && !isCallerAdmin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Access to requested user API keys is prohibited." },
        { status: 403 }
      );
    }

    const keys = await ApiKeyRepository.listByUser(userId);
    return NextResponse.json({
      success: true,
      data: keys,
    });
  } catch (err: any) {
    console.error("[GET /api/v1/apis] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to retrieve API keys." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/v1/apis?id=<keyId>&userId=<uid>
 * Authoritatively deletes an API key and cascade deletes any associated website snapshots,
 * pages, and AI artifacts.
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const keyId = searchParams.get("id");
    const userId = searchParams.get("userId");

    if (!keyId || !userId) {
      return NextResponse.json(
        { success: false, error: "id and userId query parameters are required." },
        { status: 400 }
      );
    }

    // Verify caller identity if bearer token provided
    const authHeader = request.headers.get("authorization") || "";
    let callerUid: string | null = null;
    let isCallerAdmin = false;

    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7).trim();
      if (token) {
        try {
          const adminAuth = getAdminAuth();
          const decoded = await adminAuth.verifyIdToken(token, true);
          callerUid = decoded.uid;
          isCallerAdmin = decoded.role === "admin" || decoded.admin === true;
        } catch {
          return NextResponse.json(
            { success: false, error: "Invalid or expired authorization token." },
            { status: 401 }
          );
        }
      }
    }

    if (callerUid && callerUid !== userId && !isCallerAdmin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Caller cannot delete another user's API key." },
        { status: 403 }
      );
    }

    let keyData: any = null;
    let found = false;

    // 1. Authoritative verification via Admin Firestore
    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const keyDoc = await adminDb.collection("apiKeys").doc(keyId).get();
        if (keyDoc.exists) {
          found = true;
          keyData = { ...keyDoc.data(), id: keyDoc.id };
        }
      } catch (adminErr) {
        console.warn("[DELETE /api/v1/apis] Admin lookup notice:", adminErr);
      }
    }

    // 2. Client fallback verification
    if (!found && db) {
      try {
        const keyDoc = await getDoc(doc(db, "apiKeys", keyId));
        if (keyDoc.exists()) {
          found = true;
          keyData = { ...keyDoc.data(), id: keyDoc.id };
        }
      } catch (clientErr) {
        console.warn("[DELETE /api/v1/apis] Client lookup notice:", clientErr);
      }
    }

    if (found && keyData && keyData.userId && keyData.userId !== userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: API key does not belong to this user." },
        { status: 403 }
      );
    }

    // 3. Collect all linked snapshot IDs to cascade delete
    const targetSnapshotIds = new Set<string>();
    if (keyData?.snapshotId) targetSnapshotIds.add(keyData.snapshotId);
    if (keyData?.websiteId) {
      if (keyData.websiteId.startsWith("snap_")) {
        targetSnapshotIds.add(keyData.websiteId);
      }
    }

    // Search for any website snapshot document pointing to this key
    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snapByApiId = await adminDb.collection("website_snapshots").where("apiId", "==", keyId).get();
        snapByApiId.forEach((d) => targetSnapshotIds.add(d.id));

        if (keyData?.websiteId) {
          const snapByWebId = await adminDb.collection("website_snapshots").where("websiteId", "==", keyData.websiteId).get();
          snapByWebId.forEach((d) => targetSnapshotIds.add(d.id));
        }
      } catch (e) {
        console.warn("[DELETE /api/v1/apis] Admin snapshot lookup notice:", e);
      }
    } else if (db) {
      try {
        const qApi = query(collection(db, "website_snapshots"), where("apiId", "==", keyId));
        const apiSnaps = await getDocs(qApi);
        apiSnaps.forEach((d) => targetSnapshotIds.add(d.id));

        if (keyData?.websiteId) {
          const qWeb = query(collection(db, "website_snapshots"), where("websiteId", "==", keyData.websiteId));
          const webSnaps = await getDocs(qWeb);
          webSnaps.forEach((d) => targetSnapshotIds.add(d.id));
        }
      } catch (e) {
        console.warn("[DELETE /api/v1/apis] Client snapshot lookup notice:", e);
      }
    }

    // 4. Cascade delete all linked snapshots and their children
    for (const snapId of Array.from(targetSnapshotIds)) {
      try {
        await SnapshotDataService.deleteSnapshot(snapId, userId);
      } catch (snapErr) {
        console.warn(`[DELETE /api/v1/apis] Snapshot ${snapId} deletion notice:`, snapErr);
      }
    }

    // 5. Delete the API key document itself
    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("apiKeys").doc(keyId).delete();
      } catch (adminDelErr) {
        console.warn("[DELETE /api/v1/apis] Admin key delete notice:", adminDelErr);
      }
    } else if (db) {
      try {
        await deleteDoc(doc(db, "apiKeys", keyId));
      } catch (clientDelErr) {
        console.warn("[DELETE /api/v1/apis] Client key delete notice:", clientDelErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: "API key and associated website snapshot deleted successfully.",
    });
  } catch (err: any) {
    console.error("[DELETE /api/v1/apis] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete API key." },
      { status: 500 }
    );
  }
}

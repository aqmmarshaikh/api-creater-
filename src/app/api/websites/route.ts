import { NextRequest, NextResponse } from "next/server";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { getAdminFirestore, hasAdminCredentials } from "@/lib/firebase/admin";
import { db } from "@/lib/firebase/client";
import { doc, getDoc } from "firebase/firestore";

export const dynamic = "force-dynamic";

/**
 * GET /api/websites?userId=<uid>
 * Returns all website intelligence snapshots for a specific user.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const snapshotId = searchParams.get("snapshotId");

    if (snapshotId) {
      const snapshot = await SnapshotDataService.getSnapshot(snapshotId);
      if (!snapshot) {
        return NextResponse.json(
          { success: false, error: "Snapshot not found." },
          { status: 404 }
        );
      }
      const pages = await SnapshotDataService.getPages(snapshotId, 50);
      return NextResponse.json({
        success: true,
        data: { snapshot, pages },
      });
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "userId or snapshotId query parameter is required." },
        { status: 400 }
      );
    }

    const snapshots = await SnapshotDataService.listUserSnapshots(userId);

    return NextResponse.json({
      success: true,
      data: snapshots,
    });
  } catch (err: any) {
    console.error("[GET /api/websites] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to retrieve website snapshots." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/websites?id=<snapshotId>&userId=<uid>
 * Permanently removes a snapshot and all associated page snapshots.
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const userId = searchParams.get("userId");

    if (!id || !userId) {
      return NextResponse.json(
        { success: false, error: "id and userId query parameters are required." },
        { status: 400 }
      );
    }

    // Verify snapshot ownership before deleting
    let snapOwner: string | null = null;
    let found = false;

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snapDoc = await adminDb.collection("website_snapshots").doc(id).get();
        if (snapDoc.exists) {
          found = true;
          snapOwner = snapDoc.data()?.userId;
        }
      } catch (adminErr) {
        console.warn("[DELETE /api/websites] Admin verification check failed:", adminErr);
      }
    }

    if (!found) {
      try {
        if (db) {
          const snapDoc = await getDoc(doc(db, "website_snapshots", id));
          if (snapDoc.exists()) {
            found = true;
            snapOwner = snapDoc.data()?.userId;
          }
        }
      } catch (clientErr) {
        console.warn("[DELETE /api/websites] Client verification check failed:", clientErr);
      }
    }

    // If still not found from DB, check in-memory cache
    if (!found) {
      const cached = await SnapshotDataService.getSnapshot(id);
      if (cached) {
        found = true;
        snapOwner = cached.userId;
      }
    }

    if (found && snapOwner && snapOwner !== userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Snapshot does not belong to this user." },
        { status: 403 }
      );
    }

    await SnapshotDataService.deleteSnapshot(id, userId);

    return NextResponse.json({
      success: true,
      message: "Snapshot and associated pages deleted successfully.",
    });
  } catch (err: any) {
    console.error("[DELETE /api/websites] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete snapshot." },
      { status: 500 }
    );
  }
}


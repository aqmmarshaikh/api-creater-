import { NextRequest, NextResponse } from "next/server";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { getAdminFirestore } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/websites?userId=<uid>
 * Returns all website intelligence snapshots for a specific user from Firestore using Admin SDK.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "userId query parameter is required." },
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
 * Permanently removes a snapshot and all associated page snapshots from Firestore using Admin SDK.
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
    const adminDb = getAdminFirestore();
    const snapDoc = await adminDb.collection("website_snapshots").doc(id).get();

    if (snapDoc.exists) {
      const snapData = snapDoc.data();
      if (snapData?.userId !== userId) {
        return NextResponse.json(
          { success: false, error: "Unauthorized: Snapshot does not belong to this user." },
          { status: 403 }
        );
      }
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

import { NextRequest, NextResponse } from "next/server";
import { AdminAuthService } from "@/services/admin-auth.service";
import { AdminDataService } from "@/services/admin-data.service";
import { AdminAuditRepository } from "@/repositories/admin-audit.repository";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { userId: string } }
) {
  const auth = await AdminAuthService.verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: { message: auth.error } },
      { status: auth.status || 403 }
    );
  }

  const userId = params.userId;
  if (!userId) {
    return NextResponse.json(
      { success: false, error: { message: "User ID required." } },
      { status: 400 }
    );
  }

  try {
    const detail = await AdminDataService.getUserDetail(userId);
    if (!detail) {
      return NextResponse.json(
        { success: false, error: { message: "User not found." } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: detail,
    });
  } catch (err: any) {
    console.error(`[GET /api/admin/users/${userId}] Error:`, err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to load user details." } },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { userId: string } }
) {
  const auth = await AdminAuthService.verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: { message: auth.error } },
      { status: auth.status || 403 }
    );
  }

  const userId = params.userId;
  if (!userId || userId.length > 128) {
    return NextResponse.json(
      { success: false, error: { message: "Invalid user ID." } },
      { status: 400 }
    );
  }

  try {
    const body = await req.json();
    const { status, role, governance, action } = body;

    if (governance) {
      if (typeof governance.dailyCloneLimit === "number" && (governance.dailyCloneLimit < -1 || governance.dailyCloneLimit > 10000)) {
        return NextResponse.json(
          { success: false, error: { message: "dailyCloneLimit must be between -1 and 10,000." } },
          { status: 400 }
        );
      }
      if (typeof governance.maxApiKeySlots === "number" && (governance.maxApiKeySlots < 1 || governance.maxApiKeySlots > 100)) {
        return NextResponse.json(
          { success: false, error: { message: "maxApiKeySlots must be between 1 and 100." } },
          { status: 400 }
        );
      }
    }

    // 1. Force Logout Everywhere (Revoke All Refresh Tokens)
    if (action === "REVOKE_SESSIONS") {
      await AdminDataService.revokeUserSessions(userId);

      await AdminAuditRepository.logAction({
        adminUid: auth.uid || "admin",
        adminEmail: auth.email || "admin@techyboy.dev",
        action: "REVOKE_ALL_SESSIONS",
        target: userId,
        metadata: { timestamp: Date.now() },
        timestamp: Date.now(),
      });

      return NextResponse.json({
        success: true,
        message: "All user refresh tokens and active sessions have been revoked.",
      });
    }

    // 2. Update Status, Role, and Governance
    await AdminDataService.updateUserStatus(userId, { status, role, governance });

    await AdminAuditRepository.logAction({
      adminUid: auth.uid || "admin",
      adminEmail: auth.email || "admin@techyboy.dev",
      action: governance ? "UPDATE_USER_GOVERNANCE" : "UPDATE_USER_STATUS",
      target: userId,
      metadata: { status, role, governance },
      timestamp: Date.now(),
    });

    return NextResponse.json({
      success: true,
      message: "User profile and governance updated successfully.",
    });
  } catch (err: any) {
    console.error(`[PATCH /api/admin/users/${userId}] Error:`, err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to update user." } },
      { status: 500 }
    );
  }
}

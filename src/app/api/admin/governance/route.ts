import { NextRequest, NextResponse } from "next/server";
import { AdminAuthService } from "@/services/admin-auth.service";
import { AdminDataService } from "@/services/admin-data.service";
import { AdminAuditRepository } from "@/repositories/admin-audit.repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await AdminAuthService.verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: { message: auth.error } },
      { status: auth.status || 403 }
    );
  }

  try {
    const [systemFlags, recentAuditLogs] = await Promise.all([
      AdminDataService.getGlobalSystemFlags(),
      AdminAuditRepository.listRecentLogs(50),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        systemFlags,
        recentAuditLogs,
      },
    });
  } catch (err: any) {
    console.error("[GET /api/admin/governance] Error:", err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to load governance data." } },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await AdminAuthService.verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: { message: auth.error } },
      { status: auth.status || 403 }
    );
  }

  try {
    const body = await req.json();
    const { flags } = body;

    if (!flags || typeof flags !== "object") {
      return NextResponse.json(
        { success: false, error: { message: "System flags payload is required." } },
        { status: 400 }
      );
    }

    const updated = await AdminDataService.updateGlobalSystemFlags(flags, auth.email);

    await AdminAuditRepository.logAction({
      adminUid: auth.uid || "admin",
      adminEmail: auth.email || "admin@techyboy.dev",
      action: "UPDATE_GLOBAL_FLAGS",
      target: "system_settings/global_flags",
      metadata: flags,
      timestamp: Date.now(),
    });

    return NextResponse.json({
      success: true,
      message: "Global platform settings updated successfully.",
      data: updated,
    });
  } catch (err: any) {
    console.error("[POST /api/admin/governance] Error:", err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to update governance flags." } },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { AdminAuthService } from "@/services/admin-auth.service";
import { AdminDataService } from "@/services/admin-data.service";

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
    const alerts = await AdminDataService.getAlerts();
    return NextResponse.json({
      success: true,
      data: alerts,
    });
  } catch (err: any) {
    console.error("[GET /api/admin/alerts] Error:", err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to load alerts." } },
      { status: 500 }
    );
  }
}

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
    const intelligence = await AdminDataService.getApiIntelligence();
    return NextResponse.json({
      success: true,
      data: intelligence,
    });
  } catch (err: any) {
    console.error("[GET /api/admin/api-intelligence] Error:", err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to load API intelligence." } },
      { status: 500 }
    );
  }
}

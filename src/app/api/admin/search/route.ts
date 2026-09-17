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

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";

  try {
    const results = await AdminDataService.globalSearch(q);
    return NextResponse.json({
      success: true,
      data: results,
    });
  } catch (err: any) {
    console.error("[GET /api/admin/search] Error:", err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to execute search." } },
      { status: 500 }
    );
  }
}

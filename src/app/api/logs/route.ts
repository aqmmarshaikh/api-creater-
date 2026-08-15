import { NextRequest, NextResponse } from "next/server";
import { RequestLogService } from "@/services/request-log.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get("userId") || "dev_user_local";
    const limitCount = parseInt(searchParams.get("limit") || "50", 10);

    const logs = await RequestLogService.listUserLogs(userId, limitCount);

    return NextResponse.json({
      success: true,
      data: {
        logs,
        total: logs.length,
      },
    });
  } catch (err: any) {
    console.error("[GET /api/logs] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch request logs." },
      { status: 500 }
    );
  }
}

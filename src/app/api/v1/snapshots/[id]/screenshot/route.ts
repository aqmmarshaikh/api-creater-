import { NextRequest, NextResponse } from "next/server";
import { VisualArchiveService } from "@/services/visual-archive.service";
import { GatewayService } from "@/services/gateway.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/v1/snapshots/[id]/screenshot
 * Retrieve visual screenshot archive for a snapshot
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const snapshotId = params.id;
  const requestId = `scr_${Date.now()}`;
  const { searchParams } = new URL(request.url);
  const pageUrl = searchParams.get("pageUrl") || undefined;
  const pageId = searchParams.get("pageId") || undefined;

  try {
    const visual = await VisualArchiveService.getSnapshotVisual(snapshotId, pageUrl, pageId);

    if (!visual) {
      return NextResponse.json(
        {
          success: true,
          data: null,
          message: `No visual archive found for snapshot '${snapshotId}'. Ready to capture.`,
          meta: { requestId },
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      success: true,
      data: visual,
      meta: { requestId },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: true,
        data: null,
        message: "No visual archive found for snapshot.",
        meta: { requestId },
      },
      { status: 200 }
    );
  }
}

/**
 * POST /api/v1/snapshots/[id]/screenshot
 * Capture a live full-page 4K screenshot and upload to Cloudinary CDN
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const snapshotId = params.id;
  const requestId = `scr_${Date.now()}`;
  let userId = "anonymous";

  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");
  if (apiKeyHeader && apiKeyHeader.startsWith("TB_live_")) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    userId = auth.context.user?.uid || auth.context.apiKey.userId;
  } else {
    const { searchParams } = new URL(request.url);
    userId = searchParams.get("userId") || "dashboard_user";
  }

  try {
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      // Body is optional
    }

    if (body.userId) {
      userId = body.userId;
    }

    const pageUrl = body.pageUrl || undefined;
    const pageId = body.pageId || undefined;

    const visualRecord = await VisualArchiveService.captureSnapshotVisuals(snapshotId, userId, {
      quality: body.quality || "4k",
      format: body.format || "png",
      fullPage: body.fullPage !== false,
      generatePdf: body.generatePdf === true,
      waitForTimeoutMs: Math.min(Math.max(500, Number(body.waitForTimeoutMs) || 1500), 10000),
      pageUrl,
      pageId,
    });

    return NextResponse.json({
      success: true,
      message: "Full-page screenshot captured successfully.",
      data: visualRecord,
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SCREENSHOT_CAPTURE_FAILED",
          message: err?.message || "Failed to capture visual screenshot.",
        },
        meta: { requestId },
      },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDiffService } from "@/services/snapshot-diff.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");

  let requestId = `diff_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // If calling via API Key, verify via Gateway
  if (apiKeyHeader) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    requestId = auth.context.requestId;
  }

  const { searchParams } = new URL(request.url);
  const oldSnapshotId = searchParams.get("oldSnapshotId") || searchParams.get("old");
  const newSnapshotId = searchParams.get("newSnapshotId") || searchParams.get("new");
  const generateAiSummary = searchParams.get("ai") === "true";

  if (!oldSnapshotId || !newSnapshotId) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "MISSING_PARAMETERS",
          message: "Both 'oldSnapshotId' and 'newSnapshotId' query parameters are required.",
        },
        meta: { requestId },
      },
      { status: 400 }
    );
  }

  try {
    const report = await SnapshotDiffService.compareSnapshots(oldSnapshotId, newSnapshotId, {
      generateAiSummary,
    });

    return NextResponse.json(
      {
        success: true,
        data: report,
        meta: {
          requestId,
          timestamp: Date.now(),
        },
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("[GET /api/v1/snapshots/diff] Diff computation error:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DIFF_FAILED",
          message: err.message || "Failed to compute snapshot comparison diff.",
        },
        meta: { requestId },
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");

  let requestId = `diff_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  if (apiKeyHeader) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    requestId = auth.context.requestId;
  }

  try {
    const body = await request.json().catch(() => ({}));
    const oldSnapshotId = body.oldSnapshotId || body.old;
    const newSnapshotId = body.newSnapshotId || body.new;
    const generateAiSummary = Boolean(body.generateAiSummary || body.ai);

    if (!oldSnapshotId || !newSnapshotId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "MISSING_PARAMETERS",
            message: "Both 'oldSnapshotId' and 'newSnapshotId' fields are required in the request body.",
          },
          meta: { requestId },
        },
        { status: 400 }
      );
    }

    const report = await SnapshotDiffService.compareSnapshots(oldSnapshotId, newSnapshotId, {
      generateAiSummary,
    });

    return NextResponse.json(
      {
        success: true,
        data: report,
        meta: {
          requestId,
          timestamp: Date.now(),
        },
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("[POST /api/v1/snapshots/diff] Error:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DIFF_FAILED",
          message: err.message || "Failed to compute snapshot comparison diff.",
        },
        meta: { requestId },
      },
      { status: 500 }
    );
  }
}

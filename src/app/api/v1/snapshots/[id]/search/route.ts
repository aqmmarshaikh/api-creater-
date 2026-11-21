import { NextRequest, NextResponse } from "next/server";
import { EmbeddingsService } from "@/services/embeddings.service";
import { GatewayService } from "@/services/gateway.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

async function handleSearch(snapshotId: string, query: string, topK: number, request: NextRequest) {
  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");
  let requestId = `sem_${Date.now()}`;

  if (apiKeyHeader && apiKeyHeader.startsWith("TB_live_")) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    requestId = auth.context.requestId;
  }

  if (!query || !query.trim()) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "QUERY_REQUIRED", message: "Search query is required." },
        meta: { requestId },
      },
      { status: 400 }
    );
  }

  if (query.length > 500) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "QUERY_TOO_LONG", message: "Search query exceeds maximum limit of 500 characters." },
        meta: { requestId },
      },
      { status: 400 }
    );
  }

  const safeTopK = Math.min(Math.max(1, isNaN(topK) ? 5 : topK), 50);

  try {
    const result = await EmbeddingsService.searchSnapshot(snapshotId, query, safeTopK);
    return NextResponse.json({
      success: true,
      data: result,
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
          code: "SEMANTIC_SEARCH_FAILED",
          message: err?.message || "Semantic search failed.",
        },
        meta: { requestId },
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/v1/snapshots/[id]/search?query=...&top=5
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const snapshotId = params.id;
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query") || searchParams.get("q") || "";
  const topK = parseInt(searchParams.get("top") || searchParams.get("limit") || "5", 10);

  return handleSearch(snapshotId, query, topK, request);
}

/**
 * POST /api/v1/snapshots/[id]/search
 * Body: { query: string, topK?: number }
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const snapshotId = params.id;
  try {
    const body = await request.json();
    const query = body.query || "";
    const topK = typeof body.topK === "number" ? body.topK : 5;

    return handleSearch(snapshotId, query, topK, request);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Invalid request payload." } },
      { status: 400 }
    );
  }
}

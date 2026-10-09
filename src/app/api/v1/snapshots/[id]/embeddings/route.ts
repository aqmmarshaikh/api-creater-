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

/**
 * GET /api/v1/snapshots/[id]/embeddings
 * Check vector embedding index status for a snapshot
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const snapshotId = params.id;
  try {
    const index = await EmbeddingsService.getSnapshotIndex(snapshotId);
    if (!index) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "NOT_INDEXED",
            message: `Snapshot '${snapshotId}' is not yet indexed into vector embeddings. Call POST to index.`,
          },
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        snapshotId: index.snapshotId,
        domain: index.domain,
        model: index.model,
        dimensions: index.dimensions,
        totalChunks: index.totalChunks,
        createdAt: index.createdAt,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "FETCH_FAILED", message: err?.message } },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/snapshots/[id]/embeddings
 * Generate Gemini 768-dimensional vector embeddings for snapshot
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const snapshotId = params.id;
  try {
    const index = await EmbeddingsService.buildSnapshotIndex(snapshotId);
    return NextResponse.json({
      success: true,
      message: `Vector embeddings generated successfully for ${index.domain}.`,
      data: {
        snapshotId: index.snapshotId,
        domain: index.domain,
        totalChunks: index.totalChunks,
        dimensions: index.dimensions,
        model: index.model,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "EMBEDDING_GENERATION_FAILED",
          message: err?.message || "Failed to generate vector embeddings.",
        },
      },
      { status: 500 }
    );
  }
}

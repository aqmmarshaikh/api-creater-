import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.PAGES_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." },
        meta: { requestId: auth.context.requestId },
      },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const limitParam = parseInt(searchParams.get("limit") || "20", 10);
  const safeLimit = isNaN(limitParam) ? 20 : Math.min(Math.max(1, limitParam), 50);

  const rawPages = await SnapshotDataService.getPages(snapshotId, safeLimit);
  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);

  const pages = rawPages.map((p) => {
    const aiPage = knowledge?.pages?.find((kp) => kp.pageId === p.pageId || kp.url === p.url);
    return {
      pageId: p.pageId,
      url: p.url,
      title: p.title,
      description: p.description,
      pageType: aiPage?.pageType || "article",
      purpose: aiPage?.purpose || p.description || p.title,
      summary: aiPage?.summary || { short: p.description || p.title, medium: p.description || p.title },
      headingsCount: p.content?.headings?.length || 0,
      linksCount: p.content?.links?.length || 0,
    };
  });

  return GatewayService.formatResponse(
    {
      pages,
      pagination: {
        total: pages.length,
        limit: safeLimit,
      },
    },
    auth
  );
}

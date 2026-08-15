import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { pageId: string } }
) {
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

  const page = await SnapshotDataService.getPageById(snapshotId, params.pageId);
  if (!page) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "RESOURCE_NOT_FOUND", message: `Page with ID '${params.pageId}' was not found.` },
        meta: { requestId: auth.context.requestId },
      },
      { status: 404 }
    );
  }

  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);
  const aiPage = knowledge?.pages?.find((kp) => kp.pageId === page.pageId || kp.url === page.url);

  const pageDetail = {
    pageId: page.pageId,
    url: page.url,
    title: page.title,
    description: page.description,
    pageType: aiPage?.pageType || "article",
    purpose: aiPage?.purpose || page.description || page.title,
    summary: aiPage?.summary || { short: page.description || page.title, medium: page.description || page.title },
    primaryTopic: aiPage?.primaryTopic || page.title,
    subtopics: aiPage?.subtopics || [],
    keyFacts: aiPage?.keyFacts || [],
    headings: page.content?.headings || [],
    paragraphs: (page.content?.paragraphs || []).slice(0, 50),
    buttons: page.content?.buttons || [],
    links: (page.content?.links || []).slice(0, 50),
    forms: page.content?.forms || [],
    faqs: page.content?.faqs || [],
    seo: page.seo,
  };

  return GatewayService.formatResponse({ page: pageDetail }, auth);
}

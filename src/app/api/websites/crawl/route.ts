import { NextRequest, NextResponse } from "next/server";
import { CrawlerService } from "@/services/crawler.service";
import { ApiKeyService } from "@/services/api-key.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { ApiPermission } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, userId, maxPages, generateApiKey, apiName } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: "Website URL is required." },
        { status: 400 }
      );
    }

    const effectiveUserId = userId || "dev_user_local";
    const crawlResult = await CrawlerService.crawlWebsite(url, effectiveUserId, maxPages || 5);

    let generatedKeyResult = null;
    if (generateApiKey) {
      const defaultScopes: ApiPermission[] = [
        "generic.read",
        "website.read",
        "pages.read",
        "content.read",
        "design.read",
        "seo.read",
        "media.read",
        "technology.read",
        "navigation.read",
        "responsive.read",
        "components.read",
        "knowledge.read",
        "qna.use",
        "website.ai.ask",
      ];

      try {
        generatedKeyResult = await ApiKeyService.createKey(effectiveUserId, {
          name: apiName || `${crawlResult.snapshot.domain} Snapshot API`,
          description: `Temporary Website Intelligence API for ${crawlResult.snapshot.domain}`,
          type: "generic",
          permissions: defaultScopes,
          websiteId: crawlResult.snapshot.websiteId,
          snapshotId: crawlResult.snapshot.id,
        });

        if (generatedKeyResult?.apiKey?.id) {
          crawlResult.snapshot.apiId = generatedKeyResult.apiKey.id;
          await SnapshotDataService.updateSnapshot(crawlResult.snapshot.id, {
            apiId: generatedKeyResult.apiKey.id,
          });
        }
      } catch (keyErr: any) {
        console.warn("[POST /api/websites/crawl] ApiKey creation warning:", keyErr);
        const errMsg = keyErr?.message || "";
        const isSlotLimit = errMsg.includes("SLOTS_FULL") || errMsg.includes("limit of 5");
        const warning = isSlotLimit
          ? "You have reached your maximum limit of 5 active API slots. Revoke or delete an old key in the API Keys section to create a new one."
          : (errMsg || "Could not generate temporary API key.");

        return NextResponse.json({
          success: true,
          data: {
            snapshot: crawlResult.snapshot,
            pageCount: crawlResult.pages.length,
            apiKey: null,
            rawSecret: null,
            warning,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        snapshot: crawlResult.snapshot,
        pageCount: crawlResult.pages.length,
        apiKey: generatedKeyResult?.apiKey || null,
        rawSecret: generatedKeyResult?.rawSecret || null,
        qualityReport: crawlResult.snapshot.qualityReport,
        sitemapsDiscovered: crawlResult.snapshot.sitemapsDiscovered,
      },
    });
  } catch (err: any) {
    console.error("[POST /api/websites/crawl] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to analyze and crawl website." },
      { status: 500 }
    );
  }
}

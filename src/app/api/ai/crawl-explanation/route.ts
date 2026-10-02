import { NextRequest, NextResponse } from "next/server";
import { AiExplanationService } from "@/services/ai-explanation.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { CrawlDataForExplanation } from "@/types/ai-explanation";

export const dynamic = "force-dynamic";

/**
 * GET /api/ai/crawl-explanation
 * Diagnostic status for the AI explanation layer
 */
export async function GET() {
  const hasKey = Boolean(process.env.APINEX_API_KEY?.trim());
  const model = process.env.APINEX_MODEL?.trim() || "free/gpt-6-luna";
  const baseUrl = process.env.APINEX_API_BASE_URL?.trim() || "https://api.apinex.bond/v1";

  return NextResponse.json({
    success: true,
    available: hasKey,
    model,
    provider: "Apinex Chat Completions (OpenAI-compatible)",
    endpoint: `${baseUrl.replace(/\/+$/, "")}/chat/completions`,
  });
}

/**
 * POST /api/ai/crawl-explanation
 * Converts existing structured crawl results into human-readable insights
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    let crawlData: CrawlDataForExplanation | null = body.crawlData || null;

    // 1. If snapshotId is provided, construct normalized CrawlDataForExplanation from existing snapshot
    if (!crawlData && body.snapshotId) {
      const snapshot = await SnapshotDataService.getSnapshot(body.snapshotId).catch(() => null);
      if (!snapshot) {
        return NextResponse.json(
          {
            success: false,
            error: {
              stage: "DATA_RETRIEVAL",
              statusCode: 404,
              type: "SnapshotNotFound",
              message: `Crawl snapshot '${body.snapshotId}' could not be loaded.`,
              action: "Check the snapshot ID or re-crawl the website.",
            },
          },
          { status: 404 }
        );
      }

      const pages = await SnapshotDataService.getPages(body.snapshotId, 10).catch(() => []);
      const primaryPage = pages[0] || {};
      const allHeadings = pages.flatMap((p) => p.content?.headings || []);
      const allImages = pages.flatMap((p) => p.media?.images || []);
      const allLinks = pages.flatMap((p) => p.content?.links || []);
      const allParagraphs = pages.flatMap((p) => p.content?.paragraphs || []).filter(Boolean);

      const h1Count = allHeadings.filter((h) => h.level === 1).length;
      const h2Count = allHeadings.filter((h) => h.level === 2).length;
      const h3Count = allHeadings.filter((h) => h.level === 3).length;

      const missingAltCount = allImages.filter((img) => !img.alt || !img.alt.trim()).length;
      const internalLinksCount = allLinks.filter((l) => l.internal).length;
      const externalLinksCount = allLinks.filter((l) => !l.internal).length;

      crawlData = {
        domain: snapshot.domain || "Unknown Domain",
        url: snapshot.url,
        title: snapshot.title,
        description: snapshot.description,
        seo: {
          score: snapshot.qualityReport?.seoHealthScorePct ?? null,
          missingTitle: primaryPage.seo?.audit?.missingTitle ?? !snapshot.title,
          missingDescription: primaryPage.seo?.audit?.missingDescription ?? !snapshot.description,
          missingH1: primaryPage.seo?.audit?.missingH1 ?? (h1Count === 0),
          multipleH1s: primaryPage.seo?.audit?.multipleH1s ?? (h1Count > 1),
          missingCanonical: primaryPage.seo?.audit?.missingCanonical ?? !primaryPage.seo?.canonicalUrl,
          missingAltCount,
          totalImagesCount: allImages.length,
          hasOpenGraph: primaryPage.seo?.audit?.hasOpenGraph ?? Boolean(primaryPage.seo?.ogTitle),
          hasTwitterCard: primaryPage.seo?.audit?.hasTwitterCard ?? Boolean(primaryPage.seo?.twitterTitle),
          hasSchemaOrg: primaryPage.seo?.audit?.hasSchemaOrg ?? (primaryPage.seo?.schemaOrgTypes && primaryPage.seo.schemaOrgTypes.length > 0),
        },
        headings: {
          total: allHeadings.length,
          h1Count,
          h2Count,
          h3Count,
          sampleHeadings: allHeadings.slice(0, 15).map((h) => h.text).filter(Boolean),
        },
        images: {
          total: allImages.length,
          missingAlt: missingAltCount,
        },
        links: {
          total: allLinks.length,
          internal: internalLinksCount,
          external: externalLinksCount,
        },
        metadata: {
          metaDescription: snapshot.description || primaryPage.seo?.ogDescription || null,
          canonicalUrl: primaryPage.seo?.canonicalUrl || null,
          ogTitle: primaryPage.seo?.ogTitle || null,
          twitterCard: primaryPage.seo?.twitterCard || null,
        },
        technologies: snapshot.technologies?.map((t) => t.name).filter(Boolean) || [],
        discoveredPages: pages.map((p) => ({
          title: p.title,
          url: p.url,
          pageType: p.pageType,
        })),
        contentExcerpts: allParagraphs.slice(0, 8),
        contactInfo: snapshot.contactInfo,
        qualityReport: snapshot.qualityReport,
      };
    }

    if (!crawlData) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "PAYLOAD_VALIDATION",
            statusCode: 400,
            type: "MissingPayload",
            message: "Missing 'crawlData' or 'snapshotId' in request body.",
            action: "Provide either existing structured crawlData or a valid snapshotId.",
          },
        },
        { status: 400 }
      );
    }

    // 2. Call AI Explanation Service
    const explanation = await AiExplanationService.explainCrawlData(crawlData);

    return NextResponse.json({
      success: true,
      data: explanation,
    });
  } catch (err: any) {
    const statusCode = typeof err?.statusCode === "number" && err.statusCode > 0 ? err.statusCode : 500;
    return NextResponse.json(
      {
        success: false,
        error: {
          stage: err.stage || "SERVER_PROCESSING",
          statusCode,
          type: err.type || "InternalServerError",
          message: err.message || "An unexpected error occurred while generating the AI explanation.",
          action: err.action || "Retry the request or inspect server logs.",
          rawResponse: err.rawResponse || undefined,
        },
      },
      { status: statusCode }
    );
  }
}

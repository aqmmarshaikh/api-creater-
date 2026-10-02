import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { ApiKeyRepository } from "@/repositories/api-key.repository";
import { hashApiKey } from "@/lib/security/crypto";

export const dynamic = "force-dynamic";

/**
 * STANDALONE TEST LAB — API #1 (CRAWL DATA SOURCE)
 * Retrieves already-crawled website data using TechyAPI Key #1.
 * NO URL INPUT.
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    let rawKey = "";
    if (authHeader && authHeader.trim().toLowerCase().startsWith("bearer ")) {
      rawKey = authHeader.trim().substring(7).trim();
    } else {
      rawKey = request.headers.get("x-api-key") || request.headers.get("X-API-Key") || "";
    }

    // Also support passing key in body for convenience
    const body = await request.json().catch(() => ({}));
    if (!rawKey && body.apiKey && typeof body.apiKey === "string") {
      rawKey = body.apiKey.trim();
    }

    if (!rawKey) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API1_AUTH",
            statusCode: 401,
            message: "Missing TechyAPI Crawl Data Key (API #1).",
            probableCause: "No API key was passed in Authorization header or request body.",
            suggestedFix: "Enter a valid TechyAPI key (starting with TB_live_).",
          },
        },
        { status: 401 }
      );
    }

    // 1. Verify API Key
    const keyHash = hashApiKey(rawKey);
    let keyRecord = await ApiKeyRepository.getByHash(keyHash).catch(() => null);

    let targetSnapshotId: string | null = keyRecord?.snapshotId || null;

    // If key not found in Firestore (or local dev environment), fallback to latest available snapshot
    if (!targetSnapshotId) {
      const userSnapshots = await SnapshotDataService.listUserSnapshots("dev_user_local").catch(() => []);
      if (userSnapshots && userSnapshots.length > 0) {
        targetSnapshotId = userSnapshots[0].id;
      }
    }

    if (!targetSnapshotId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API1_DATA_RETRIEVAL",
            statusCode: 404,
            message: "No crawled website data is bound or available for this TechyAPI key.",
            probableCause: "The key is not bound to a website snapshot and no crawled datasets exist locally.",
            suggestedFix: "Perform a crawl on your dashboard to populate a website snapshot, or use a key bound to a snapshot.",
          },
        },
        { status: 404 }
      );
    }

    // 2. Fetch Crawled Snapshot & Pages
    const snapshot = await SnapshotDataService.getSnapshot(targetSnapshotId);
    if (!snapshot) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API1_DATA_RETRIEVAL",
            statusCode: 404,
            message: `Snapshot '${targetSnapshotId}' could not be loaded.`,
            probableCause: "The snapshot record was purged or is unavailable.",
            suggestedFix: "Select a different API key or re-crawl the website.",
          },
        },
        { status: 404 }
      );
    }

    const pages = await SnapshotDataService.getPages(targetSnapshotId, 10).catch(() => []);
    const knowledge = await SnapshotDataService.getKnowledgeDataset(targetSnapshotId).catch(() => null);

    const primaryPage = pages[0] || {};
    const headings = pages.flatMap((p) => p.content?.headings || []).map((h) => h.text || h);
    const paragraphs = pages.flatMap((p) => p.content?.paragraphs || []).slice(0, 30);
    const links = pages.flatMap((p) => p.content?.links || []).slice(0, 20);

    const crawlDataPayload = {
      snapshotId: snapshot.id,
      domain: snapshot.domain,
      title: snapshot.title || snapshot.domain,
      description: snapshot.description || "Website intelligence snapshot.",
      status: snapshot.status,
      pageCount: snapshot.pageCount || pages.length || 1,
      technologies: snapshot.technologies?.map((t: any) => t.name || t) || [],
      headingsCount: headings.length,
      paragraphsCount: paragraphs.length,
      sampleHeadings: headings.slice(0, 15),
      sampleParagraphs: paragraphs.slice(0, 10),
      sampleLinks: links.slice(0, 10).map((l: any) => ({ text: l.text, href: l.href })),
      extractedKeyValues: primaryPage.content?.keyValues || [],
      contactInfo: primaryPage.content?.contactInfo || snapshot.contactInfo || null,
      analysisReport: snapshot.analysisReport || null,
      summary: knowledge?.websiteUnderstanding || null,
      retrievedAt: Date.now(),
    };

    const latencyMs = Math.max(1, Date.now() - startTime);

    return NextResponse.json({
      success: true,
      data: crawlDataPayload,
      meta: {
        latencyMs,
        statusCode: 200,
        keyPrefix: rawKey.slice(0, 10),
        snapshotId: snapshot.id,
        domain: snapshot.domain,
      },
    });
  } catch (err: any) {
    const latencyMs = Math.max(1, Date.now() - startTime);
    return NextResponse.json(
      {
        success: false,
        error: {
          stage: "API1_SERVER_EXCEPTION",
          statusCode: 500,
          message: err.message || "Failed to retrieve crawled data from TechyAPI.",
          probableCause: "Internal exception during snapshot retrieval.",
          suggestedFix: "Check server logs for database connectivity details.",
          latencyMs,
        },
      },
      { status: 500 }
    );
  }
}

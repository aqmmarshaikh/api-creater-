import { NextRequest, NextResponse } from "next/server";
import { CrawlerService } from "@/services/crawler.service";
import { ApiKeyService } from "@/services/api-key.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { ApiPermission } from "@/types/permissions";
import { UrlNormalizerService } from "@/services/crawler/url-normalizer.service";
import { CrawlJobService } from "@/services/crawler/crawl-job.service";
import { AdminDataService } from "@/services/admin-data.service";

export const dynamic = "force-dynamic";

const DEFAULT_SCOPES: ApiPermission[] = [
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

async function handleApiKeyGeneration(
  crawlResult: any,
  effectiveUserId: string,
  apiName?: string,
  customPermissions?: ApiPermission[]
): Promise<{ apiKeyResult: any; warning: string | null }> {
  try {
    const grantedPermissions =
      Array.isArray(customPermissions) && customPermissions.length > 0
        ? customPermissions
        : DEFAULT_SCOPES;

    const keyResult = await ApiKeyService.createKey(effectiveUserId, {
      name: apiName || `${crawlResult.snapshot.domain} Snapshot API`,
      description: `Temporary Website Intelligence API for ${crawlResult.snapshot.domain}`,
      type: "generic",
      permissions: grantedPermissions,
      websiteId: crawlResult.snapshot.websiteId,
      snapshotId: crawlResult.snapshot.id,
    });

    if (keyResult?.apiKey?.id) {
      crawlResult.snapshot.apiId = keyResult.apiKey.id;
      await SnapshotDataService.updateSnapshot(crawlResult.snapshot.id, {
        apiId: keyResult.apiKey.id,
      });
    }

    return { apiKeyResult: keyResult, warning: null };
  } catch (keyErr: any) {
    console.warn("[POST /api/websites/crawl] ApiKey creation warning:", keyErr);
    const errMsg = keyErr?.message || "";
    const isSlotLimit = errMsg.includes("SLOTS_FULL") || errMsg.includes("limit of 5");
    const isCredentialsMissing = errMsg.includes("SERVER_CREDENTIALS_MISSING");
    const isPermissionDenied = errMsg.includes("PERMISSION_DENIED") || errMsg.includes("insufficient permissions");

    let warning = errMsg || "Could not generate temporary API key.";
    if (isSlotLimit) {
      warning = "You have reached your maximum limit of 5 active API slots. Revoke or delete an old key in the API Keys section to create a new one.";
    } else if (isCredentialsMissing || isPermissionDenied) {
      warning = "Website snapshot saved successfully! Automatic API key generation requires Firebase Admin Service Account credentials in server settings. You can create an API key manually in the API Keys section.";
    }

    return { apiKeyResult: null, warning };
  }
}

export async function POST(request: NextRequest) {
  try {
    // 0. Enforce Global Emergency Kill-Switches
    const flags = await AdminDataService.getGlobalSystemFlags();
    if (flags.maintenanceMode) {
      return NextResponse.json(
        { success: false, error: "Platform maintenance active. Crawler is temporarily unavailable." },
        { status: 503 }
      );
    }
    if (!flags.deepCrawlerEnabled) {
      return NextResponse.json(
        { success: false, error: "Deep Crawler engine is temporarily disabled by platform administration." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { url, userId, maxPages, generateApiKey, apiName, permissions } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: "Website URL is required." },
        { status: 400 }
      );
    }

    if (url.length > 2048) {
      return NextResponse.json(
        { success: false, error: "Website URL exceeds maximum safety limit of 2,048 characters." },
        { status: 400 }
      );
    }

    if (apiName && typeof apiName === "string" && apiName.length > 100) {
      return NextResponse.json(
        { success: false, error: "API Name exceeds maximum safety limit of 100 characters." },
        { status: 400 }
      );
    }

    if (userId && typeof userId === "string" && userId.length > 128) {
      return NextResponse.json(
        { success: false, error: "User ID exceeds maximum safety limit of 128 characters." },
        { status: 400 }
      );
    }

    const effectiveUserId = userId || "dev_user_local";

    // 0.1 Check User Governance
    if (effectiveUserId && effectiveUserId !== "dev_user_local") {
      const governance = await AdminDataService.getUserGovernance(effectiveUserId);
      if (governance.canUseDeepCrawler === false) {
        return NextResponse.json(
          { success: false, error: "Deep Crawler access has been disabled for your account by an administrator." },
          { status: 403 }
        );
      }
    }
    const wantsStream =
      request.headers.get("accept")?.includes("text/event-stream") ||
      request.nextUrl.searchParams.get("stream") === "true";

    // ----------------------------------------------------
    // REAL-TIME STREAMING PIPELINE (Server-Sent Events)
    // ----------------------------------------------------
    if (wantsStream) {
      const responseStream = new TransformStream();
      const writer = responseStream.writable.getWriter();
      const encoder = new TextEncoder();

      const sendEvent = async (data: any) => {
        try {
          await writer.write(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // Stream might have closed by client
        }
      };

      (async () => {
        try {
          // Check for existing active crawl
          const targetDomain = UrlNormalizerService.extractDomain(url) || url;
          const existingJob = CrawlJobService.getActiveJobForUrl(effectiveUserId, targetDomain);

          if (existingJob) {
            await sendEvent({
              type: "crawl_already_running",
              crawlJobId: existingJob.jobId,
              message: "A crawl is already running for this domain. Resuming live tracking...",
              progressEvent: existingJob.progressEvent,
            });
          }

          const crawlResult = await CrawlerService.crawlWebsite(url, effectiveUserId, maxPages || 5, {
            onProgress: async (progressEvent) => {
              await sendEvent(progressEvent);
            },
          });

          let generatedKeyResult = null;
          let keyWarning: string | null = null;

          if (generateApiKey) {
            const keyRes = await handleApiKeyGeneration(crawlResult, effectiveUserId, apiName, permissions);
            generatedKeyResult = keyRes.apiKeyResult;
            keyWarning = keyRes.warning;
          }

          const pagesSummary = crawlResult.pages.map((p) => ({
            pageId: p.pageId,
            url: p.url,
            title: p.title,
            pageType: p.pageType,
            httpStatus: p.httpStatus,
            crawlState: p.crawlState,
            headingsCount: p.content?.headings?.length || 0,
            paragraphsCount: p.content?.paragraphs?.length || 0,
            linksCount: p.content?.links?.length || 0,
            productsCount: p.products?.length || 0,
            servicesCount: p.services?.length || 0,
            pricingPlansCount: p.pricingPlans?.length || 0,
            reviewsCount: p.reviews?.length || 0,
          }));

          const finalPayload = {
            snapshot: crawlResult.snapshot,
            pageCount: crawlResult.pages.length,
            pages: pagesSummary,
            apiKey: generatedKeyResult?.apiKey || null,
            rawSecret: generatedKeyResult?.rawSecret || null,
            warning: keyWarning,
            qualityReport: crawlResult.snapshot.qualityReport,
            analysisReport: crawlResult.snapshot.analysisReport,
            sitemapsDiscovered: crawlResult.snapshot.sitemapsDiscovered,
          };

          await sendEvent({
            type: "crawl_completed",
            crawlJobId: crawlResult.snapshot.crawlJobId,
            targetUrl: url,
            domain: crawlResult.snapshot.domain,
            status: "completed",
            currentStage: "Website intelligence snapshot generated successfully!",
            stageName: "completed",
            overallProgress: 100,
            analysis: crawlResult.snapshot.analysisReport,
            updatedAt: Date.now(),
            data: finalPayload,
          });
        } catch (crawlErr: any) {
          console.error("[SSE crawl error]:", crawlErr);
          await sendEvent({
            type: "crawl_failed",
            status: "failed",
            stageName: "failed",
            currentStage: "Error: " + (crawlErr.message || "Crawl failed"),
            error: crawlErr.message || "Failed to analyze and crawl website.",
            updatedAt: Date.now(),
          });
        } finally {
          try {
            await writer.close();
          } catch {}
        }
      })();

      return new Response(responseStream.readable, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "Connection": "keep-alive",
        },
      });
    }

    // ----------------------------------------------------
    // STANDARD SYNCHRONOUS FLOW (Backward Compatibility)
    // ----------------------------------------------------
    const crawlResult = await CrawlerService.crawlWebsite(url, effectiveUserId, maxPages || 5);

    let generatedKeyResult = null;
    let keyWarning: string | null = null;
    if (generateApiKey) {
      const keyRes = await handleApiKeyGeneration(crawlResult, effectiveUserId, apiName, permissions);
      generatedKeyResult = keyRes.apiKeyResult;
      keyWarning = keyRes.warning;
    }

    const pagesSummary = crawlResult.pages.map((p) => ({
      pageId: p.pageId,
      url: p.url,
      title: p.title,
      pageType: p.pageType,
      httpStatus: p.httpStatus,
      crawlState: p.crawlState,
      headingsCount: p.content?.headings?.length || 0,
      paragraphsCount: p.content?.paragraphs?.length || 0,
      linksCount: p.content?.links?.length || 0,
      productsCount: p.products?.length || 0,
      servicesCount: p.services?.length || 0,
      pricingPlansCount: p.pricingPlans?.length || 0,
      reviewsCount: p.reviews?.length || 0,
    }));

    return NextResponse.json({
      success: true,
      data: {
        snapshot: crawlResult.snapshot,
        pageCount: crawlResult.pages.length,
        pages: pagesSummary,
        apiKey: generatedKeyResult?.apiKey || null,
        rawSecret: generatedKeyResult?.rawSecret || null,
        warning: keyWarning,
        qualityReport: crawlResult.snapshot.qualityReport,
        analysisReport: crawlResult.snapshot.analysisReport,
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

import * as cheerio from "cheerio";
import {
  WebsiteSnapshotRecord,
  PageSnapshotRecord,
  PageCrawlState,
  CrawlQualityReport,
  LinkGraphNode,
  LinkGraphEdge,
  TechnologyEvidence,
  CrawlProgressEvent,
  CrawlStage,
  ExtractedProduct,
  ExtractedService,
  ExtractedPricingPlan,
  ExtractedReview,
  PublicContactInfo,
  DiscoveredApiEndpoint,
  DetectedIntegration,
  RichMediaVideo,
  RichMediaAssetMatrix,
  SecurityPostureAudit,
} from "@/types/snapshot";
import { SnapshotDataService } from "./snapshot-data.service";
import { AiAnalysisService } from "./ai-analysis.service";
import { generateSecureToken } from "@/lib/security/crypto";
import { SsrfGuardService } from "./crawler/ssrf-guard.service";
import { UrlNormalizerService } from "./crawler/url-normalizer.service";
import { RobotsSitemapService } from "./crawler/robots-sitemap.service";
import { DeduplicatorService } from "./crawler/deduplicator.service";
import { ContentExtractorService } from "./crawler/content-extractor.service";
import { SeoExtractorService } from "./crawler/seo-extractor.service";
import { MediaExtractorService } from "./crawler/media-extractor.service";
import { DesignExtractorService } from "./crawler/design-extractor.service";
import { TechDetectorService } from "./crawler/tech-detector.service";
import { SpaHydrationExtractorService } from "./crawler/spa-hydration-extractor.service";
import { PageClassifierService } from "./crawler/page-classifier.service";
import { CrawlQueueService } from "./crawler/crawl-queue.service";
import { CategoryScorerService } from "./crawler/category-scorer.service";
import { CrawlJobService } from "./crawler/crawl-job.service";
import { BrowserRendererService } from "./crawler/browser-renderer.service";
import { ProductExtractorService } from "./crawler/product-extractor.service";
import { PricingExtractorService } from "./crawler/pricing-extractor.service";
import { ServicesExtractorService } from "./crawler/services-extractor.service";
import { ReviewsExtractorService } from "./crawler/reviews-extractor.service";
import { BusinessExtractorService } from "./crawler/business-extractor.service";
import { ProvenanceTrackerService } from "./crawler/provenance-tracker.service";
import { ApiHarvesterService } from "./crawler/api-harvester.service";
import { IntegrationsDetectorService } from "./crawler/integrations-detector.service";
import { RichMediaService } from "./crawler/rich-media.service";
import { SecurityAuditService } from "./crawler/security-audit.service";

export interface CrawlResult {
  snapshot: WebsiteSnapshotRecord;
  pages: PageSnapshotRecord[];
}

export class CrawlerService {
  /**
   * Synchronous validation and normalization for backward compatibility and fast client response
   */
  public static validateUrl(inputUrl: string): { valid: boolean; normalizedUrl?: string; error?: string } {
    try {
      let target = (inputUrl || "").trim();
      if (!target) {
        return { valid: false, error: "Website URL is required." };
      }

      if (!target.startsWith("http://") && !target.startsWith("https://")) {
        target = `https://${target}`;
      }

      const parsed = new URL(target);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { valid: false, error: "Only HTTP and HTTPS protocols are supported." };
      }

      if (SsrfGuardService.isDirectlyBlockedHostname(parsed.hostname)) {
        return { valid: false, error: "Access to private or local networks is forbidden (SSRF protection)." };
      }

      const normalized = UrlNormalizerService.normalize(target);
      return { valid: true, normalizedUrl: normalized || target };
    } catch {
      return { valid: false, error: "Invalid website URL format." };
    }
  }

  /**
   * Safe fetch with retry, redirect loop detection, and SSRF re-validation on every hop
   */
  private static async fetchWithSecurityAndRetry(
    targetUrl: string,
    maxRetries = 2
  ): Promise<{ ok: boolean; status: number; html: string; finalUrl: string; redirectChain: string[]; headers: Headers; timingMs: number } | { errorState: PageCrawlState; message: string }> {
    let currentUrl = targetUrl;
    const redirectChain: string[] = [];
    const maxRedirects = 5;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      let lastError: any = null;
      let response: Response | null = null;
      let timingMs = 0;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        const startTime = performance.now();
        try {
          // Multi-stage SSRF verification before each hop
          const ssrfCheck = await SsrfGuardService.validateUrl(currentUrl);
          if (!ssrfCheck.valid) {
            return { errorState: "DNS_ERROR", message: ssrfCheck.error || "SSRF blocked" };
          }

          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s per-page timeout

          response = await fetch(currentUrl, {
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; TechyBoy-Website-Intelligence-Engine/2.0; +https://techyboy.dev; contact@techyboy.dev)",
              "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
              "Accept-Language": "en-US,en;q=0.9",
            },
            redirect: "manual", // Handle redirects manually for strict SSRF validation
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          timingMs = Math.round(performance.now() - startTime);
          break; // Successfully got response, break retry loop
        } catch (err: any) {
          lastError = err;
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          }
        }
      }

      if (!response) {
        if (lastError?.name === "AbortError") {
          return { errorState: "TIMEOUT", message: "Request timed out after 8000ms" };
        }
        return { errorState: "FAILED", message: lastError?.message || "Network request failed" };
      }

      // Handle Redirects manually (301, 302, 303, 307, 308)
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) {
          return { errorState: "FAILED", message: "Redirect without location header" };
        }

        redirectChain.push(currentUrl);
        if (redirectChain.length > maxRedirects) {
          return { errorState: "REDIRECT_LOOP", message: "Exceeded maximum redirect depth" };
        }

        try {
          const nextUrlObj = new URL(location, currentUrl);
          nextUrlObj.hash = "";
          const nextUrl = nextUrlObj.href;

          if (redirectChain.includes(nextUrl)) {
            return { errorState: "REDIRECT_LOOP", message: `Redirect loop detected between ${currentUrl} and ${nextUrl}` };
          }

          currentUrl = nextUrl;
          continue; // Proceed to next hop
        } catch {
          return { errorState: "FAILED", message: "Invalid redirect target URL" };
        }
      }

      if (response.status === 404) {
        return { errorState: "HTTP_404", message: "Page not found (404)" };
      }
      if (response.status === 403) {
        return { errorState: "HTTP_403", message: "Access forbidden (403)" };
      }
      if (response.status === 429) {
        return { errorState: "HTTP_429", message: "Rate limit reached (429)" };
      }
      if (response.status >= 500) {
        return { errorState: "HTTP_5XX", message: `Server error (${response.status})` };
      }

      const html = await response.text();
      return {
        ok: response.ok,
        status: response.status,
        html,
        finalUrl: currentUrl,
        redirectChain,
        headers: response.headers,
        timingMs,
      };
    }

    return { errorState: "REDIRECT_LOOP", message: "Exceeded maximum redirect depth" };
  }

  /**
   * Main Deep Crawling and Website Intelligence Pipeline
   */
  public static async crawlWebsite(
    targetUrl: string,
    userId: string,
    maxPagesToCrawl: number = 8,
    options?: {
      crawlJobId?: string;
      onProgress?: (event: CrawlProgressEvent) => void | Promise<void>;
      abortSignal?: AbortSignal;
    }
  ): Promise<CrawlResult> {
    const crawlStartTime = Date.now();
    const crawlJobId = options?.crawlJobId || `job_${generateSecureToken(16)}`;

    let pagesAttempted = 0;
    let pagesSuccessful = 0;
    let pagesFailed = 0;
    let staticPageCount = 0;
    let browserPageCount = 0;
    let networkJsonCount = 0;
    let lazyContentDetected = false;
    let currentEngineName: "fast_static" | "hybrid_browser" = "fast_static";
    const pages: PageSnapshotRecord[] = [];
    const warnings: string[] = [];

    // Helper for deterministic progress emission
    const emitProgress = async (
      stageName: CrawlStage,
      currentStage: string,
      currentUrl: string | null = null,
      totalDiscoveredCount: number = 0,
      queueSize: number = 0,
      customOverall?: number
    ) => {
      const analysis = CategoryScorerService.calculateReport(pages, pagesAttempted);
      let overall = 0;
      if (stageName === "initializing") overall = 3;
      else if (stageName === "robots_and_sitemap") overall = 8;
      else if (stageName === "queue_seeded") overall = 12;
      else if (stageName === "persisting_snapshot") overall = 96;
      else if (stageName === "completed") overall = 100;
      else {
        const targetDenominator = Math.max(1, Math.min(totalDiscoveredCount || maxPagesToCrawl, maxPagesToCrawl));
        overall = Math.min(94, 12 + Math.round((pages.length / targetDenominator) * 82));
      }

      if (customOverall !== undefined) {
        overall = customOverall;
      }

      const event: CrawlProgressEvent = {
        type: stageName === "completed" ? "crawl_completed" : stageName === "failed" ? "crawl_failed" : stageName === "cancelled" ? "crawl_cancelled" : "crawl_progress",
        crawlJobId,
        targetUrl,
        domain: UrlNormalizerService.extractDomain(targetUrl) || targetUrl,
        status: stageName === "completed" ? "completed" : stageName === "failed" ? "failed" : stageName === "cancelled" ? "cancelled" : "crawling",
        currentStage,
        stageName,
        currentUrl,
        pagesDiscovered: totalDiscoveredCount,
        pagesQueued: queueSize,
        pagesProcessed: pages.length,
        pagesSuccessful,
        pagesFailed,
        overallProgress: overall,
        analysis,
        engineStats: {
          staticPages: staticPageCount,
          browserRenderedPages: browserPageCount,
          networkResponsesCaptured: networkJsonCount,
          lazyContentDetected,
          currentEngine: currentEngineName,
        },
        updatedAt: Date.now(),
      };

      CrawlJobService.updateProgress(crawlJobId, event);
      if (options?.onProgress) {
        try {
          await options.onProgress(event);
        } catch (e) {
          console.warn("[CrawlerService] onProgress error:", e);
        }
      }
    };

    // Initial Registration
    const domain = UrlNormalizerService.extractDomain(targetUrl);
    const initialReport = CategoryScorerService.calculateReport([], 0);
    CrawlJobService.registerJob(crawlJobId, userId, targetUrl, domain, maxPagesToCrawl, {
      type: "crawl_progress",
      crawlJobId,
      targetUrl,
      domain,
      status: "crawling",
      currentStage: "Initializing security checks and SSRF validation...",
      stageName: "initializing",
      currentUrl: targetUrl,
      pagesDiscovered: 1,
      pagesQueued: 1,
      pagesProcessed: 0,
      pagesSuccessful: 0,
      pagesFailed: 0,
      overallProgress: 2,
      analysis: initialReport,
      updatedAt: Date.now(),
    });

    await emitProgress("initializing", "Validating URL syntax & SSRF safety...", targetUrl, 1, 1, 3);

    // 1. SSRF and Protocol Validation
    const ssrfResult = await SsrfGuardService.validateUrl(targetUrl);
    if (!ssrfResult.valid || !ssrfResult.normalizedUrl) {
      await emitProgress("failed", ssrfResult.error || "Invalid website URL", targetUrl, 0, 0, 0);
      throw new Error(ssrfResult.error || "Invalid website URL");
    }

    const rootUrl = ssrfResult.normalizedUrl;

    const snapshotId = `snap_${generateSecureToken(16)}`;
    const websiteId = `site_${generateSecureToken(12)}`;

    // 2. Discover Robots.txt and XML Sitemaps
    await emitProgress("robots_and_sitemap", "Fetching robots.txt & discovering XML sitemaps...", rootUrl, 1, 1, 7);
    const robotsData = await RobotsSitemapService.fetchRobotsTxt(rootUrl);
    const discoveredSitemapUrls = await RobotsSitemapService.discoverSitemapUrls(rootUrl, robotsData.sitemaps, 150);

    // 3. Initialize Strategic Priority Queue and Deduplication Engine
    const deduplicator = new DeduplicatorService();
    const crawlQueue = new CrawlQueueService();

    // Enqueue Root Homepage (Priority 100)
    crawlQueue.enqueue(rootUrl, domain, "root", 0);

    // Seed queue with discovered sitemap URLs (bounded)
    for (const smUrl of discoveredSitemapUrls) {
      if (smUrl !== rootUrl) {
        crawlQueue.enqueue(smUrl, domain, "sitemap", 1);
      }
    }

    await emitProgress(
      "queue_seeded",
      `Queue initialized with ${crawlQueue.size} candidate page(s) (${discoveredSitemapUrls.length} from sitemap)`,
      rootUrl,
      crawlQueue.totalDiscovered,
      crawlQueue.size,
      12
    );

    const aggregatedColors = new Set<string>();
    const aggregatedFonts = new Set<string>();
    const aggregatedTechs: Map<string, TechnologyEvidence> = new Map();
    const linkEdges: LinkGraphEdge[] = [];
    const linkNodesMap = new Map<string, { inDegree: number; outDegree: number; label: string }>();

    // Deep Business, Catalog & Provenance Aggregations
    const allExtractedProducts: ExtractedProduct[] = [];
    const allExtractedServices: ExtractedService[] = [];
    const allExtractedPricingPlans: ExtractedPricingPlan[] = [];
    const allExtractedReviews: ExtractedReview[] = [];
    const allDiscoveredApis: DiscoveredApiEndpoint[] = [];
    const allDetectedIntegrations = new Map<string, DetectedIntegration>();
    const allStructuredDataItems: any[] = [];
    const seenProductKeys = new Set<string>();
    const seenServiceKeys = new Set<string>();
    const seenPlanKeys = new Set<string>();
    const seenReviewKeys = new Set<string>();
    const seenApiKeys = new Set<string>();

    let securityPosture: SecurityPostureAudit | undefined = undefined;
    let rootPageCheerio: cheerio.CheerioAPI | null = null;
    let siteTitle = domain;
    let siteDescription = "";
    let totalLatency = 0;

    // 4. Ultra-Fast Parallel Concurrency Pipeline (Controlled Concurrency: 3 Workers)
    const CONCURRENCY_LIMIT = 3;
    let activeWorkers = 0;

    const processSinglePage = async (item: { url: string; depth: number }): Promise<void> => {
      const currentUrl = item.url;
      pagesAttempted++;

      await emitProgress(
        "fetching_page",
        `Fetching page (${pages.length + 1}/${maxPagesToCrawl}): ${currentUrl}`,
        currentUrl,
        crawlQueue.totalDiscovered,
        crawlQueue.size
      );

      // Check robots.txt permissions
      const isAllowedByRobots = RobotsSitemapService.isUrlAllowed(currentUrl, robotsData);
      if (!isAllowedByRobots) {
        pagesFailed++;
        warnings.push(`Robots.txt blocked access to ${currentUrl}`);
        pages.push({
          pageId: `page_${pages.length + 1}`,
          snapshotId,
          url: currentUrl,
          title: "Robots Blocked",
          crawlState: "ROBOTS_BLOCKED",
          pageType: "blocked",
          pageTypeConfidence: "high",
          httpStatus: 403,
          createdAt: Date.now(),
        });
        await emitProgress(
          "evaluating_categories",
          `Robots.txt restricted: ${currentUrl}`,
          currentUrl,
          crawlQueue.totalDiscovered,
          crawlQueue.size
        );
        return;
      }

      // Fetch with security validation and exponential retry
      const fetchResult = await this.fetchWithSecurityAndRetry(currentUrl);

      if ("errorState" in fetchResult) {
        pagesFailed++;
        warnings.push(`Crawl issue on ${currentUrl}: ${fetchResult.message}`);
        pages.push({
          pageId: `page_${pages.length + 1}`,
          snapshotId,
          url: currentUrl,
          crawlState: fetchResult.errorState,
          pageType: "error",
          createdAt: Date.now(),
        });
        await emitProgress(
          "evaluating_categories",
          `Fetch error (${fetchResult.errorState}) on ${currentUrl}`,
          currentUrl,
          crawlQueue.totalDiscovered,
          crawlQueue.size
        );
        return;
      }

      pagesSuccessful++;
      totalLatency += fetchResult.timingMs;

      // Security Audit (on root/initial domain response headers)
      if (!securityPosture && fetchResult.headers) {
        securityPosture = SecurityAuditService.evaluate(currentUrl, fetchResult.headers);
      }

      let html = fetchResult.html;
      let usedBrowser = false;
      let interceptedJson: Array<{ url: string; data: any }> = [];

      // Check if page requires dynamic JavaScript execution / SPA rendering
      if (BrowserRendererService.shouldUseBrowser(html, fetchResult.status)) {
        await emitProgress(
          "fetching_page",
          `Hydrating dynamic JavaScript & APIs via Headless Browser: ${currentUrl}`,
          currentUrl,
          crawlQueue.totalDiscovered,
          crawlQueue.size
        );

        try {
          const browserResult = await BrowserRendererService.renderPage(currentUrl, {
            abortSignal: options?.abortSignal,
            autoScroll: true,
          });

          if (browserResult.html && browserResult.html.length >= html.length) {
            html = browserResult.html;
            usedBrowser = true;
            interceptedJson = browserResult.interceptedJson;
            browserPageCount++;
            currentEngineName = "hybrid_browser";
            networkJsonCount += interceptedJson.length;
            lazyContentDetected = true;
          }
        } catch (bErr) {
          console.warn(`[CrawlerService] Headless browser fallback warning on ${currentUrl}:`, bErr);
        }
      }

      if (!usedBrowser) {
        staticPageCount++;
        currentEngineName = "fast_static";
      }

      const $ = cheerio.load(html);

      // Title & Description
      const pageTitle = $("title").text().trim() || $("meta[property='og:title']").attr("content") || domain;
      const pageDesc = $("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content") || "";

      if (!rootPageCheerio) {
        siteTitle = pageTitle;
        siteDescription = pageDesc;
        rootPageCheerio = $;
      }

      // 5. Deep Observable Extractions
      const content = ContentExtractorService.extract($, currentUrl, domain);
      const seo = SeoExtractorService.extract($, currentUrl, content.headings);
      const media = MediaExtractorService.extract($, currentUrl);
      const design = DesignExtractorService.extract($);
      const techList = TechDetectorService.detect($, html, fetchResult.headers);
      const hydration = SpaHydrationExtractorService.extract($, html);

      if (seo.structuredData && seo.structuredData.length > 0) {
        allStructuredDataItems.push(...seo.structuredData);
      }

      // 5b. Next-Gen Deep Business, Catalog & Testimonial Intelligence Extractions
      const pageProducts = ProductExtractorService.extract($, currentUrl, seo.structuredData, interceptedJson);
      const pagePricing = PricingExtractorService.extract($, currentUrl);
      const pageServices = ServicesExtractorService.extract($, currentUrl, seo.structuredData);
      const pageReviews = ReviewsExtractorService.extract($, currentUrl, seo.structuredData);

      for (const prod of pageProducts) {
        const pKey = (prod.name + (prod.sku || "")).toLowerCase().trim();
        if (!seenProductKeys.has(pKey)) {
          seenProductKeys.add(pKey);
          allExtractedProducts.push(prod);
        }
      }

      for (const srv of pageServices) {
        const sKey = srv.name.toLowerCase().trim();
        if (!seenServiceKeys.has(sKey)) {
          seenServiceKeys.add(sKey);
          allExtractedServices.push(srv);
        }
      }

      for (const plan of pagePricing) {
        const planKey = (plan.planName + (plan.billingCycle || "")).toLowerCase().trim();
        if (!seenPlanKeys.has(planKey)) {
          seenPlanKeys.add(planKey);
          allExtractedPricingPlans.push(plan);
        }
      }

      for (const rev of pageReviews) {
        const revKey = ((rev.author || "") + rev.reviewBody.slice(0, 40)).toLowerCase().trim();
        if (!seenReviewKeys.has(revKey)) {
          seenReviewKeys.add(revKey);
          allExtractedReviews.push(rev);
        }
      }

      // 5c. NEW: Reverse-Engineered Internal APIs & Integrations & Rich Media
      const pageApis = ApiHarvesterService.extract($, currentUrl, domain, html, interceptedJson);
      for (const api of pageApis) {
        const apiKey = `${api.method}:${api.endpoint}`.toLowerCase();
        if (!seenApiKeys.has(apiKey)) {
          seenApiKeys.add(apiKey);
          allDiscoveredApis.push(api);
        }
      }

      const pageIntegrations = IntegrationsDetectorService.detect($, html);
      for (const integ of pageIntegrations) {
        if (!allDetectedIntegrations.has(integ.name)) {
          allDetectedIntegrations.set(integ.name, integ);
        }
      }

      const pageRichMedia = RichMediaService.extract($, currentUrl);

      // Classify Page Type
      const classification = PageClassifierService.classify(
        currentUrl,
        pageTitle,
        content.headings.map((h) => h.text),
        seo.schemaOrgTypes
      );

      // Enrich content if SPA hydration yielded dynamic data
      if (hydration.hasHydrationState && content.paragraphs.length < 3 && hydration.paragraphs.length > 0) {
        content.paragraphs.push(...hydration.paragraphs.slice(0, 15));
      }
      if (hydration.headings.length > 0 && content.headings.length < 3) {
        hydration.headings.slice(0, 10).forEach((h, i) => {
          content.headings.push({ level: 2, text: h, selector: `hydration:h_${i + 1}`, section: "hydration" });
        });
      }

      // Enrich structured data and key-values if public network JSON was intercepted
      if (interceptedJson.length > 0) {
        if (!content.keyValues) content.keyValues = [];
        const seenKeys = new Set(content.keyValues.map((kv) => kv.key.toLowerCase()));

        for (const item of interceptedJson) {
          const rawData = item.data;
          if (rawData && typeof rawData === "object") {
            const candidateList = Array.isArray(rawData)
              ? rawData
              : rawData.items || rawData.products || rawData.data || rawData.posts || rawData.results;

            if (Array.isArray(candidateList)) {
              candidateList.slice(0, 20).forEach((record: any) => {
                if (record && typeof record === "object") {
                  const key = String(record.title || record.name || record.heading || record.id || "").trim();
                  const val = String(record.description || record.summary || record.price || record.url || "Observed from public network API").trim();
                  if (key && !seenKeys.has(key.toLowerCase())) {
                    seenKeys.add(key.toLowerCase());
                    content.keyValues!.push({
                      key: key.slice(0, 100),
                      value: val.slice(0, 250),
                    });
                  }
                }
              });
            }
          }
        }
      }

      // Detect if page was blocked by challenge or access restrictions
      const isChallengeBlocked =
        fetchResult.status === 403 ||
        html.toLowerCase().includes("just a moment...") ||
        html.toLowerCase().includes("cf-browser-verification") ||
        pageTitle.toLowerCase().includes("attention required") ||
        pageTitle.toLowerCase().includes("access denied");

      if (isChallengeBlocked) {
        warnings.push(`Access restricted or challenge page detected on ${currentUrl}`);
      }

      // Deduplication Tier 2 (Canonical) & Tier 3 (Content Hash)
      const contentHash = DeduplicatorService.computeContentHash(
        pageTitle,
        content.headings.map((h) => h.text).join(" "),
        content.paragraphs.join(" ")
      );

      const isCanonicalDup = deduplicator.isCanonicalDuplicate(seo.canonicalUrl, currentUrl);
      const isContentDup = deduplicator.isContentDuplicate(contentHash);

      if (isCanonicalDup || isContentDup) {
        return;
      }

      // Accumulate tokens & tech
      design.colors.palette.forEach((c) => aggregatedColors.add(c));
      if (design.typography.primaryFont) aggregatedFonts.add(design.typography.primaryFont);
      if (design.typography.headingFont) aggregatedFonts.add(design.typography.headingFont);

      for (const t of techList) {
        if (!aggregatedTechs.has(t.name)) {
          aggregatedTechs.set(t.name, t);
        }
      }

      // 6. Deep URL Discovery
      for (const link of content.links) {
        if (link.internal && !link.nofollow && UrlNormalizerService.isInternalDomain(link.href, domain)) {
          linkEdges.push({
            source: currentUrl,
            target: link.href,
            anchorText: link.text,
          });

          if (!linkNodesMap.has(currentUrl)) {
            linkNodesMap.set(currentUrl, { inDegree: 0, outDegree: 0, label: pageTitle });
          }
          linkNodesMap.get(currentUrl)!.outDegree++;

          if (!linkNodesMap.has(link.href)) {
            linkNodesMap.set(link.href, { inDegree: 0, outDegree: 0, label: link.text || link.href });
          }
          linkNodesMap.get(link.href)!.inDegree++;

          const location = (link.location || "body") as any;
          crawlQueue.enqueue(link.href, domain, location, item.depth + 1, currentUrl);
        }
      }

      // 7. Construct Full Rich Page Record
      const pageRecord: PageSnapshotRecord = {
        pageId: `page_${pages.length + 1}`,
        snapshotId,
        url: currentUrl,
        finalUrl: fetchResult.finalUrl,
        title: pageTitle,
        description: pageDesc,
        pageType: classification.pageType,
        pageTypeConfidence: classification.confidence,
        crawlState: isChallengeBlocked ? "ACCESS_RESTRICTED" : "SUCCESS",
        httpStatus: isChallengeBlocked ? 403 : fetchResult.status,
        contentType: fetchResult.headers.get("content-type") || "text/html",
        contentHash,
        redirectChain: fetchResult.redirectChain,
        timingMs: fetchResult.timingMs,
        content,
        structuredData: seo.structuredData,
        design: {
          fontFamilies: Array.from(new Set([design.typography.primaryFont, ...(design.typography.headingFont ? [design.typography.headingFont] : [])])),
          colors: design.colors.palette,
          layout: { mode: design.layoutMode, containerWidth: design.spacing.containerWidth },
          detectedComponents: design.detectedComponents,
        },
        seo: {
          canonicalUrl: seo.canonicalUrl,
          robotsDirective: seo.robotsDirective,
          language: seo.language,
          viewport: seo.viewport,
          charset: seo.charset,
          hreflang: seo.hreflang,
          ogTitle: seo.ogTitle,
          ogDescription: seo.ogDescription,
          ogImage: seo.ogImage,
          ogType: seo.ogType,
          ogSiteName: seo.ogSiteName,
          twitterCard: seo.twitterCard,
          twitterTitle: seo.twitterTitle,
          twitterDescription: seo.twitterDescription,
          twitterImage: seo.twitterImage,
          schemaOrgTypes: seo.schemaOrgTypes,
          audit: seo.audit,
        },
        media,
        navigation: {
          menuItems: content.links.filter((l) => l.location === "navigation").map((l) => ({ label: l.text, url: l.href })),
          footerItems: content.links.filter((l) => l.location === "footer").map((l) => ({ label: l.text, url: l.href })),
        },
        components: design.detectedComponents.map((c) => ({ name: c.name, type: c.type })),
        renderedWithBrowser: usedBrowser,
        interceptedJson: interceptedJson.length > 0 ? interceptedJson : undefined,
        products: pageProducts.length > 0 ? pageProducts : undefined,
        services: pageServices.length > 0 ? pageServices : undefined,
        pricingPlans: pagePricing.length > 0 ? pagePricing : undefined,
        reviews: pageReviews.length > 0 ? pageReviews : undefined,
        discoveredApis: pageApis.length > 0 ? pageApis : undefined,
        videos: pageRichMedia.videos.length > 0 ? pageRichMedia.videos : undefined,
        audios: pageRichMedia.audios.length > 0 ? pageRichMedia.audios : undefined,
        provenance: {
          sourceUrl: currentUrl,
          extractedAt: Date.now(),
          extractionMethod: usedBrowser ? "rendered_dom" : hydration.hasHydrationState ? "spa_hydration" : "cheerio_dom",
          status: "observed",
        },
        createdAt: Date.now(),
      };

      pages.push(pageRecord);

      await emitProgress(
        "evaluating_categories",
        `Analyzed page (${pages.length}/${maxPagesToCrawl}): ${pageTitle}`,
        currentUrl,
        crawlQueue.totalDiscovered,
        crawlQueue.size
      );
    };

    // Parallel Worker Pool Loop
    const workerLoop = async (): Promise<void> => {
      while (pages.length < maxPagesToCrawl && !options?.abortSignal?.aborted) {
        const nextItem = crawlQueue.dequeue();
        if (!nextItem) {
          if (activeWorkers > 0) {
            await new Promise((r) => setTimeout(r, 60));
            continue;
          }
          break;
        }

        const currentUrl = nextItem.url;
        if (deduplicator.hasVisitedUrl(currentUrl)) continue;
        deduplicator.markUrlVisited(currentUrl);

        activeWorkers++;
        try {
          await processSinglePage(nextItem);
        } finally {
          activeWorkers--;
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY_LIMIT }, () => workerLoop()));

    await emitProgress(
      "persisting_snapshot",
      `Finalizing snapshot & generating analysis report (${pages.length} page(s))...`,
      rootUrl,
      crawlQueue.totalDiscovered,
      0,
      96
    );

    // 8. Quality Report & Link Graph Assembly
    const crawlDurationMs = Date.now() - crawlStartTime;
    const avgLatency = pagesSuccessful > 0 ? Math.round(totalLatency / pagesSuccessful) : 0;
    const totalAssets = pages.reduce((acc, p) => acc + (p.media?.images?.length || 0) + (p.media?.svgs?.length || 0), 0);
    const totalStructuredData = pages.reduce((acc, p) => acc + (p.structuredData?.length || 0), 0);

    const qualityReport: CrawlQualityReport = {
      pagesDiscovered: crawlQueue.totalDiscovered,
      pagesAttempted,
      pagesSuccessful,
      pagesFailed,
      duplicatesSkipped: deduplicator.getDuplicatesSkipped(),
      extractionSuccessRatePct: pagesAttempted > 0 ? Math.round((pagesSuccessful / pagesAttempted) * 100) : 0,
      seoHealthScorePct: pages.length > 0
        ? Math.round(
            (pages.filter((p) => p.seo?.audit && !p.seo.audit.missingTitle && !p.seo.audit.missingH1).length / pages.length) * 100
          )
        : 100,
      structuredDataCount: totalStructuredData,
      averagePageLatencyMs: avgLatency,
      totalAssetsExtracted: totalAssets,
      crawlDurationMs,
      warnings,
    };

    const linkGraphNodes: LinkGraphNode[] = Array.from(linkNodesMap.entries()).slice(0, 30).map(([url, d]) => ({
      id: url,
      label: d.label,
      inDegree: d.inDegree,
      outDegree: d.outDegree,
    }));

    // Primary Colors & Fonts
    const palette = Array.from(aggregatedColors).slice(0, 10);
    const primaryColor = palette[0] || "#0f172a";
    const primaryFont = Array.from(aggregatedFonts)[0] || "Inter, sans-serif";

    // Aggregated Contact Info across all crawled pages
    const aggregatedEmails = Array.from(new Set(pages.flatMap((p) => p.content?.contactInfo?.emails || [])));
    const aggregatedPhones = Array.from(new Set(pages.flatMap((p) => p.content?.contactInfo?.phones || [])));
    const aggregatedAddresses = Array.from(new Set(pages.flatMap((p) => p.content?.contactInfo?.addresses || [])));
    const aggregatedSocialMap = new Map<string, string>();
    for (const p of pages) {
      for (const s of p.content?.contactInfo?.socialLinks || []) {
        if (!aggregatedSocialMap.has(s.platform)) {
          aggregatedSocialMap.set(s.platform, s.url);
        }
      }
    }
    const aggregatedSocialLinks = Array.from(aggregatedSocialMap.entries()).map(([platform, url]) => ({ platform, url }));

    const aggregatedContactInfo: PublicContactInfo = {
      emails: aggregatedEmails.slice(0, 10),
      phones: aggregatedPhones.slice(0, 10),
      socialLinks: aggregatedSocialLinks,
      addresses: aggregatedAddresses.slice(0, 5),
    };

    // Synthesize Business Profile from root page & aggregated structured entities
    const rootOrFallbackCheerio = rootPageCheerio || (pages.length > 0 ? cheerio.load("") : null);
    const businessProfile = rootOrFallbackCheerio
      ? BusinessExtractorService.extract(rootOrFallbackCheerio, rootUrl, domain, allStructuredDataItems, aggregatedContactInfo)
      : undefined;

    // Detect factual contradictions across pages
    const dataConflicts = ProvenanceTrackerService.detectConflicts(pages);

    // Calculate multi-factor mathematical completeness index
    const completenessReport = ProvenanceTrackerService.calculateCompleteness(
      pages,
      aggregatedContactInfo,
      !!businessProfile
    );

    // 9. Final Versioned Website Snapshot Record
    const snapshot: WebsiteSnapshotRecord = {
      id: snapshotId,
      websiteId,
      userId,
      url: rootUrl,
      domain,
      title: siteTitle,
      description: siteDescription || `Crawled intelligence snapshot for ${domain}`,
      status: pagesSuccessful > 0 ? (pagesFailed > 0 ? "partial" : "completed") : "failed",
      pageCount: pages.length,
      assetCount: totalAssets,
      technologies: Array.from(aggregatedTechs.values()),
      designTokens: {
        colors: {
          primary: primaryColor,
          secondary: palette[1] || "#3b82f6",
          palette,
        },
        typography: {
          primaryFont,
          headingFont: primaryFont,
        },
        spacing: { containerWidth: "1280px" },
        borders: { radius: "8px" },
      },
      schemaVersion: "2.0",
      snapshotVersion: 1,
      crawlJobId,
      robotsTxt: {
        allowed: robotsData.allowed,
        crawlDelay: robotsData.crawlDelay,
        sitemaps: robotsData.sitemaps,
      },
      sitemapsDiscovered: discoveredSitemapUrls.slice(0, 25),
      qualityReport,
      linkGraph: {
        nodes: linkGraphNodes,
        edges: linkEdges.slice(0, 60),
      },
      contactInfo: aggregatedContactInfo.emails?.length || aggregatedContactInfo.phones?.length || aggregatedContactInfo.addresses?.length
        ? aggregatedContactInfo
        : pages[0]?.content?.contactInfo,
      businessProfile,
      extractedProducts: allExtractedProducts.length > 0 ? allExtractedProducts : undefined,
      extractedServices: allExtractedServices.length > 0 ? allExtractedServices : undefined,
      extractedPricingPlans: allExtractedPricingPlans.length > 0 ? allExtractedPricingPlans : undefined,
      extractedReviews: allExtractedReviews.length > 0 ? allExtractedReviews : undefined,
      dataConflicts: dataConflicts.length > 0 ? dataConflicts : undefined,
      completenessReport,
      discoveredApis: allDiscoveredApis.length > 0 ? allDiscoveredApis : undefined,
      detectedIntegrations: allDetectedIntegrations.size > 0 ? Array.from(allDetectedIntegrations.values()) : undefined,
      richMediaMatrix: RichMediaService.aggregateMatrix(pages),
      securityPosture,
      analysisReport: CategoryScorerService.calculateReport(pages, pagesAttempted),
      engineStats: {
        staticPages: staticPageCount,
        browserRenderedPages: browserPageCount,
        networkResponsesCaptured: networkJsonCount,
        lazyContentDetected,
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // 10. Persist Snapshot with Dual-Fallback Storage
    await SnapshotDataService.saveSnapshot(snapshot, pages);

    // 11. Trigger AI / Gemini Analysis asynchronously
    AiAnalysisService.startAnalysisJob(userId, websiteId, snapshot, pages).catch((err) => {
      console.warn("[CrawlerService] AI Analysis trigger warning:", err);
    });

    await emitProgress(
      "completed",
      `Crawl completed successfully (${pagesSuccessful} pages analyzed, ${pagesFailed} failed)`,
      rootUrl,
      crawlQueue.totalDiscovered,
      0,
      100
    );

    return { snapshot, pages };
  }
}

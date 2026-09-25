import * as cheerio from "cheerio";
import {
  WebsiteSnapshotRecord,
  PageSnapshotRecord,
  PageCrawlState,
  CrawlQualityReport,
  LinkGraphNode,
  LinkGraphEdge,
  TechnologyEvidence,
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
    maxPagesToCrawl: number = 8
  ): Promise<CrawlResult> {
    const crawlStartTime = Date.now();
    const crawlJobId = `job_${generateSecureToken(16)}`;

    // 1. SSRF and Protocol Validation
    const ssrfResult = await SsrfGuardService.validateUrl(targetUrl);
    if (!ssrfResult.valid || !ssrfResult.normalizedUrl) {
      throw new Error(ssrfResult.error || "Invalid website URL");
    }

    const rootUrl = ssrfResult.normalizedUrl;
    const domain = UrlNormalizerService.extractDomain(rootUrl);

    const snapshotId = `snap_${generateSecureToken(16)}`;
    const websiteId = `site_${generateSecureToken(12)}`;

    // 2. Discover Robots.txt and XML Sitemaps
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

    let pagesAttempted = 0;
    let pagesSuccessful = 0;
    let pagesFailed = 0;
    const warnings: string[] = [];

    const pages: PageSnapshotRecord[] = [];
    const aggregatedColors = new Set<string>();
    const aggregatedFonts = new Set<string>();
    const aggregatedTechs: Map<string, TechnologyEvidence> = new Map();
    const linkEdges: LinkGraphEdge[] = [];
    const linkNodesMap = new Map<string, { inDegree: number; outDegree: number; label: string }>();

    let siteTitle = domain;
    let siteDescription = "";
    let totalLatency = 0;

    // 4. Crawl Loop with Controlled Priority Budget
    while (crawlQueue.size > 0 && pages.length < maxPagesToCrawl) {
      const nextItem = crawlQueue.dequeue();
      if (!nextItem) break;

      const currentUrl = nextItem.url;
      if (deduplicator.hasVisitedUrl(currentUrl)) continue;
      deduplicator.markUrlVisited(currentUrl);
      pagesAttempted++;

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
        continue;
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
        continue;
      }

      pagesSuccessful++;
      totalLatency += fetchResult.timingMs;

      const html = fetchResult.html;
      const $ = cheerio.load(html);

      // Title & Description
      const pageTitle = $("title").text().trim() || $("meta[property='og:title']").attr("content") || domain;
      const pageDesc = $("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content") || "";

      if (pages.length === 0) {
        siteTitle = pageTitle;
        siteDescription = pageDesc;
      }

      // 5. Deep Observable Extractions
      const content = ContentExtractorService.extract($, currentUrl, domain);
      const seo = SeoExtractorService.extract($, currentUrl, content.headings);
      const media = MediaExtractorService.extract($, currentUrl);
      const design = DesignExtractorService.extract($);
      const techList = TechDetectorService.detect($, html, fetchResult.headers);
      const hydration = SpaHydrationExtractorService.extract($, html);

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

      // Deduplication Tier 2 (Canonical) & Tier 3 (Content Hash)
      const contentHash = DeduplicatorService.computeContentHash(
        pageTitle,
        content.headings.map((h) => h.text).join(" "),
        content.paragraphs.join(" ")
      );

      const isCanonicalDup = deduplicator.isCanonicalDuplicate(seo.canonicalUrl, currentUrl);
      const isContentDup = deduplicator.isContentDuplicate(contentHash);

      if (isCanonicalDup || isContentDup) {
        // Skip adding as a unique crawled body to prevent bloating
        continue;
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

      // 6. Deep URL Discovery: Discover and queue new internal links using robust domain matching
      for (const link of content.links) {
        if (link.internal && !link.nofollow && UrlNormalizerService.isInternalDomain(link.href, domain)) {
          // Track Link Graph edge
          linkEdges.push({
            source: currentUrl,
            target: link.href,
            anchorText: link.text,
          });

          // Update node degrees
          if (!linkNodesMap.has(currentUrl)) {
            linkNodesMap.set(currentUrl, { inDegree: 0, outDegree: 0, label: pageTitle });
          }
          linkNodesMap.get(currentUrl)!.outDegree++;

          if (!linkNodesMap.has(link.href)) {
            linkNodesMap.set(link.href, { inDegree: 0, outDegree: 0, label: link.text || link.href });
          }
          linkNodesMap.get(link.href)!.inDegree++;

          // Enqueue with priority ranking
          const location = (link.location || "body") as any;
          crawlQueue.enqueue(link.href, domain, location, nextItem.depth + 1, currentUrl);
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
        crawlState: "SUCCESS",
        httpStatus: fetchResult.status,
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
        provenance: {
          sourceUrl: currentUrl,
          extractedAt: Date.now(),
          extractionMethod: hydration.hasHydrationState ? "spa_hydration" : "cheerio_dom",
          status: "observed",
        },
        createdAt: Date.now(),
      };

      pages.push(pageRecord);
    }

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
      contactInfo: pages[0]?.content?.contactInfo,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // 10. Persist Snapshot with Dual-Fallback Storage
    await SnapshotDataService.saveSnapshot(snapshot, pages);

    // 11. Trigger AI / Gemini Analysis asynchronously
    AiAnalysisService.startAnalysisJob(userId, websiteId, snapshot, pages).catch((err) => {
      console.warn("[CrawlerService] AI Analysis trigger warning:", err);
    });

    return { snapshot, pages };
  }
}

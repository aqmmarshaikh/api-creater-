import { UrlNormalizerService } from "./url-normalizer.service";

export interface QueuedUrlItem {
  url: string;
  sourceUrl?: string;
  priority: number;
  depth: number;
  discoveryMethod: "root" | "sitemap" | "navigation" | "body" | "footer";
}

export class CrawlQueueService {
  private queue: QueuedUrlItem[] = [];
  private enqueuedSet = new Set<string>();

  // File extensions that should NEVER be crawled as HTML web pages
  private static readonly ASSET_EXTENSIONS = new RegExp(
    "\\.(png|jpe?g|gif|svg|webp|avif|ico|bmp|tiff|pdf|docx?|xlsx?|pptx?|zip|gz|tar|rar|7z|mp4|webm|mov|mp3|wav|ogg|css|js|map|json|xml|txt|woff2?|eot|ttf|otf)(\\?.*)?$",
    "i"
  );

  // Path patterns to skip (auth, tracking, sessions, endless traps)
  private static readonly SKIP_PATTERNS = [
    /\/wp-json\//i,
    /\/wp-admin\//i,
    /\/login\b/i,
    /\/signin\b/i,
    /\/logout\b/i,
    /\/signout\b/i,
    /\/cart\b/i,
    /\/checkout\b/i,
    /\/my-account\b/i,
    /\/password-reset\b/i,
    /\/cdn-cgi\//i,
    /\/api\//i,
    /\/feed\/?$/i,
    /\/rss\/?$/i,
    /\/xmlrpc\.php/i,
  ];

  /**
   * Calculates strategic priority for a URL
   */
  public static calculatePriority(url: string, discoveryMethod: QueuedUrlItem["discoveryMethod"]): number {
    try {
      const parsed = new URL(url);
      const path = parsed.pathname.toLowerCase().replace(/\/$/, "");

      if (path === "" || path === "/" || path === "/index.html" || path === "/home") {
        return 100; // Homepage is highest priority
      }

      // Core High-Value Nav Pages
      if (
        path.startsWith("/about") ||
        path.startsWith("/contact") ||
        path.startsWith("/services") ||
        path.startsWith("/solutions") ||
        path.startsWith("/features") ||
        path.startsWith("/pricing") ||
        path.startsWith("/products")
      ) {
        return 85;
      }

      // Documentation, APIs, FAQs
      if (
        path.startsWith("/docs") ||
        path.startsWith("/documentation") ||
        path.startsWith("/faq") ||
        path.startsWith("/help") ||
        path.startsWith("/api")
      ) {
        return 75;
      }

      // Content & Stories
      if (path.startsWith("/blog") || path.startsWith("/news") || path.startsWith("/case-studies") || path.startsWith("/portfolio")) {
        return 60;
      }

      // Legal & Policies
      if (path.startsWith("/privacy") || path.startsWith("/terms") || path.startsWith("/legal") || path.startsWith("/security")) {
        return 40;
      }

      // Discovery Method bonus
      if (discoveryMethod === "navigation") return 70;
      if (discoveryMethod === "sitemap") return 55;

      return 35;
    } catch {
      return 20;
    }
  }

  /**
   * Tests if a URL is eligible for HTML crawling
   */
  public static isCrawlableHtmlUrl(url: string, rootDomain: string): boolean {
    if (!url || typeof url !== "string") return false;

    // Must be HTTP / HTTPS
    if (!url.startsWith("http://") && !url.startsWith("https://")) return false;

    // Must be internal to root domain
    if (!UrlNormalizerService.isInternalDomain(url, rootDomain)) return false;

    // Disallow static assets
    if (this.ASSET_EXTENSIONS.test(url)) return false;

    // Disallow sensitive/auth/utility endpoints
    for (const pattern of this.SKIP_PATTERNS) {
      if (pattern.test(url)) return false;
    }

    return true;
  }

  /**
   * Adds an item to the priority queue
   */
  public enqueue(
    rawUrl: string,
    rootDomain: string,
    discoveryMethod: QueuedUrlItem["discoveryMethod"] = "body",
    depth: number = 1,
    sourceUrl?: string
  ): boolean {
    const normalized = UrlNormalizerService.normalize(rawUrl);
    if (!normalized) return false;

    if (!CrawlQueueService.isCrawlableHtmlUrl(normalized, rootDomain)) {
      return false;
    }

    if (this.enqueuedSet.has(normalized)) {
      return false; // Already queued or processed
    }

    this.enqueuedSet.add(normalized);
    const priority = CrawlQueueService.calculatePriority(normalized, discoveryMethod);

    const item: QueuedUrlItem = {
      url: normalized,
      sourceUrl,
      priority,
      depth,
      discoveryMethod,
    };

    // Insert sorted by priority descending
    const insertIdx = this.queue.findIndex((q) => q.priority < item.priority);
    if (insertIdx === -1) {
      this.queue.push(item);
    } else {
      this.queue.splice(insertIdx, 0, item);
    }

    return true;
  }

  /**
   * Retrieves next highest priority item
   */
  public dequeue(): QueuedUrlItem | undefined {
    return this.queue.shift();
  }

  public get size(): number {
    return this.queue.length;
  }

  public get totalDiscovered(): number {
    return this.enqueuedSet.size;
  }
}

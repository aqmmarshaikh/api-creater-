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
  private categoryCounts = new Map<string, number>();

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
   * Identifies the semantic business category of a path for diversity balancing
   */
  public static categorizePath(path: string): string {
    const p = path.toLowerCase();
    if (p === "" || p === "/" || p === "/home" || p === "/index.html") return "homepage";
    if (p.startsWith("/about") || p.startsWith("/company") || p.startsWith("/story") || p.startsWith("/who-we-are")) return "about";
    if (p.startsWith("/contact") || p.startsWith("/reach-us") || p.startsWith("/get-in-touch") || p.startsWith("/locations")) return "contact";
    if (p.startsWith("/pricing") || p.startsWith("/plans") || p.startsWith("/rates") || p.startsWith("/membership")) return "pricing";
    if (p.startsWith("/services") || p.startsWith("/solutions") || p.startsWith("/capabilities") || p.startsWith("/what-we-do")) return "services";
    if (p.startsWith("/product") || p.startsWith("/shop") || p.startsWith("/store") || p.startsWith("/catalog") || p.startsWith("/collection") || p.startsWith("/item")) return "products";
    if (p.startsWith("/feature") || p.startsWith("/how-it-works") || p.startsWith("/why-us")) return "features";
    if (p.startsWith("/case-stud") || p.startsWith("/portfolio") || p.startsWith("/project") || p.startsWith("/customer") || p.startsWith("/client") || p.startsWith("/testimonial") || p.startsWith("/review")) return "social_proof";
    if (p.startsWith("/faq") || p.startsWith("/help") || p.startsWith("/support") || p.startsWith("/knowledge")) return "faq";
    if (p.startsWith("/doc") || p.startsWith("/api") || p.startsWith("/developer") || p.startsWith("/guide")) return "documentation";
    if (p.startsWith("/career") || p.startsWith("/job") || p.startsWith("/team") || p.startsWith("/leadership")) return "team";
    if (p.startsWith("/blog") || p.startsWith("/post") || p.startsWith("/news") || p.startsWith("/article") || p.startsWith("/insight")) return "blog";
    if (p.startsWith("/privacy") || p.startsWith("/term") || p.startsWith("/legal") || p.startsWith("/security") || p.startsWith("/refund") || p.startsWith("/shipping")) return "legal";
    return "general";
  }

  /**
   * Calculates strategic priority for a URL with intelligent business weighting
   */
  public static calculatePriority(
    url: string,
    discoveryMethod: QueuedUrlItem["discoveryMethod"],
    existingCategoryCount = 0
  ): number {
    try {
      const parsed = new URL(url);
      const path = parsed.pathname.toLowerCase().replace(/\/$/, "");
      const category = this.categorizePath(path);

      if (category === "homepage") {
        return 100; // Homepage is always authoritative anchor
      }

      let baseScore = 35;
      switch (category) {
        case "about":
        case "contact":
        case "pricing":
          baseScore = 90;
          break;
        case "services":
        case "products":
          baseScore = 88;
          break;
        case "features":
          baseScore = 84;
          break;
        case "social_proof":
          baseScore = 80;
          break;
        case "faq":
        case "documentation":
          baseScore = 78;
          break;
        case "team":
          baseScore = 70;
          break;
        case "blog":
          baseScore = 55;
          break;
        case "legal":
          baseScore = 42;
          break;
        default:
          baseScore = 35;
      }

      // Bonus for navigation discovery (curated by website creator)
      if (discoveryMethod === "navigation") baseScore += 8;
      else if (discoveryMethod === "sitemap") baseScore += 4;

      // Diversity penalty: If a category already has 2+ queued items, discount it
      // so unrepresented categories (like pricing, contact, services) are prioritized
      if (existingCategoryCount > 1) {
        baseScore -= Math.min(25, (existingCategoryCount - 1) * 8);
      }

      return Math.max(10, Math.min(100, baseScore));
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
    let category = "general";
    try {
      category = CrawlQueueService.categorizePath(new URL(normalized).pathname);
    } catch {}
    const existingCount = this.categoryCounts.get(category) || 0;
    this.categoryCounts.set(category, existingCount + 1);

    const priority = CrawlQueueService.calculatePriority(normalized, discoveryMethod, existingCount);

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

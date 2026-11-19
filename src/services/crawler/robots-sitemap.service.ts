import * as cheerio from "cheerio";
import { UrlNormalizerService } from "./url-normalizer.service";
import { SsrfGuardService } from "./ssrf-guard.service";

export interface RobotsTxtData {
  allowed: boolean;
  crawlDelay?: number;
  sitemaps: string[];
  disallowedPatterns: string[];
  allowedPatterns: string[];
}

export class RobotsSitemapService {
  /**
   * Fetches and parses /robots.txt from the website origin
   */
  public static async fetchRobotsTxt(rootUrl: string): Promise<RobotsTxtData> {
    const result: RobotsTxtData = {
      allowed: true,
      sitemaps: [],
      disallowedPatterns: [],
      allowedPatterns: [],
    };

    try {
      const origin = new URL(rootUrl).origin;
      const robotsUrl = `${origin}/robots.txt`;

      // SSRF check on robots.txt URL
      const ssrfCheck = await SsrfGuardService.validateUrl(robotsUrl);
      if (!ssrfCheck.valid) {
        return result;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const res = await SsrfGuardService.safeFetch(robotsUrl, {
        headers: {
          "User-Agent": "TechyBoy-Website-Intelligence-Engine/2.0 (+https://techyboy.dev)",
          "Accept": "text/plain,*/*",
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        return result;
      }

      const text = await res.text();
      const lines = text.split(/\r?\n/);
      let appliesToUs = false;

      for (const rawLine of lines) {
        const line = rawLine.split("#")[0].trim(); // Remove comments
        if (!line) continue;

        const separatorIdx = line.indexOf(":");
        if (separatorIdx === -1) continue;

        const directive = line.slice(0, separatorIdx).trim().toLowerCase();
        const value = line.slice(separatorIdx + 1).trim();

        if (directive === "user-agent") {
          const ua = value.toLowerCase();
          appliesToUs = ua === "*" || ua.includes("techyboy") || ua.includes("bot");
        } else if (directive === "sitemap" && value) {
          const normalized = UrlNormalizerService.normalize(value, origin);
          if (normalized && !result.sitemaps.includes(normalized)) {
            result.sitemaps.push(normalized);
          }
        } else if (appliesToUs) {
          if (directive === "disallow" && value) {
            result.disallowedPatterns.push(value);
          } else if (directive === "allow" && value) {
            result.allowedPatterns.push(value);
          } else if (directive === "crawl-delay") {
            const delay = parseFloat(value);
            if (!isNaN(delay)) result.crawlDelay = delay;
          }
        }
      }

      return result;
    } catch {
      return result;
    }
  }

  /**
   * Evaluates if a given URL path is disallowed by robots.txt rules
   */
  public static isUrlAllowed(urlStr: string, robots: RobotsTxtData): boolean {
    try {
      const parsed = new URL(urlStr);
      const path = parsed.pathname + (parsed.search || "");

      // Check explicit allows first (they take precedence in modern robots.txt)
      for (const pattern of robots.allowedPatterns) {
        if (this.matchesRobotsPattern(path, pattern)) {
          return true;
        }
      }

      // Check disallows
      for (const pattern of robots.disallowedPatterns) {
        if (this.matchesRobotsPattern(path, pattern)) {
          return false;
        }
      }

      return true;
    } catch {
      return true;
    }
  }

  private static matchesRobotsPattern(path: string, pattern: string): boolean {
    if (!pattern) return false;
    if (pattern === "/") return true;

    // Convert robots wildcard syntax to regex
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*");

    const regex = new RegExp(`^${escaped}`);
    return regex.test(path);
  }

  /**
   * Discovers URLs from declared and standard sitemap locations including index files
   */
  public static async discoverSitemapUrls(rootUrl: string, declaredSitemaps: string[] = [], maxUrls = 150): Promise<string[]> {
    const discovered = new Set<string>();
    const origin = new URL(rootUrl).origin;
    const rootDomain = UrlNormalizerService.extractDomain(rootUrl);

    // Standard candidate sitemap paths (including WordPress, Shopify, Yoast, and WooCommerce)
    const candidateSitemaps = [...declaredSitemaps];
    candidateSitemaps.push(`${origin}/sitemap.xml`);
    candidateSitemaps.push(`${origin}/sitemap_index.xml`);
    candidateSitemaps.push(`${origin}/sitemap-index.xml`);
    candidateSitemaps.push(`${origin}/wp-sitemap.xml`);
    candidateSitemaps.push(`${origin}/page-sitemap.xml`);
    candidateSitemaps.push(`${origin}/product-sitemap.xml`);
    candidateSitemaps.push(`${origin}/sitemap_products_1.xml`);
    candidateSitemaps.push(`${origin}/sitemap_pages_1.xml`);
    candidateSitemaps.push(`${origin}/sitemaps.xml`);
    candidateSitemaps.push(`${origin}/sitemap/sitemap.xml`);

    const uniqueCandidates = Array.from(new Set(candidateSitemaps)).slice(0, 12);
    const visitedSitemaps = new Set<string>();

    for (const sitemapUrl of uniqueCandidates) {
      if (discovered.size >= maxUrls) break;
      if (visitedSitemaps.has(sitemapUrl)) continue;
      visitedSitemaps.add(sitemapUrl);

      const sitemapCheck = await SsrfGuardService.validateUrl(sitemapUrl);
      if (!sitemapCheck.valid) continue;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);

        const res = await SsrfGuardService.safeFetch(sitemapUrl, {
          headers: {
            "User-Agent": "TechyBoy-Website-Intelligence-Engine/2.0 (+https://techyboy.dev)",
            "Accept": "application/xml,text/xml,application/xhtml+xml,*/*",
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!res.ok) continue;

        const xml = await res.text();
        const $ = cheerio.load(xml, { xmlMode: true });

        // 1. Direct <url><loc> entries (handles namespaces gracefully)
        $("url loc, loc").each((_, el) => {
          if (discovered.size >= maxUrls) return false;
          // Check if parent is a url or child of url
          const parentTag = $(el).parent().prop("tagName")?.toLowerCase() || "";
          if (parentTag.includes("url") || parentTag === "") {
            const loc = $(el).text().trim();
            const normalized = UrlNormalizerService.normalize(loc, origin);
            if (normalized && UrlNormalizerService.isInternalDomain(normalized, rootDomain)) {
              discovered.add(normalized);
            }
          }
        });

        // 2. Sitemap index files: <sitemap><loc>
        const childSitemaps: string[] = [];
        $("sitemap loc").each((_, el) => {
          const childLoc = $(el).text().trim();
          const normalized = UrlNormalizerService.normalize(childLoc, origin);
          if (normalized && !visitedSitemaps.has(normalized)) {
            childSitemaps.push(normalized);
          }
        });

        // Sort child sitemaps to prioritize core pages & products over tags/authors
        childSitemaps.sort((a, b) => {
          const aPriority = /page|product|service/i.test(a) ? 2 : /post|blog/i.test(a) ? 1 : 0;
          const bPriority = /page|product|service/i.test(b) ? 2 : /post|blog/i.test(b) ? 1 : 0;
          return bPriority - aPriority;
        });

        // Recursively crawl up to 10 child sitemaps
        for (const childUrl of childSitemaps.slice(0, 10)) {
          if (discovered.size >= maxUrls) break;
          if (visitedSitemaps.has(childUrl)) continue;
          visitedSitemaps.add(childUrl);

          const childCheck = await SsrfGuardService.validateUrl(childUrl);
          if (!childCheck.valid) continue;

          try {
            const childController = new AbortController();
            const childTimeout = setTimeout(() => childController.abort(), 4000);
            const childRes = await SsrfGuardService.safeFetch(childUrl, {
              headers: { "User-Agent": "TechyBoy-Website-Intelligence-Engine/2.0 (+https://techyboy.dev)" },
              signal: childController.signal,
            });
            clearTimeout(childTimeout);

            if (childRes.ok) {
              const childXml = await childRes.text();
              const child$ = cheerio.load(childXml, { xmlMode: true });
              child$("url loc, loc").each((_, el) => {
                if (discovered.size >= maxUrls) return false;
                const loc = child$(el).text().trim();
                const normalized = UrlNormalizerService.normalize(loc, origin);
                if (normalized && UrlNormalizerService.isInternalDomain(normalized, rootDomain)) {
                  discovered.add(normalized);
                }
              });
            }
          } catch {}
        }
      } catch {}
    }

    return Array.from(discovered);
  }
}

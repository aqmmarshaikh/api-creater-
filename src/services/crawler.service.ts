import * as cheerio from "cheerio";
import { WebsiteSnapshotRecord, PageSnapshotRecord } from "@/types/snapshot";
import { SnapshotDataService } from "./snapshot-data.service";
import { AiAnalysisService } from "./ai-analysis.service";
import { generateSecureToken } from "@/lib/security/crypto";

export interface CrawlResult {
  snapshot: WebsiteSnapshotRecord;
  pages: PageSnapshotRecord[];
}

export class CrawlerService {
  private static isPrivateIpOrHost(hostname: string): boolean {
    const lower = hostname.toLowerCase().trim();
    if (
      lower === "localhost" ||
      lower.endsWith(".localhost") ||
      lower.endsWith(".local") ||
      lower === "127.0.0.1" ||
      lower === "0.0.0.0" ||
      lower === "::1" ||
      lower === "169.254.169.254" // Cloud metadata
    ) {
      return true;
    }
    // Check IPv4 private ranges (10.x, 172.16-31.x, 192.168.x)
    const ipv4Match = lower.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (ipv4Match) {
      const [_, a, b] = ipv4Match.map(Number);
      if (a === 10) return true;
      if (a === 127) return true;
      if (a === 192 && b === 168) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
    }
    return false;
  }

  /**
   * Normalize and validate URL to prevent SSRF
   */
  public static validateUrl(inputUrl: string): { valid: boolean; normalizedUrl?: string; error?: string } {
    try {
      let target = inputUrl.trim();
      if (!target.startsWith("http://") && !target.startsWith("https://")) {
        target = `https://${target}`;
      }

      const parsed = new URL(target);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { valid: false, error: "Only HTTP and HTTPS protocols are supported." };
      }

      if (this.isPrivateIpOrHost(parsed.hostname)) {
        return { valid: false, error: "Access to private or local networks is forbidden (SSRF protection)." };
      }

      return { valid: true, normalizedUrl: parsed.origin + parsed.pathname };
    } catch (e: any) {
      return { valid: false, error: "Invalid website URL format." };
    }
  }

  /**
   * Crawl a public website and extract DOM, design tokens, SEO, and content
   */
  public static async crawlWebsite(
    targetUrl: string,
    userId: string,
    maxPagesToCrawl: number = 5
  ): Promise<CrawlResult> {
    const validation = this.validateUrl(targetUrl);
    if (!validation.valid || !validation.normalizedUrl) {
      throw new Error(validation.error || "Invalid URL");
    }

    const rootUrl = validation.normalizedUrl;
    const origin = new URL(rootUrl).origin;
    const domain = new URL(rootUrl).hostname.replace(/^www\./, "");
    const snapshotId = `snap_${generateSecureToken(16)}`;
    const websiteId = `site_${generateSecureToken(12)}`;

    const visitedUrls = new Set<string>();
    const queue: string[] = [rootUrl];
    const pages: PageSnapshotRecord[] = [];

    const discoveredColors = new Set<string>();
    const discoveredFonts = new Set<string>();
    const detectedTechs: Array<{ name: string; category: string; confidence?: string }> = [];

    let siteTitle = domain;
    let siteDescription = "";

    while (queue.length > 0 && pages.length < maxPagesToCrawl) {
      const currentUrl = queue.shift()!;
      if (visitedUrls.has(currentUrl)) continue;
      visitedUrls.add(currentUrl);

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s timeout per page

        const response = await fetch(currentUrl, {
          headers: {
            "User-Agent": "TechyBoy-Website-Intelligence-Engine/1.0 (+https://techyboy.dev)",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) continue;

        const html = await response.text();
        const $ = cheerio.load(html);

        const pageTitle = $("title").text().trim() || $("meta[property='og:title']").attr("content") || domain;
        const pageDesc = $("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content") || "";

        if (pages.length === 0) {
          siteTitle = pageTitle;
          siteDescription = pageDesc;
        }

        // Technology Detection
        if (html.includes("__NEXT_DATA__") || html.includes("/_next/")) {
          if (!detectedTechs.some((t) => t.name === "Next.js")) detectedTechs.push({ name: "Next.js", category: "Framework" });
        }
        if (html.includes("react") || html.includes("_react")) {
          if (!detectedTechs.some((t) => t.name === "React")) detectedTechs.push({ name: "React", category: "UI Library" });
        }
        if (html.includes("tailwind") || html.includes("tw-")) {
          if (!detectedTechs.some((t) => t.name === "Tailwind CSS")) detectedTechs.push({ name: "Tailwind CSS", category: "CSS Framework" });
        }
        if (html.includes("googletagmanager.com") || html.includes("google-analytics.com")) {
          if (!detectedTechs.some((t) => t.name === "Google Analytics")) detectedTechs.push({ name: "Google Analytics", category: "Analytics" });
        }
        if (html.includes("cloudflare") || response.headers.get("server")?.includes("cloudflare")) {
          if (!detectedTechs.some((t) => t.name === "Cloudflare")) detectedTechs.push({ name: "Cloudflare", category: "CDN / Security" });
        }

        // Design Tokens (Colors & Fonts from styles & inline attributes)
        $("style").each((_, el) => {
          const css = $(el).text();
          const hexMatches = css.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g);
          if (hexMatches) {
            hexMatches.slice(0, 10).forEach((c) => discoveredColors.add(c.toLowerCase()));
          }
          const fontMatches = css.match(/font-family\s*:\s*([^;\}]+)/gi);
          if (fontMatches) {
            fontMatches.forEach((f) => {
              const fontName = f.replace(/font-family\s*:\s*/i, "").split(",")[0].replace(/['"]/g, "").trim();
              if (fontName && fontName.length < 30 && !fontName.includes("var(")) {
                discoveredFonts.add(fontName);
              }
            });
          }
        });

        // Content Extraction
        const headings: Array<{ level: number; text: string }> = [];
        $("h1, h2, h3, h4").each((_, el) => {
          const tag = el.tagName.toLowerCase();
          const text = $(el).text().replace(/\s+/g, " ").trim();
          if (text.length > 2 && text.length < 200) {
            headings.push({ level: parseInt(tag.replace("h", ""), 10), text });
          }
        });

        const paragraphs: string[] = [];
        $("p").each((_, el) => {
          const text = $(el).text().replace(/\s+/g, " ").trim();
          if (text.length > 20 && text.length < 500) {
            paragraphs.push(text);
          }
        });

        const buttons: Array<{ text: string; href?: string }> = [];
        $("button, a.btn, a[role='button'], a.button").each((_, el) => {
          const text = $(el).text().replace(/\s+/g, " ").trim();
          const href = $(el).attr("href");
          if (text.length > 1 && text.length < 40) {
            buttons.push({ text, href });
          }
        });

        const links: Array<{ text: string; href: string }> = [];
        $("a[href]").each((_, el) => {
          const href = $(el).attr("href");
          const text = $(el).text().replace(/\s+/g, " ").trim();
          if (href && !href.startsWith("#") && !href.startsWith("javascript:")) {
            try {
              const fullUrl = new URL(href, currentUrl).href;
              links.push({ text: text.slice(0, 50), href: fullUrl });

              // If internal and within domain, queue for crawl
              if (fullUrl.startsWith(origin) && !visitedUrls.has(fullUrl) && !queue.includes(fullUrl)) {
                queue.push(fullUrl);
              }
            } catch {}
          }
        });

        const faqs: Array<{ question: string; answer: string }> = [];
        $("details").each((_, el) => {
          const q = $(el).find("summary").text().trim();
          const a = $(el).clone().children("summary").remove().end().text().trim();
          if (q && a) faqs.push({ question: q, answer: a.slice(0, 300) });
        });

        const forms: Array<{ formId?: string; fields?: Array<{ name: string; type?: string }> }> = [];
        $("form").each((i, el) => {
          const formId = $(el).attr("id") || `form_${i + 1}`;
          const fields: Array<{ name: string; type?: string }> = [];
          $(el).find("input, select, textarea").each((_, field) => {
            const name = $(field).attr("name") || $(field).attr("placeholder") || $(field).attr("type") || "input";
            const type = $(field).attr("type") || field.tagName.toLowerCase();
            if (type !== "hidden") fields.push({ name, type });
          });
          forms.push({ formId, fields });
        });

        const images: Array<{ url: string; alt?: string; width?: number; height?: number }> = [];
        $("img[src]").each((_, el) => {
          const src = $(el).attr("src");
          if (src && !src.startsWith("data:")) {
            try {
              const fullSrc = new URL(src, currentUrl).href;
              images.push({
                url: fullSrc,
                alt: $(el).attr("alt") || "",
                width: parseInt($(el).attr("width") || "0", 10) || undefined,
                height: parseInt($(el).attr("height") || "0", 10) || undefined,
              });
            } catch {}
          }
        });

        const svgs: Array<{ name?: string }> = [];
        $("svg").each((i, el) => {
          const ariaLabel = $(el).attr("aria-label") || $(el).attr("class") || `icon_${i + 1}`;
          svgs.push({ name: ariaLabel.slice(0, 30) });
        });

        const pageRecord: PageSnapshotRecord = {
          pageId: `page_${pages.length + 1}`,
          snapshotId,
          url: currentUrl,
          title: pageTitle,
          description: pageDesc,
          content: {
            headings: headings.slice(0, 30),
            paragraphs: paragraphs.slice(0, 30),
            buttons: buttons.slice(0, 20),
            links: links.slice(0, 40),
            faqs: faqs.slice(0, 10),
            forms: forms.slice(0, 5),
          },
          design: {
            fontFamilies: Array.from(discoveredFonts).slice(0, 3),
            colors: Array.from(discoveredColors).slice(0, 8),
          },
          seo: {
            canonicalUrl: $("link[rel='canonical']").attr("href") || currentUrl,
            robotsDirective: $("meta[name='robots']").attr("content") || "index, follow",
            ogTitle: $("meta[property='og:title']").attr("content"),
            ogDescription: $("meta[property='og:description']").attr("content"),
            ogImage: $("meta[property='og:image']").attr("content"),
            twitterCard: $("meta[name='twitter:card']").attr("content"),
          },
          media: {
            images: images.slice(0, 30),
            svgs: svgs.slice(0, 20),
          },
          createdAt: Date.now(),
        };

        pages.push(pageRecord);
      } catch (err) {
        console.warn(`[CrawlerService] Failed to crawl ${currentUrl}:`, err);
      }
    }

    // Default fallbacks if no CSS extracted
    const primaryColor = Array.from(discoveredColors)[0] || "#0f172a";
    const primaryFont = Array.from(discoveredFonts)[0] || "Inter, sans-serif";

    const snapshot: WebsiteSnapshotRecord = {
      id: snapshotId,
      websiteId,
      userId,
      url: rootUrl,
      domain,
      title: siteTitle,
      description: siteDescription || `Crawled intelligence snapshot for ${domain}`,
      status: pages.length > 0 ? "completed" : "failed",
      pageCount: pages.length,
      assetCount: pages.reduce((acc, p) => acc + (p.media?.images?.length || 0) + (p.media?.svgs?.length || 0), 0),
      technologies: detectedTechs.length > 0 ? detectedTechs : [{ name: "Modern Web", category: "Framework" }],
      designTokens: {
        colors: {
          primary: primaryColor,
          palette: Array.from(discoveredColors).slice(0, 10),
        },
        typography: {
          primaryFont,
          headingFont: primaryFont,
        },
        spacing: { containerWidth: "1280px" },
        borders: { radius: "8px" },
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // Save to memory / snapshot storage
    await SnapshotDataService.saveSnapshot(snapshot, pages);

    // Trigger AI Analysis in background
    AiAnalysisService.startAnalysisJob(userId, websiteId, snapshot, pages).catch((err) => {
      console.warn("[CrawlerService] AI Analysis trigger warning:", err);
    });

    return { snapshot, pages };
  }
}

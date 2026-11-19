import * as cheerio from "cheerio";
import { CrawlerService } from "../crawler.service";
import { BrowserRendererService } from "../crawler/browser-renderer.service";
import { DesignExtractorService } from "../crawler/design-extractor.service";
import { MediaExtractorService } from "../crawler/media-extractor.service";
import { ApiHarvesterService } from "../crawler/api-harvester.service";
import { TechDetectorService } from "../crawler/tech-detector.service";
import { SsrfGuardService } from "../crawler/ssrf-guard.service";
import { AdminDataService } from "../admin-data.service";
import {
  SinglePageBlueprint,
  ExtractedSection,
  ExtractedButton,
  ExtractedSectionItem,
  SinglePageDesignTokens,
} from "@/types/site-cloner";

export class SinglePageHarvesterService {
  /**
   * Harvests ONLY the specified single URL with deep reverse engineering.
   * Zero multi-page crawling: 100% focused on capturing the EXACT rendered DOM,
   * CSS stylesheets, fonts, and vector assets.
   */
  public static async harvest(targetUrl: string): Promise<SinglePageBlueprint> {
    const ssrfResult = await SsrfGuardService.validateUrl(targetUrl);
    if (!ssrfResult.valid || !ssrfResult.normalizedUrl) {
      // Log blocked malicious probe to Admin Security Shield
      AdminDataService.recordSecurityThreat({
        type: "SSRF_PROBE",
        severity: "HIGH",
        message: ssrfResult.error || "Blocked restricted SSRF probe in CloneForge harvester",
        targetUrl,
        timestamp: Date.now(),
      }).catch(() => {});

      throw new Error(ssrfResult.error || "Invalid or restricted URL provided for single page recreation.");
    }

    const cleanUrl = ssrfResult.normalizedUrl;
    const parsedUrl = new URL(cleanUrl);
    const domain = parsedUrl.hostname;
    const origin = parsedUrl.origin;

    // 1. Fetch raw HTML
    let html = "";
    let statusCode = 200;

    try {
      const response = await fetch(cleanUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });

      statusCode = response.status;
      html = await response.text();
    } catch (err: any) {
      console.warn(`[SinglePageHarvester] Direct fetch failed, trying browser renderer: ${err.message}`);
    }

    // 2. Headless Chromium Render for complete JS hydration & dynamic DOM
    if (!html || BrowserRendererService.shouldUseBrowser(html, statusCode)) {
      try {
        const browserRes = await BrowserRendererService.renderPage(cleanUrl, { timeoutMs: 25000 });
        if (browserRes && browserRes.html && browserRes.html.length > html.length) {
          html = browserRes.html;
        }
      } catch (browserErr: any) {
        console.warn(`[SinglePageHarvester] Browser render fallback warning: ${browserErr.message}`);
      }
    }

    if (!html || html.trim().length === 0) {
      throw new Error(`Unable to fetch HTML content from ${cleanUrl}. The website may be offline or blocking requests.`);
    }

    // 3. Deep Cheerio parsing & URL normalization to Absolute
    const $ = cheerio.load(html);

    // Resolve all relative URLs to absolute URLs so assets load 100% identically!
    const toAbsolute = (rel: string): string => {
      if (!rel) return "";
      try {
        return new URL(rel, cleanUrl).href;
      } catch {
        return rel;
      }
    };

    $("img").each((_, el) => {
      const src = $(el).attr("src");
      if (src && !src.startsWith("data:") && !src.startsWith("http")) {
        $(el).attr("src", toAbsolute(src));
      }
      const dataSrc = $(el).attr("data-src") || $(el).attr("data-lazy-src");
      if (dataSrc && !dataSrc.startsWith("data:") && !dataSrc.startsWith("http")) {
        $(el).attr("src", toAbsolute(dataSrc));
      }
      const srcset = $(el).attr("srcset");
      if (srcset) {
        const absSrcset = srcset
          .split(",")
          .map((part) => {
            const trimmed = part.trim();
            const [url, size] = trimmed.split(/\s+/);
            return url ? `${toAbsolute(url)} ${size || ""}`.trim() : part;
          })
          .join(", ");
        $(el).attr("srcset", absSrcset);
      }
    });

    $("source").each((_, el) => {
      const srcset = $(el).attr("srcset");
      if (srcset) {
        const absSrcset = srcset
          .split(",")
          .map((part) => {
            const trimmed = part.trim();
            const [url, size] = trimmed.split(/\s+/);
            return url ? `${toAbsolute(url)} ${size || ""}`.trim() : part;
          })
          .join(", ");
        $(el).attr("srcset", absSrcset);
      }
    });

    $("a").each((_, el) => {
      const href = $(el).attr("href");
      if (href && !href.startsWith("#") && !href.startsWith("http") && !href.startsWith("mailto:") && !href.startsWith("tel:")) {
        $(el).attr("href", toAbsolute(href));
      }
    });

    // 4. Extract Stylesheets & Custom CSS (Inline + Fetch External CSS bundles!)
    const headLinks: string[] = [];
    const externalCssUrls: string[] = [];
    $('link[rel*="stylesheet"], link[rel*="preload"]').each((_, el) => {
      const href = $(el).attr("href");
      if (href) {
        const absHref = toAbsolute(href);
        headLinks.push(absHref);
        if ($(el).attr("rel")?.includes("stylesheet")) {
          externalCssUrls.push(absHref);
        }
      }
    });

    const customStyles: string[] = [];
    $("style").each((_, el) => {
      let css = $(el).text();
      // Replace relative url(/...) with absolute in CSS
      css = css.replace(/url\((['"]?)(?!data:|http|\/\/)(.*?)\1\)/gi, (_, quote, path) => {
        return `url(${quote}${toAbsolute(path)}${quote})`;
      });
      if (css.trim()) {
        customStyles.push(css);
      }
    });

    // CRITICAL: Fetch external linked stylesheets (like style.css) so 100% of the CSS rules are inlined!
    for (const cssUrl of externalCssUrls.slice(0, 6)) {
      try {
        const cssRes = await fetch(cssUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
          },
          signal: AbortSignal.timeout(6000),
        });
        if (cssRes.ok) {
          let extCss = await cssRes.text();
          if (extCss && extCss.length < 500000) {
            // Resolve relative url(...) inside external CSS to absolute
            extCss = extCss.replace(/url\((['"]?)(?!data:|http|\/\/)(.*?)\1\)/gi, (_, quote, path) => {
              try {
                const absUrl = new URL(path, cssUrl).href;
                return `url(${quote}${absUrl}${quote})`;
              } catch {
                return `url(${quote}${path}${quote})`;
              }
            });
            customStyles.push(extCss);
          }
        }
      } catch (err: any) {
        console.warn(`[SinglePageHarvester] Note: External stylesheet ${cssUrl} fetch skipped: ${err.message}`);
      }
    }

    // Metadata
    const title =
      $('meta[property="og:title"]').attr("content") ||
      $("title").text().trim() ||
      $('meta[name="twitter:title"]').attr("content") ||
      domain;

    const description =
      $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      $('meta[name="twitter:description"]').attr("content") ||
      "";

    // Design Tokens & Color Palette
    const designData = DesignExtractorService.extract($);
    const designTokens: SinglePageDesignTokens = {
      primaryColor: designData.colors.primary || "#3b82f6",
      secondaryColor: designData.colors.secondary || "#10b981",
      accentColor: designData.colors.accent || "#6366f1",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      fontFamily: designData.typography.primaryFont || "Inter, system-ui, sans-serif",
      borderRadius: designData.borders.radius || "0.5rem",
      palette: designData.colors.palette.slice(0, 8),
    };

    headLinks.forEach((link) => {
      if (link.includes("fonts.googleapis.com")) {
        designTokens.fontUrl = link;
      }
    });

    // 5. Extract Semantic Layout Segments (Header, Main, Footer)
    // Remove script tags and telemetry from DOM before extracting JSX
    $("script, noscript, iframe, #webpack-dev-server-client-overlay").remove();

    const $header = $("header, nav, [role='banner'], [class*='header'], [class*='nav']").first();
    const $footer = $("footer, [role='contentinfo'], [class*='footer']").last();

    let headerHtml = "";
    if ($header.length > 0) {
      headerHtml = $.html($header) || "";
    }

    let footerHtml = "";
    if ($footer.length > 0) {
      footerHtml = $.html($footer) || "";
    }

    // Main content: either <main> or the body without header and footer
    const $main = $("main, [role='main'], #main, #content").first();
    let mainHtml = "";
    if ($main.length > 0) {
      mainHtml = $.html($main) || "";
    } else {
      // Clone body and remove header & footer to get main
      const $bodyClone = $("body").clone();
      $bodyClone.find("header, nav, footer, script").remove();
      mainHtml = $bodyClone.html() || "";
    }

    const bodyHtml = $("body").html() || "";
    const rawHtml = $.html();

    // Tech Stack & APIs
    const techEvidence = TechDetectorService.detect($, html);
    const techStackDetected = techEvidence.map((t) => t.name);

    const apiEvidence = ApiHarvesterService.extract($, cleanUrl, domain, html, []);
    const discoveredEndpoints = apiEvidence.map((a) => ({
      path: a.endpoint,
      method: a.method,
      purpose: a.category,
    }));

    const mediaExtraction = MediaExtractorService.extract($, cleanUrl);
    const extractedSvgs = (mediaExtraction.svgs || []).slice(0, 50).map((s) => ({
      name: s.name || "Vector Icon",
      markup: s.content || "",
    }));

    const extractedImages = (mediaExtraction.images || []).slice(0, 40).map((img) => ({
      url: toAbsolute(img.url),
      alt: img.alt || "Website asset",
    }));

    // Sections breakdown for backward compatibility
    const sections: ExtractedSection[] = [];
    if (headerHtml) {
      sections.push({
        id: "section-navbar",
        type: "navbar",
        heading: title,
        subheading: "",
        paragraphs: [],
        buttons: [],
        images: [],
        svgIcons: extractedSvgs.slice(0, 3),
        items: [],
        rawClasses: [],
      });
    }

    sections.push({
      id: "section-main",
      type: "hero",
      heading: title,
      subheading: description,
      paragraphs: [description],
      buttons: [],
      images: extractedImages.slice(0, 2).map((img) => ({ src: img.url, alt: img.alt })),
      svgIcons: extractedSvgs.slice(0, 5),
      items: [],
      rawClasses: [],
    });

    if (footerHtml) {
      sections.push({
        id: "section-footer",
        type: "footer",
        heading: domain,
        subheading: "",
        paragraphs: [],
        buttons: [],
        images: [],
        svgIcons: [],
        items: [],
        rawClasses: [],
      });
    }

    return {
      url: cleanUrl,
      domain,
      title,
      description,
      designTokens,
      sections,
      extractedSvgs,
      extractedImages,
      discoveredEndpoints,
      techStackDetected,
      rawHtml,
      bodyHtml,
      headLinks,
      customStyles,
      headerHtml,
      mainHtml,
      footerHtml,
    };
  }
}

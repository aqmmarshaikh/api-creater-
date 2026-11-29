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

const BROWSER_NAVIGATION_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
  "Accept-Language": "en-US,en;q=0.9",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Upgrade-Insecure-Requests": "1",
};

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

    // 1. High-Fidelity Headless Chromium Engine (Primary Pipeline for Exact Visual Re-creation)
    let html = "";
    let initialRawHtml = "";
    let statusCode = 200;
    let browserHydrated = false;

    // Quick parallel fetch to capture the original raw HTML structure (used for dynamic engine detection)
    try {
      const rawRes = await fetch(cleanUrl, {
        headers: BROWSER_NAVIGATION_HEADERS,
        redirect: "follow",
        signal: AbortSignal.timeout(6000),
      });
      if (rawRes.ok) {
        initialRawHtml = await rawRes.text();
      }
    } catch {}

    let browserStylesheets: string[] = [];
    try {
      const browserRes = await BrowserRendererService.renderPage(cleanUrl, {
        timeoutMs: 45000,
        autoScroll: true,
        scrollDepthPx: 7500,
        deepImageHydration: true,
      });

      // Strict Anti-Bot / WAF Shield Check
      if (browserRes && browserRes.isSecurityBlocked) {
        const secError: any = new Error(
          `Target website is protected by active anti-bot security (${browserRes.securityReason || "WAF Policy"}). To ensure code integrity and prevent incomplete output, automated code extraction was safely halted.`
        );
        secError.isSecurityBlocked = true;
        secError.securityReason = browserRes.securityReason;
        throw secError;
      }

      if (browserRes && browserRes.html && browserRes.html.trim().length > 200) {
        html = browserRes.html;
        statusCode = browserRes.statusCode;
        browserHydrated = true;
        if (browserRes.extractedStylesheets && browserRes.extractedStylesheets.length > 0) {
          browserStylesheets = browserRes.extractedStylesheets;
        }
      }
    } catch (browserErr: any) {
      if (browserErr?.isSecurityBlocked) {
        throw browserErr;
      }
      console.warn(`[SinglePageHarvester] Headless browser execution note: ${browserErr.message}. Falling back to deep HTTP fetch.`);
    }

    // 2. Fallback to resilient HTTP Fetch if headless browser was unavailable
    if (!html || html.trim().length === 0) {
      try {
        const response = await fetch(cleanUrl, {
          headers: BROWSER_NAVIGATION_HEADERS,
          redirect: "follow",
          signal: AbortSignal.timeout(15000),
        });

        statusCode = response.status;
        html = await response.text();

        // Check fallback response for anti-bot blocking
        const lowerHtml = (html || "").toLowerCase().slice(0, 15000);
        if (
          statusCode >= 400 ||
          lowerHtml.includes("<title>error</title>") ||
          lowerHtml.includes("cf-browser-verification") ||
          lowerHtml.includes("challenge-running") ||
          lowerHtml.includes("access denied") ||
          lowerHtml.includes("pardon our interruption")
        ) {
          if (
            statusCode === 403 ||
            statusCode === 401 ||
            statusCode === 429 ||
            lowerHtml.includes("cf-browser-verification") ||
            lowerHtml.includes("access denied")
          ) {
            const secError: any = new Error(
              "Target website is protected by active anti-bot security (WAF / Access Denied). Automated code extraction was safely halted to ensure code integrity."
            );
            secError.isSecurityBlocked = true;
            throw secError;
          }
          // Do not treat error HTML pages as valid harvest output
          html = "";
        }
      } catch (fetchErr: any) {
        if (fetchErr?.isSecurityBlocked) throw fetchErr;
        console.warn(`[SinglePageHarvester] Direct fetch failed: ${fetchErr.message}`);
      }
    }

    if (!html || html.trim().length === 0) {
      throw new Error(`Unable to fetch HTML content from ${cleanUrl}. The website may be offline or blocking requests.`);
    }

    // 2.1 Resilient Cloud Pre-renderer: Deeply hydrate full page with scroll, lazy images & dynamic sections when running on Serverless / Vercel
    const checkIsUnhydratedSpa = (contentHtml: string) => {
      try {
        const test$ = cheerio.load(contentHtml);
        const bodyText = test$("body").text().trim();
        const hasSpaRoot = test$("#root, #app, #__next, app-root, [id*='root'], [id*='app']").length > 0;
        const rootContent = test$("#root, #app, #__next, app-root").html()?.trim() || "";
        return hasSpaRoot && (bodyText.length < 150 || rootContent.length < 50);
      } catch {
        return false;
      }
    };

    if (!browserHydrated || checkIsUnhydratedSpa(html)) {
      // Tier 2A: High-Speed Headless Cloud Pre-renderer via Jina AI (renders full JS DOM, no rate limit)
      try {
        console.log(`[SinglePageHarvester] Invoking Jina AI Headless Cloud Pre-renderer for ${cleanUrl}...`);
        const jinaApi = `https://r.jina.ai/${cleanUrl}`;
        const jinaRes = await fetch(jinaApi, {
          headers: {
            "X-Return-Format": "html",
            "X-Target-Selector": "html",
            "X-Wait-For-Selector": "body",
          },
          signal: AbortSignal.timeout(22000),
        });
        if (jinaRes.ok) {
          const renderedHtml = await jinaRes.text();
          if (
            renderedHtml &&
            renderedHtml.length > 500 &&
            !renderedHtml.includes("ERATE") &&
            !checkIsUnhydratedSpa(renderedHtml)
          ) {
            html = renderedHtml;
            browserHydrated = true;
            console.log(`[SinglePageHarvester] Jina AI Headless Pre-renderer deeply hydrated ${cleanUrl} (${renderedHtml.length} bytes full DOM).`);
          }
        }
      } catch (jinaErr: any) {
        console.warn(`[SinglePageHarvester] Jina AI Pre-renderer note: ${jinaErr?.message}`);
      }

      // Tier 2B: Fallback to Microlink if Jina AI didn't hydrate
      if (!browserHydrated || checkIsUnhydratedSpa(html)) {
        try {
          console.log(`[SinglePageHarvester] Invoking Microlink Cloud Pre-renderer for ${cleanUrl}...`);
          const prerenderApi = `https://api.microlink.io/?url=${encodeURIComponent(cleanUrl)}&prerender=true&scroll=footer&waitForTimeout=2500&data.html.selector=html&data.html.type=html`;
          const cloudRes = await fetch(prerenderApi, {
            signal: AbortSignal.timeout(20000),
          });
          if (cloudRes.ok) {
            const cloudData = await cloudRes.json();
            const fullRenderedHtml = cloudData?.data?.html;
            if (fullRenderedHtml && fullRenderedHtml.length > 500 && !checkIsUnhydratedSpa(fullRenderedHtml)) {
              html = fullRenderedHtml;
              browserHydrated = true;
              console.log(`[SinglePageHarvester] Microlink deeply hydrated ${cleanUrl} (${fullRenderedHtml.length} bytes full DOM).`);
            }
          }
        } catch (cloudErr: any) {
          console.warn(`[SinglePageHarvester] Microlink deep hydration note: ${cloudErr?.message}`);
        }
      }
    }

    // 3. Deep Cheerio parsing & URL normalization to Absolute
    const $ = cheerio.load(html);

    // Capture target's <html> and <body> attributes (dark mode classes, theme tokens, lang, dir)
    const htmlAttrs: Record<string, string> = {};
    const htmlNode = $("html")[0];
    if (htmlNode && htmlNode.attribs) {
      Object.assign(htmlAttrs, htmlNode.attribs);
    }

    const bodyAttrs: Record<string, string> = {};
    const bodyNode = $("body")[0];
    if (bodyNode && bodyNode.attribs) {
      Object.assign(bodyAttrs, bodyNode.attribs);
    }

    // Resolve all relative URLs to absolute URLs so assets load 100% identically!
    const toAbsolute = (rel: string): string => {
      if (!rel) return "";
      try {
        return new URL(rel, cleanUrl).href;
      } catch {
        return rel;
      }
    };

    // Deep Image Normalization: Resolve lazy attributes, high-res candidates & inline sources
    $("img").each((_, el) => {
      let src = $(el).attr("src")?.trim() || "";
      const dataSrc =
        $(el).attr("data-src") ||
        $(el).attr("data-original") ||
        $(el).attr("data-lazy-src") ||
        $(el).attr("data-lazy") ||
        $(el).attr("data-hi-res-src") ||
        $(el).attr("data-fallback-src") ||
        $(el).attr("data-full") ||
        $(el).attr("data-image") ||
        $(el).attr("data-hero-src");
      const srcset = $(el).attr("srcset") || $(el).attr("data-srcset");

      // If src is a placeholder (1x1 blank gif, data uri, placeholder, or empty) and dataSrc/srcset exists, promote it
      if (!src || src.startsWith("data:") || src.includes("placeholder") || src.includes("spacer") || src.includes("1x1")) {
        if (dataSrc) {
          src = dataSrc.trim();
        } else if (srcset) {
          const candidates = srcset.split(",").map((s) => s.trim().split(" ")[0]).filter(Boolean);
          if (candidates.length > 0) {
            src = candidates[candidates.length - 1] || candidates[0];
          }
        }
      }

      if (src && !src.startsWith("data:")) {
        $(el).attr("src", toAbsolute(src));
      }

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

      // Eager rendering for immediate preview display
      $(el).attr("loading", "eager");
      $(el).removeAttr("decoding");
    });

    // Normalize data-bg and data-background image attributes
    $("[data-bg], [data-background]").each((_, el) => {
      const bg = $(el).attr("data-bg") || $(el).attr("data-background");
      if (bg && !bg.startsWith("data:")) {
        const absBg = toAbsolute(bg);
        const existingStyle = $(el).attr("style") || "";
        $(el).attr("style", `${existingStyle}; background-image: url('${absBg}') !important; background-size: cover; background-position: center;`);
      }
    });

    // Normalize Videos & Audio
    const extractedVideos: Array<{ src: string; poster?: string; type?: string }> = [];
    $("video").each((_, el) => {
      const src = $(el).attr("src");
      if (src && !src.startsWith("data:") && !src.startsWith("blob:")) {
        $(el).attr("src", toAbsolute(src));
      }
      const poster = $(el).attr("poster");
      if (poster && !poster.startsWith("data:")) {
        $(el).attr("poster", toAbsolute(poster));
      }
      $(el).attr("playsinline", "");

      const sourceEl = $(el).find("source").first();
      const finalSrc = src ? toAbsolute(src) : sourceEl.attr("src") ? toAbsolute(sourceEl.attr("src")!) : "";
      if (finalSrc) {
        extractedVideos.push({
          src: finalSrc,
          poster: poster ? toAbsolute(poster) : undefined,
          type: sourceEl.attr("type") || "video/mp4",
        });
      }
    });

    $("audio").each((_, el) => {
      const src = $(el).attr("src");
      if (src && !src.startsWith("data:") && !src.startsWith("blob:")) {
        $(el).attr("src", toAbsolute(src));
      }
    });

    $("source, track").each((_, el) => {
      const src = $(el).attr("src");
      if (src && !src.startsWith("data:") && !src.startsWith("blob:")) {
        $(el).attr("src", toAbsolute(src));
      }
      const srcset = $(el).attr("srcset") || $(el).attr("data-srcset");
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

    // Normalize SVG use tags: Pre-fetch & Inline external SVG sprite symbols to eliminate CORS icon failures
    const spriteUrls = new Set<string>();
    $("svg use").each((_, el) => {
      const href = $(el).attr("href") || $(el).attr("xlink:href");
      if (href && href.includes("#") && !href.startsWith("#") && !href.startsWith("data:")) {
        const [urlPart] = href.split("#");
        if (urlPart) {
          spriteUrls.add(toAbsolute(urlPart));
        }
      }
    });

    const inlinedSymbols: string[] = [];
    for (const spriteUrl of Array.from(spriteUrls).slice(0, 5)) {
      try {
        const spriteRes = await fetch(spriteUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
            Accept: "image/svg+xml,text/xml,*/*",
          },
          signal: AbortSignal.timeout(5000),
        });
        if (spriteRes.ok) {
          const spriteSvg = await spriteRes.text();
          if (spriteSvg && spriteSvg.length < 600000) {
            const $sprite = cheerio.load(spriteSvg, { xmlMode: true });
            $sprite("symbol, defs > *").each((_, sym) => {
              const symHtml = $sprite.html(sym);
              if (symHtml) inlinedSymbols.push(symHtml);
            });
          }
        }
      } catch (err: any) {
        console.warn(`[SinglePageHarvester] SVG Sprite fetch skipped: ${err.message}`);
      }
    }

    if (inlinedSymbols.length > 0) {
      $("body").prepend(`<svg style="display:none;" aria-hidden="true">${inlinedSymbols.join("")}</svg>`);
    }

    // Now rewrite all svg use tags that referenced an external sprite to local ID references:
    $("svg use").each((_, el) => {
      let href = $(el).attr("href") || $(el).attr("xlink:href");
      if (href && href.includes("#")) {
        const hashIdx = href.indexOf("#");
        const symbolId = href.substring(hashIdx); // e.g. "#icon-controller"
        if ($(el).attr("href")) $(el).attr("href", symbolId);
        if ($(el).attr("xlink:href")) $(el).attr("xlink:href", symbolId);
      } else if (href && !href.startsWith("#") && !href.startsWith("data:")) {
        const abs = toAbsolute(href);
        if ($(el).attr("href")) $(el).attr("href", abs);
        if ($(el).attr("xlink:href")) $(el).attr("xlink:href", abs);
      }
    });

    // Normalize inline CSS background images & media urls
    $("[style]").each((_, el) => {
      let style = $(el).attr("style") || "";
      if (style.includes("url(")) {
        style = style.replace(/url\((['"]?)(?!data:|blob:|http|\/\/)(.*?)\1\)/gi, (_, quote, path) => {
          return `url(${quote}${toAbsolute(path)}${quote})`;
        });
        $(el).attr("style", style);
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
    $('link[rel="stylesheet"], link[rel*="stylesheet"], link[as="style"]').each((_, el) => {
      const href = $(el).attr("href");
      if (href) {
        const absHref = toAbsolute(href);
        if (!headLinks.includes(absHref)) {
          headLinks.push(absHref);
        }
        if (!externalCssUrls.includes(absHref)) {
          externalCssUrls.push(absHref);
        }
      }
    });

    const customStyles: string[] = [...browserStylesheets];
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
    for (let i = 0; i < Math.min(externalCssUrls.length, 20); i++) {
      const cssUrl = externalCssUrls[i];
      try {
        const cssRes = await fetch(cssUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
          },
          signal: AbortSignal.timeout(8000),
        });
        if (cssRes.ok) {
          let extCss = await cssRes.text();
          if (extCss && extCss.length < 800000) {
            // Check for nested @import statements and queue them
            const importRegex = /@import\s+(?:url\(['"]?([^'"\)]+)['"]?\)|['"]([^'"]+)['"])\s*;?/gi;
            let match;
            while ((match = importRegex.exec(extCss)) !== null) {
              const importPath = match[1] || match[2];
              if (importPath && !importPath.startsWith("data:")) {
                try {
                  const nestedUrl = new URL(importPath, cssUrl).href;
                  if (!externalCssUrls.includes(nestedUrl) && externalCssUrls.length < 25) {
                    externalCssUrls.push(nestedUrl);
                  }
                } catch {}
              }
            }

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

    // 5. Extract Client Scripts (categorized into Head and Body for 100% preservation of execution timing)
    const clientScripts: string[] = [];
    const inlineScripts: string[] = [];
    const headScripts: string[] = [];
    const bodyScripts: string[] = [];
    const inlineHeadScripts: string[] = [];
    const inlineBodyScripts: string[] = [];
    const trackerPattern =
      /google-analytics|googletagmanager|googlesyndication|adsense|pagead|doubleclick|connect\.facebook\.net|clarity\.ms|hotjar|segment\.io|heapanalytics|datadoghq|sentry\.io|gtag|dataLayer|beacon|cdn-cgi|zaraz|challenge-platform|__CF\$cv\$params|_cf_chl_opt|llvpn|popads|propellerads|adsterra|monetag|adnxs|adservice|adserver|adroll|outbrain|taboola|criteo|yandex|metrika|histats|clevertap|mixpanel|redditstatic|akamai|sensor|dWyJ8q/i;
    const isPreservedUiPlugin = (src: string) => {
      return /swiper|bootstrap|jquery|popper|slick|owl\.carousel|magnific|isotope|aos|wow/i.test(src);
    };
    const spaFrameworkChunkPattern =
      /_next\/static\/|_nuxt\/|runtime[-._a-zA-Z0-9]*\.js|polyfills[-._a-zA-Z0-9]*\.js|livewire(\.min)?\.js|vendor-livewire|livewire-turbo|turbolinks|stimulus(\.min)?\.js|assets\/.*\.js|static\/.*\.js|dist\/.*\.js|build\/.*\.js|rsrc\.php|fbcdn\.net|cdninstagram\.com|react(-dom)?(\.production)?(\.min|\.development)?\.js|clientBundle|chunk[-._a-zA-Z0-9]*\.js|\.chunk\.|bundle(\.[a-z0-9_-]+)?\.js|\/(?:main|app|index|vendor)[-._a-zA-Z0-9]*\.js|vite|webpack|nes-nike/i;

    // Detect domain-lock, anti-mirror, or framebusting scripts that attempt to blank out or navigate away
    const isDomainLockOrFramebuster = (code: string) => {
      // 1. Bot detection / Cloudflare challenge / Turnstile
      if (
        code.includes("__CF$cv$params") ||
        code.includes("_cf_chl_opt") ||
        code.includes("challenge-platform") ||
        code.includes("zarazData")
      ) {
        return true;
      }
      // 2. Domain-lock / anti-mirror checks (e.g. atob domain + location.replace / location.hostname + style.display = 'none')
      if (
        /location\.(hostname|host)\b/i.test(code) &&
        /location\.(replace|assign|href)\b/i.test(code) &&
        (code.includes("allowed") || code.includes("atob(") || code.includes("display = 'none'") || code.includes("style.display"))
      ) {
        return true;
      }
      // 3. Obvious ad network injector
      if (code.includes("dataset.zone") || code.includes("dataset.dld")) {
        return true;
      }
      // 4. Framebusters that break sandboxing or wipe frames
      if (
        /\b(top|parent)\.location\b/i.test(code) ||
        /\b(top\s*!==\s*self|self\s*!==\s*top|window\.top\s*!==\s*window\.self)\b/i.test(code)
      ) {
        return true;
      }
      return false;
    };

    $("script").each((_, el) => {
      const type = ($(el).attr("type") || "").toLowerCase().trim();
      // Skip JSON-LD, structured schema data, templates, and ES modules (which trigger "Cannot use import statement outside a module" and are SPA framework bundles)
      if (type && type !== "text/javascript" && type !== "application/javascript") {
        return;
      }

      const isInsideHead = $(el).parents("head").length > 0;
      const src = $(el).attr("src")?.trim();
      if (src) {
        const absSrc = toAbsolute(src);
        if (
          absSrc.startsWith("http") &&
          !trackerPattern.test(absSrc) &&
          (isPreservedUiPlugin(absSrc) || !spaFrameworkChunkPattern.test(absSrc))
        ) {
          if (!clientScripts.includes(absSrc)) {
            clientScripts.push(absSrc);
            if (isInsideHead) {
              headScripts.push(absSrc);
            } else {
              bodyScripts.push(absSrc);
            }
          }
        }
      } else {
        const code = $(el).html()?.trim() || "";
        const isHydrationPayload =
          code.startsWith("self.__next_f") ||
          code.startsWith("window.__NEXT_DATA__") ||
          code.includes("Livewire.start") ||
          code.includes("window.livewire") ||
          code.includes("livewire:load") ||
          code.includes("window.Turbo") ||
          code.includes("Alpine.start") ||
          code.includes("ReactDOM") ||
          code.includes("hydrateRoot") ||
          code.includes(".hydrate(") ||
          code.includes("createRoot") ||
          code.includes("webpackChunk") ||
          code.includes("__webpack") ||
          code.includes("import.meta") ||
          code.includes("createApp") ||
          code.includes("bootstrapApplication") ||
          code.includes("defineComponent") ||
          /\bimport\s+/.test(code) ||
          /\bimport\(/.test(code) ||
          /\bexport\s+/.test(code);
        if (
          code &&
          !trackerPattern.test(code) &&
          !isDomainLockOrFramebuster(code) &&
          !isHydrationPayload &&
          !code.startsWith("{") &&
          code.length < 50000
        ) {
          inlineScripts.push(code);
          if (isInsideHead) {
            inlineHeadScripts.push(code);
          } else {
            inlineBodyScripts.push(code);
          }
        }
      }
    });

    // Detect if page is a client-side Canvas Engine / Dynamic FlipBook / Game engine
    const $raw = initialRawHtml ? cheerio.load(initialRawHtml) : null;
    const rawBodyText = $raw ? $raw("body").text().trim() : "";
    const isCanvasEngine = !!(
      initialRawHtml &&
      rawBodyText.length < 150 &&
      (initialRawHtml.includes("tmpContainer") ||
        initialRawHtml.includes("LoadingJS") ||
        initialRawHtml.includes("flipbook") ||
        initialRawHtml.includes("turn.js") ||
        initialRawHtml.includes("magazine"))
    );

    // Remove script tags, telemetry, modulepreloads & dev overlays from DOM before extracting JSX
    $("script, noscript, iframe, link[rel*='modulepreload'], link[rel*='preload'][as='script'], #webpack-dev-server-client-overlay").remove();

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
      const $bodyClone = $("body").clone();
      $bodyClone.find("header, nav, footer, script").remove();
      mainHtml = $bodyClone.html() || "";
    }

    // For dynamic canvas engines (FlipBuilder, WebGL, etc.), retain clean body container so scripts initialize natively to the window
    let cleanRawBody = "";
    if ($raw) {
      const $rawBodyClone = $raw("body").clone();
      $rawBodyClone.find("script, noscript, iframe").remove();
      cleanRawBody = $rawBodyClone.html() || "";
    }
    const bodyHtml = isCanvasEngine
      ? (cleanRawBody.trim() ? cleanRawBody : '<div id="tmpContainer"></div>')
      : $("body").html() || "";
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
      htmlAttrs,
      bodyAttrs,
      headLinks,
      customStyles,
      headerHtml,
      mainHtml,
      footerHtml,
      clientScripts,
      inlineScripts,
      headScripts,
      bodyScripts,
      inlineHeadScripts,
      inlineBodyScripts,
      isCanvasEngine,
      extractedVideos,
    };
  }
}

import type { Browser, BrowserContext, Page } from "playwright";
import { SsrfGuardService } from "./ssrf-guard.service";

export interface BrowserRenderResult {
  html: string;
  interceptedJson: Array<{ url: string; data: any }>;
  finalUrl: string;
  title: string;
  statusCode: number;
  renderedWithBrowser: boolean;
  isSecurityBlocked?: boolean;
  securityReason?: string;
  extractedStylesheets?: string[];
}

export interface BrowserRenderOptions {
  timeoutMs?: number;
  abortSignal?: AbortSignal;
  autoScroll?: boolean;
  scrollDepthPx?: number;
  deepImageHydration?: boolean;
}

export class BrowserRendererService {
  private static browserInstance: Browser | null = null;
  private static isLaunching = false;

  /**
   * Deterministic heuristic to check if a page requires headless browser rendering.
   * If static HTML is already complete, returns false (saving CPU/RAM and keeping 200ms speed).
   */
  public static shouldUseBrowser(html: string, statusCode = 200): boolean {
    if (!html || typeof html !== "string") return false;

    // 1. Cloudflare / WAF challenge detection
    const lowerHtml = html.toLowerCase();
    if (
      lowerHtml.includes("just a moment...") ||
      lowerHtml.includes("checking your browser before accessing") ||
      lowerHtml.includes("attention required! | cloudflare") ||
      lowerHtml.includes("challenge-running") ||
      lowerHtml.includes("cf-browser-verification")
    ) {
      return true;
    }

    // 2. Noscript warnings requiring JS
    if (
      lowerHtml.includes("you need to enable javascript") ||
      lowerHtml.includes("javascript is disabled") ||
      lowerHtml.includes("please enable javascript to view this page") ||
      lowerHtml.includes("requires javascript to work")
    ) {
      return true;
    }

    // 3. Common SPA empty containers (React, Vue, Angular, Svelte)
    const emptySpaContainers = [
      /<div\s+id=["']root["'][^>]*>\s*<\/div>/i,
      /<div\s+id=["']app["'][^>]*>\s*<\/div>/i,
      /<div\s+id=["']__next["'][^>]*>\s*<\/div>/i,
      /<app-root[^>]*>\s*<\/app-root>/i,
      /<div\s+class=["'][^"']*spa-container[^"']*["'][^>]*>\s*<\/div>/i,
    ];

    for (const pattern of emptySpaContainers) {
      if (pattern.test(html)) {
        return true;
      }
    }

    // 4. Low body text with high script density (SPA skeleton)
    // Strip scripts and tags to estimate readable content
    const textOnly = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const scriptCount = (html.match(/<script\b/gi) || []).length;

    // If less than 150 chars of text but 4+ scripts, it's almost certainly an SPA skeleton
    if (textOnly.length < 150 && scriptCount >= 4) {
      return true;
    }

    return false;
  }

  /**
   * Lazily initializes a single shared headless Chromium browser process
   */
  private static async getBrowser(): Promise<Browser> {
    if (this.browserInstance && this.browserInstance.isConnected()) {
      return this.browserInstance;
    }

    if (this.isLaunching) {
      // Wait for existing launch to settle
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 200));
        if (this.browserInstance && this.browserInstance.isConnected()) {
          return this.browserInstance;
        }
      }
    }

    this.isLaunching = true;
    try {
      const playwright = await import("playwright");

      // 1. Remote WebSocket Browser Endpoint (e.g., Browserless / BrightData / Playwright WS endpoint)
      const wsEndpoint =
        process.env.PLAYWRIGHT_WS_ENDPOINT ||
        process.env.BROWSERLESS_URL ||
        process.env.CHROME_WS_URL;
      if (wsEndpoint) {
        try {
          this.browserInstance = await playwright.chromium.connect(wsEndpoint);
          return this.browserInstance;
        } catch (wsErr: any) {
          console.warn(`[BrowserRenderer] Remote browser connect failed: ${wsErr?.message}. Falling back.`);
        }
      }

      // 2. Serverless Linux Environment (Vercel Lambda / AWS Lambda) using @sparticuz/chromium
      const isServerlessLinux =
        (process.env.VERCEL ||
          process.env.AWS_LAMBDA_FUNCTION_NAME ||
          process.env.LAMBDA_TASK_ROOT ||
          process.platform === "linux") &&
        process.platform !== "win32" &&
        process.platform !== "darwin";

      if (isServerlessLinux) {
        try {
          const chromium = (await import("@sparticuz/chromium")).default;
          chromium.setGraphicsMode = false;
          const executablePath = await chromium.executablePath();
          const { chromium: coreChromium } = await import("playwright-core");
          this.browserInstance = await coreChromium.launch({
            args: [
              ...chromium.args,
              "--no-sandbox",
              "--disable-setuid-sandbox",
              "--disable-dev-shm-usage",
              "--disable-gpu",
              "--disable-blink-features=AutomationControlled",
            ],
            executablePath,
            headless: true,
          });
          return this.browserInstance;
        } catch (serverlessErr: any) {
          console.warn(`[BrowserRenderer] Sparticuz Chromium launch note: ${serverlessErr?.message}. Trying standard launch.`);
        }
      }

      // 3. Local Development (Windows / macOS / Standard Desktop Chromium)
      this.browserInstance = await playwright.chromium.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-accelerated-2d-canvas",
          "--no-first-run",
          "--no-zygote",
          "--disable-gpu",
          "--disable-blink-features=AutomationControlled",
        ],
      });
      return this.browserInstance;
    } finally {
      this.isLaunching = false;
    }
  }

  /**
   * Renders a URL with Headless Chromium, executes JavaScript, intercepts JSON APIs,
   * handles auto-scrolling for lazy images, and extracts the fully hydrated DOM.
   */
  public static async renderPage(
    url: string,
    options?: BrowserRenderOptions
  ): Promise<BrowserRenderResult> {
    // Validate target URL against SSRF policy
    const ssrfCheck = await SsrfGuardService.validateUrl(url);
    if (!ssrfCheck.valid) {
      throw new Error(ssrfCheck.error || "Blocked by security policy.");
    }

    const timeoutMs = options?.timeoutMs || 15000;
    const browser = await this.getBrowser();

    // Isolated browser context per page to prevent state leak
    const context: BrowserContext = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      locale: "en-US",
      timezoneId: "America/New_York",
      extraHTTPHeaders: {
        "Accept-Language": "en-US,en;q=0.9",
        "Sec-Ch-Ua": '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"',
        "Sec-Ch-Ua-Mobile": "?0",
        "Sec-Ch-Ua-Platform": '"Windows"',
      },
    });

    const interceptedJson: Array<{ url: string; data: any }> = [];
    const page: Page = await context.newPage();
    const hostnameCache = new Map<string, boolean>();

    // SSRF route filter: block requests to private networks, loopback, cloud metadata, or DNS rebinding hosts
    await page.route("**/*", async (route) => {
      try {
        const reqUrl = route.request().url();
        const parsed = new URL(reqUrl);
        const hostname = parsed.hostname.toLowerCase().trim();

        if (
          parsed.protocol !== "http:" &&
          parsed.protocol !== "https:" &&
          parsed.protocol !== "data:" &&
          parsed.protocol !== "blob:"
        ) {
          return route.abort("blockedbyclient");
        }

        const isSafe = await SsrfGuardService.isHostnameSafe(hostname, hostnameCache);
        if (!isSafe) {
          return route.abort("blockedbyclient");
        }
        return route.continue();
      } catch {
        return route.abort("blockedbyclient");
      }
    });

    // Handle abort signal
    if (options?.abortSignal) {
      options.abortSignal.addEventListener("abort", () => {
        context.close().catch(() => {});
      });
    }

    try {
      // 1. Anti-Bot Stealth Evasion Script
      await page.addInitScript(() => {
        // Mask webdriver
        Object.defineProperty(navigator, "webdriver", {
          get: () => undefined,
        });

        // Add chrome runtime mock
        (window as any).chrome = {
          runtime: {},
          loadTimes: () => {},
          csi: () => {},
          app: {},
        };

        // Mock plugins & languages
        Object.defineProperty(navigator, "plugins", {
          get: () => [1, 2, 3, 4, 5],
        });
        Object.defineProperty(navigator, "languages", {
          get: () => ["en-US", "en"],
        });
      });

      // 2. Network Interception: Capture internal JSON APIs
      const targetDomain = new URL(url).hostname.replace(/^www\./, "");
      page.on("response", async (response) => {
        try {
          const contentType = response.headers()["content-type"] || "";
          const responseUrl = response.url();

          // Only listen to same domain or api subdomains with JSON payloads
          if (
            contentType.includes("application/json") &&
            responseUrl.includes(targetDomain) &&
            response.status() === 200
          ) {
            const text = await response.text();
            if (text && text.length < 500000) {
              // Cap at 500KB per response
              const json = JSON.parse(text);
              interceptedJson.push({ url: responseUrl, data: json });
            }
          }
        } catch {
          // Ignore parse errors on telemetry or non-JSON responses
        }
      });

      // 3. Navigation: Navigate with DOMContentLoaded first, then allow full window load
      let response = null;
      try {
        response = await page.goto(url, {
          waitUntil: "domcontentloaded",
          timeout: Math.min(timeoutMs, 25000),
        });
      } catch (err: any) {
        console.warn(`[BrowserRenderer] Initial navigation note: ${err?.message}`);
      }

      // Wait for window 'load' event if possible (up to 12s) without reloading the page
      await page.waitForLoadState("load", { timeout: 12000 }).catch(() => {});

      const statusCode = response ? response.status() : 200;

      // 4. True Visual Render & Hydration Detection
      // Wait until real visible UI elements have positive dimensions (eliminates 0.1s white flash / preloader phase)
      await page
        .waitForFunction(() => {
          if (!document.body) return false;
          const bodyStyle = window.getComputedStyle(document.body);
          if (bodyStyle.display === "none" || bodyStyle.visibility === "hidden" || parseFloat(bodyStyle.opacity) === 0) {
            return false;
          }

          // Check for visible rendered elements with positive dimensions
          const visibleElements = document.querySelectorAll(
            "h1, h2, h3, h4, p, a, button, img, svg, nav, header, main, section, [role='main'], form, input"
          );
          let renderedCount = 0;
          for (let i = 0; i < visibleElements.length; i++) {
            const rect = visibleElements[i].getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              renderedCount++;
              if (renderedCount >= 3) break;
            }
          }

          if (renderedCount >= 3) return true;
          const visibleText = (document.body.innerText || "").trim();
          return visibleText.length > 200;
        }, { timeout: 15000 })
        .catch(() => {});

      // 4.1 Short network idle wait to allow dynamic API responses and lazy chunks to resolve
      await page
        .waitForLoadState("networkidle", { timeout: 4000 })
        .catch(() => {});

      // 4.2 Neutralize / Remove any full-page preloader or splash screen overlays covering the rendered content
      await page
        .evaluate(() => {
          const preloaderSelectors = [
            "#preloader", ".preloader", "#loader", ".loader",
            "#loading", ".loading-overlay", ".spinner-wrapper",
            "[class*='preloader']", "[id*='preloader']",
            "[class*='loading-screen']", "[id*='loading-screen']",
            "[class*='splash-screen']", "[id*='splash-screen']",
            "[class*='page-loader']", "[id*='page-loader']"
          ];
          preloaderSelectors.forEach((sel) => {
            try {
              document.querySelectorAll(sel).forEach((el) => {
                const rect = el.getBoundingClientRect();
                if (rect.width >= window.innerWidth * 0.7 && rect.height >= window.innerHeight * 0.7) {
                  (el as HTMLElement).style.display = "none";
                  el.remove();
                }
              });
            } catch {}
          });

          // Ensure document body & root are 100% visible and full height
          if (document.body) {
            document.body.style.opacity = "1";
            document.body.style.visibility = "visible";
            document.body.style.display = "block";
          }
          if (document.documentElement) {
            document.documentElement.style.opacity = "1";
            document.documentElement.style.visibility = "visible";
            document.documentElement.style.display = "block";
          }
        })
        .catch(() => {});

      // 5. Human Emulation: Auto-scroll to trigger lazy loading, images, videos, and infinite scroll
      if (options?.autoScroll !== false) {
        const depthLimit = options?.scrollDepthPx || 7000;
        await page
          .evaluate(async (maxDepth) => {
            await new Promise<void>((resolve) => {
              let totalDistance = 0;
              let lastScrollHeight = document.body.scrollHeight;
              let stagnantCount = 0;
              const distance = 450;

              const timer = setInterval(() => {
                const currentHeight = document.body.scrollHeight;
                window.scrollBy(0, distance);
                totalDistance += distance;

                if (currentHeight === lastScrollHeight) {
                  stagnantCount++;
                } else {
                  stagnantCount = 0;
                  lastScrollHeight = currentHeight;
                }

                // Stop if no new content loaded after 3 stagnant intervals or reached max depth
                if (stagnantCount >= 3 || totalDistance >= Math.min(currentHeight, maxDepth)) {
                  clearInterval(timer);
                  window.scrollTo(0, 0);
                  resolve();
                }
              }, 70);

              // Hard safety cutoff (up to 5.5s of smooth scrolling)
              setTimeout(() => {
                clearInterval(timer);
                window.scrollTo(0, 0);
                resolve();
              }, 5500);
            });
          }, depthLimit)
          .catch(() => {});

        // Scroll back to top, trigger IntersectionObservers, and wait for visible media
        await page
          .evaluate(async () => {
            window.dispatchEvent(new Event("scroll"));
            window.dispatchEvent(new Event("resize"));
            window.scrollTo(0, 0);

            // Wait for visible images to load so dimensions and src are populated
            const imgs = Array.from(document.querySelectorAll("img"));
            await Promise.all(
              imgs.slice(0, 25).map((img) => {
                if (img.complete) return Promise.resolve();
                return new Promise((r) => {
                  img.onload = r;
                  img.onerror = r;
                  setTimeout(r, 1200);
                });
              })
            );
          })
          .catch(() => {});

        // Post-scroll settling pause (allows dynamic UI re-renders, layout shifts, animations)
        await page.waitForTimeout(1500);
      }

      // 6. Safe Expandable Content: Open <details> tags (FAQs / Accordions)
      await page
        .evaluate(() => {
          document.querySelectorAll("details").forEach((el) => {
            try {
              el.open = true;
            } catch {}
          });
        })
        .catch(() => {});

      // 7. Deep In-Browser Image Hydration: swap lazy attributes, resolve currentSrc & srcset
      await page
        .evaluate(() => {
          const images = document.querySelectorAll("img");
          images.forEach((img) => {
            // Check for actual rendered image source in Chromium
            const currentSrc = (img as HTMLImageElement).currentSrc;
            const lazySrc =
              img.getAttribute("data-src") ||
              img.getAttribute("data-original") ||
              img.getAttribute("data-lazy-src") ||
              img.getAttribute("data-hi-res-src") ||
              img.getAttribute("data-srcset") ||
              img.getAttribute("srcset");

            let bestCandidate = currentSrc;
            if (!bestCandidate || bestCandidate.startsWith("data:")) {
              if (lazySrc) {
                // If srcset-style format (url 800w, url 1200w), grab first or highest candidate
                const parts = lazySrc.split(",").map((s) => s.trim().split(" ")[0]).filter(Boolean);
                bestCandidate = parts[parts.length - 1] || parts[0];
              }
            }

            if (bestCandidate && (!img.getAttribute("src") || img.getAttribute("src")?.startsWith("data:"))) {
              img.setAttribute("src", bestCandidate);
            }

            // Remove lazy loading delay attribute
            img.removeAttribute("loading");
          });

          // Ensure picture > source tags have resolved attributes
          document.querySelectorAll("picture source").forEach((source) => {
            const dataSrcset = source.getAttribute("data-srcset");
            if (dataSrcset && !source.getAttribute("srcset")) {
              source.setAttribute("srcset", dataSrcset);
            }
          });
        })
        .catch(() => {});

      // 7.5. Deep Stylesheet Inlining: Fetch linked CSS via active browser session to bypass CORS & Cloudflare
      const extractedStylesheets: string[] = [];
      try {
        const cssUrls = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('link[rel*="stylesheet"]'))
            .map((el) => (el as HTMLLinkElement).href)
            .filter((href) => href && href.startsWith("http"));
        });

        for (const cssUrl of cssUrls.slice(0, 20)) {
          try {
            const cssResp = await page.request.get(cssUrl, { timeout: 6000 });
            if (cssResp.ok()) {
              const text = await cssResp.text();
              if (text && text.length < 800000) {
                // Resolve relative url(...) inside external CSS to absolute URL
                const resolvedCss = text.replace(/url\((['"]?)(?!data:|http|\/\/)(.*?)\1\)/gi, (_, quote, path) => {
                  try {
                    const absUrl = new URL(path, cssUrl).href;
                    return `url(${quote}${absUrl}${quote})`;
                  } catch {
                    return `url(${quote}${path}${quote})`;
                  }
                });
                extractedStylesheets.push(resolvedCss);
              }
            }
          } catch {}
        }
      } catch {}

      // 8. Extract hydrated DOM content & detect access restrictions
      const html = await page.content();
      const finalUrl = page.url();
      const title = await page.title();
      const lowerTitle = (title || "").toLowerCase();
      const lowerHtml = (html || "").toLowerCase().slice(0, 20000);

      // Enterprise Anti-Bot / WAF / Cloudflare Turnstile / Akamai shield detection
      const isSecurityBlocked =
        statusCode === 403 ||
        statusCode === 401 ||
        statusCode === 429 ||
        lowerTitle.includes("just a moment...") ||
        lowerTitle.includes("attention required") ||
        lowerTitle.includes("access denied") ||
        lowerTitle.includes("security check") ||
        lowerTitle.includes("robot or human") ||
        lowerTitle.includes("pardon our interruption") ||
        lowerTitle.includes("blocked") ||
        lowerHtml.includes("cf-browser-verification") ||
        lowerHtml.includes("challenge-running") ||
        lowerHtml.includes("cloudflare ray id") ||
        lowerHtml.includes("turnstile") ||
        lowerHtml.includes("ak-bm-") ||
        lowerHtml.includes("datadome");

      let securityReason: string | undefined;
      if (isSecurityBlocked) {
        if (lowerTitle.includes("cloudflare") || lowerHtml.includes("cloudflare")) {
          securityReason = "Cloudflare Anti-Bot / Turnstile challenge barrier";
        } else if (lowerHtml.includes("datadome") || lowerTitle.includes("datadome")) {
          securityReason = "DataDome automated traffic barrier";
        } else if (lowerHtml.includes("ak-bm-") || lowerTitle.includes("access denied")) {
          securityReason = "Akamai Bot Manager WAF protection barrier";
        } else {
          securityReason = `HTTP ${statusCode} Access Forbidden / Anti-Bot protection`;
        }
      }

      return {
        html,
        interceptedJson,
        finalUrl,
        title,
        statusCode: isSecurityBlocked ? 403 : statusCode,
        renderedWithBrowser: true,
        isSecurityBlocked,
        securityReason,
        extractedStylesheets,
      };
    } finally {
      await context.close().catch(() => {});
    }
  }

  /**
   * Safely closes the shared browser instance on process termination
   */
  public static async close(): Promise<void> {
    if (this.browserInstance) {
      await this.browserInstance.close().catch(() => {});
      this.browserInstance = null;
    }
  }
}

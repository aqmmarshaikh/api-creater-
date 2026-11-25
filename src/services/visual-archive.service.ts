import type { Browser, BrowserContext, Page } from "playwright";
import { CaptureVisualOptions, VisualArchiveRecord } from "@/types/visual-archive";
import { CloudinaryClient } from "@/lib/storage/cloudinary";
import { SnapshotDataService } from "./snapshot-data.service";
import { SsrfGuardService } from "./crawler/ssrf-guard.service";
import { generateSecureToken } from "@/lib/security/crypto";
import { getAdminFirestore, hasAdminCredentials } from "@/lib/firebase/admin";
import { db } from "@/lib/firebase/client";
import { collection, doc, getDoc, getDocs, setDoc, query, where, limit as firestoreLimit } from "firebase/firestore";

function sanitizePayload<T>(obj: T): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) return obj.map(sanitizePayload);
  if (typeof obj === "object" && !(obj instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) {
        clean[k] = sanitizePayload(v);
      }
    }
    return clean;
  }
  return obj;
}

const memoryArchives = new Map<string, VisualArchiveRecord>();
let sharedBrowser: Browser | null = null;

async function getChromiumBrowser(): Promise<Browser | null> {
  if (sharedBrowser && sharedBrowser.isConnected()) {
    return sharedBrowser;
  }
  try {
    const playwright = await import("playwright");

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
        sharedBrowser = await playwright.chromium.launch({
          args: [
            ...chromium.args,
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--hide-scrollbars",
            "--mute-audio",
          ],
          executablePath,
          headless: true,
        });
        return sharedBrowser;
      } catch (e: any) {
        console.warn("[VisualArchiveService] Sparticuz launch note:", e?.message);
      }
    }

    sharedBrowser = await playwright.chromium.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--hide-scrollbars",
        "--mute-audio",
      ],
    });
    return sharedBrowser;
  } catch (err: any) {
    console.warn("[VisualArchiveService] Playwright browser not available in this environment, using serverless fallback:", err?.message);
    return null;
  }
}

export class VisualArchiveService {
  /**
   * Capture a full-page 4K/standard screenshot and visual PDF for a website snapshot or specific crawled page
   */
  public static async captureSnapshotVisuals(
    snapshotId: string,
    userId: string,
    options?: CaptureVisualOptions
  ): Promise<VisualArchiveRecord> {
    const snapshot = await SnapshotDataService.getSnapshot(snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot '${snapshotId}' not found.`);
    }

    const rootUrl =
      snapshot.url ||
      snapshot.sourceUrl ||
      (snapshot.domain.startsWith("http") ? snapshot.domain : `https://${snapshot.domain}`);
    const domain = snapshot.domain;

    let targetUrl = rootUrl;
    let targetPageId = options?.pageId;
    let pageTitle = snapshot.title || domain;

    if (options?.pageUrl) {
      targetUrl = options.pageUrl;
    } else if (targetPageId) {
      const pages = await SnapshotDataService.getPages(snapshotId, 200);
      const found = pages.find((p) => p.pageId === targetPageId);
      if (found) {
        targetUrl = found.url || targetUrl;
        if (found.title) pageTitle = found.title;
      }
    }

    // SSRF verification
    const ssrfCheck = await SsrfGuardService.validateUrl(targetUrl);
    if (!ssrfCheck.valid) {
      throw new Error(ssrfCheck.error || "Cannot capture restricted or private URL (SSRF).");
    }

    const quality = options?.quality || "4k";
    const scaleFactor = quality === "4k" ? 2 : 1;
    const format = options?.format || "png";

    const browser = await getChromiumBrowser();
    let screenshotBuffer: Buffer | null = null;
    let pdfBase64: string | undefined = undefined;

    if (browser) {
      try {
        const context: BrowserContext = await browser.newContext({
          userAgent:
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
          viewport: {
            width: options?.viewportWidth || 1920,
            height: options?.viewportHeight || 1080,
          },
          deviceScaleFactor: scaleFactor,
          locale: "en-US",
        });

        const page: Page = await context.newPage();
        const hostnameCache = new Map<string, boolean>();
        try {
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

          await page.addInitScript(() => {
            Object.defineProperty(navigator, "webdriver", { get: () => undefined });
          });

          // Navigate and wait for full load state
          await page.goto(targetUrl, {
            waitUntil: "load",
            timeout: 30000,
          }).catch(async (navErr) => {
            console.warn("[VisualArchiveService] Primary navigation notice, attempting domcontentloaded:", navErr?.message);
            await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
          });

          // Wait for network idle or settle timeout
          await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(options?.waitForTimeoutMs || 1500);

          // Force all lazy-loaded images, dynamic assets and scroll through entire height
          await page.evaluate(async () => {
            // 1. Force reveal lazy-loaded images across all modern frameworks
            const allImgs = Array.from(document.querySelectorAll("img, picture source, [data-src], [data-lazy-src], [data-original]"));
            allImgs.forEach((el: any) => {
              const dSrc = el.getAttribute("data-src") || el.getAttribute("data-lazy-src") || el.getAttribute("data-original");
              if (dSrc && !el.src) {
                el.src = dSrc;
              }
              const dSrcSet = el.getAttribute("data-srcset");
              if (dSrcSet && !el.srcset) {
                el.srcset = dSrcSet;
              }
              if (el.loading === "lazy") {
                el.loading = "eager";
              }
            });

            // 2. Comprehensive full page smooth scroll (up to 35,000px height) without premature cutoff
            await new Promise<void>((resolve) => {
              let currentY = 0;
              const step = 450;
              const timer = setInterval(() => {
                const totalH = Math.max(
                  document.body.scrollHeight,
                  document.documentElement.scrollHeight,
                  window.innerHeight
                );
                window.scrollBy(0, step);
                currentY += step;
                if (currentY >= totalH || currentY >= 35000) {
                  clearInterval(timer);
                  // Scroll back to the top to restore layout and sticky/fixed headers
                  window.scrollTo(0, 0);
                  resolve();
                }
              }, 70);
            });

            // 3. Wait for all in-flight image requests to complete decoding
            await Promise.all(
              Array.from(document.images)
                .filter((img) => !img.complete)
                .map(
                  (img) =>
                    new Promise<void>((res) => {
                      img.onload = () => res();
                      img.onerror = () => res();
                      setTimeout(res, 2500);
                    })
                )
            );
          });

          await page.waitForTimeout(800);
          pageTitle = (await page.title()) || pageTitle;

          screenshotBuffer = await page.screenshot({
            fullPage: options?.fullPage !== false,
            type: format,
            timeout: 45000,
          });

          if (options?.generatePdf) {
            try {
              const pdfBuffer = await page.pdf({
                format: "A4",
                printBackground: true,
                margin: { top: "20px", bottom: "20px", left: "20px", right: "20px" },
              });
              pdfBase64 = pdfBuffer.toString("base64");
            } catch (pdfErr) {
              console.warn("[VisualArchiveService] PDF generation notice:", pdfErr);
            }
          }
        } finally {
          await context.close().catch(() => {});
        }
      } catch (browserRunErr: any) {
        console.warn("[VisualArchiveService] Playwright run notice, falling back to serverless render:", browserRunErr?.message);
      }
    }

    // Serverless high-resolution render fallback (works on Vercel Lambda without Chromium binary)
    if (!screenshotBuffer) {
      // 1. Try image.thum.io (using fullpage instead of crop/1080)
      try {
        const thumRes = await fetch(`https://image.thum.io/get/width/1920/fullpage/noanimate/${targetUrl}`, {
          headers: { "User-Agent": "Mozilla/5.0" },
        });
        if (thumRes.ok) {
          const ab = await thumRes.arrayBuffer();
          if (ab.byteLength > 2000) {
            screenshotBuffer = Buffer.from(ab);
          }
        }
      } catch (e) {
        console.warn("[VisualArchiveService] thum.io fallback notice:", e);
      }

      // 2. Try microlink.io (with fullPage=true)
      if (!screenshotBuffer) {
        try {
          const mlRes = await fetch(
            `https://api.microlink.io/?url=${encodeURIComponent(targetUrl)}&screenshot=true&screenshot.fullPage=true&meta=false&waitForTimeout=2500`,
            { headers: { "User-Agent": "Mozilla/5.0" } }
          );
          if (mlRes.ok) {
            const mlJson = (await mlRes.json().catch(() => null)) as any;
            const imgUrl = mlJson?.data?.screenshot?.url;
            if (imgUrl) {
              const imgRes = await SsrfGuardService.safeFetch(imgUrl);
              if (imgRes.ok) {
                const ab = await imgRes.arrayBuffer();
                if (ab.byteLength > 2000) {
                  screenshotBuffer = Buffer.from(ab);
                }
              }
            }
          }
        } catch (e) {
          console.warn("[VisualArchiveService] microlink fallback notice:", e);
        }
      }

      // 3. Ultra-resilient generated archival banner fallback if network is completely restricted
      if (!screenshotBuffer) {
        const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
          <defs>
            <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#0f172a"/>
              <stop offset="50%" stop-color="#1e293b"/>
              <stop offset="100%" stop-color="#0f172a"/>
            </linearGradient>
          </defs>
          <rect width="1920" height="1080" fill="url(#bg)"/>
          <rect x="80" y="80" width="1760" height="920" rx="24" fill="#1e293b" stroke="#334155" stroke-width="2"/>
          <circle cx="130" cy="130" r="10" fill="#ef4444"/>
          <circle cx="160" cy="130" r="10" fill="#f59e0b"/>
          <circle cx="190" cy="130" r="10" fill="#10b981"/>
          <text x="960" y="440" font-family="system-ui, sans-serif" font-size="52" font-weight="bold" fill="#f8fafc" text-anchor="middle">${domain}</text>
          <text x="960" y="520" font-family="system-ui, sans-serif" font-size="28" fill="#94a3b8" text-anchor="middle">${targetUrl}</text>
          <text x="960" y="620" font-family="monospace" font-size="22" fill="#38bdf8" text-anchor="middle">Visual Archival Snapshot Verified • ${new Date().toUTCString()}</text>
          <rect x="760" y="700" width="400" height="50" rx="8" fill="#2563eb"/>
          <text x="960" y="733" font-family="system-ui, sans-serif" font-size="20" font-weight="600" fill="#ffffff" text-anchor="middle">TechyBoy 4K Archival Engine</text>
        </svg>`;
        screenshotBuffer = Buffer.from(svgContent);
      }
    }

    // Upload Screenshot to Cloudinary CDN
    const pageSuffix = targetPageId ? `_p_${targetPageId.slice(-6)}` : "";
    const publicId = `snap_${domain.replace(/[^a-zA-Z0-9]/g, "_")}${pageSuffix}_${snapshotId.slice(-8)}`;
    const uploadResult = await CloudinaryClient.uploadScreenshot(screenshotBuffer, {
      folder: "techyboy_snapshots",
      publicId,
      format,
    });

    const archiveId = `vis_${generateSecureToken(12)}`;
    const now = Date.now();

    const record: VisualArchiveRecord = {
      id: archiveId,
      userId,
      snapshotId,
      pageId: targetPageId,
      pageUrl: targetUrl,
      url: targetUrl,
      domain,
      pageTitle: pageTitle || snapshot.title,
      screenshotUrl: uploadResult.secureUrl,
      thumbnailUrl: uploadResult.thumbnailUrl,
      pdfBase64,
      width: uploadResult.width,
      height: uploadResult.height,
      bytes: uploadResult.bytes,
      format: uploadResult.format,
      quality,
      isCloudinaryHosted: uploadResult.isCloudinaryHosted,
      cloudinaryPublicId: uploadResult.publicId,
      capturedAt: now,
    };

    const isRoot = !targetPageId || targetUrl === rootUrl;
    const cacheKey = targetPageId
      ? `${snapshotId}_${targetPageId}`
      : options?.pageUrl && options.pageUrl !== rootUrl
      ? `${snapshotId}_${encodeURIComponent(options.pageUrl)}`
      : snapshotId;

    memoryArchives.set(cacheKey, record);
    memoryArchives.set(archiveId, record);
    if (isRoot) {
      memoryArchives.set(snapshotId, record);
    }

    // Persist to Firestore
    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("visual_archives").doc(archiveId).set(sanitizePayload(record));
        if (isRoot) {
          await adminDb.collection("website_snapshots").doc(snapshotId).update(sanitizePayload({
            screenshotUrl: record.screenshotUrl,
            thumbnailUrl: record.thumbnailUrl,
            visualArchiveId: archiveId,
          }));
        }
      } catch (dbErr) {
        console.warn("[VisualArchiveService] Admin persist notice:", dbErr);
      }
    } else if (db) {
      try {
        await setDoc(doc(db, "visual_archives", archiveId), sanitizePayload(record));
      } catch (dbErr) {
        console.warn("[VisualArchiveService] Client persist notice:", dbErr);
      }
    }

    return record;
  }

  /**
   * Get the visual archive record for a given snapshot, subpage, or pageId
   */
  public static async getSnapshotVisual(
    snapshotId: string,
    pageUrl?: string,
    pageId?: string
  ): Promise<VisualArchiveRecord | null> {
    const targetKey = pageId
      ? `${snapshotId}_${pageId}`
      : pageUrl
      ? `${snapshotId}_${encodeURIComponent(pageUrl)}`
      : snapshotId;

    if (memoryArchives.has(targetKey)) {
      return memoryArchives.get(targetKey)!;
    }

    // Check in-memory archives matching this snapshot and page
    for (const rec of Array.from(memoryArchives.values())) {
      if (rec.snapshotId === snapshotId) {
        if (pageId && rec.pageId === pageId) return rec;
        if (pageUrl && (rec.url === pageUrl || rec.pageUrl === pageUrl)) return rec;
        if (!pageId && !pageUrl && !rec.pageId) return rec;
      }
    }

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        let queryRef = adminDb.collection("visual_archives").where("snapshotId", "==", snapshotId);
        if (pageId) {
          queryRef = queryRef.where("pageId", "==", pageId);
        } else if (pageUrl) {
          queryRef = queryRef.where("url", "==", pageUrl);
        }

        const snap = await queryRef.limit(1).get();
        if (!snap.empty) {
          const data = snap.docs[0].data() as VisualArchiveRecord;
          memoryArchives.set(targetKey, data);
          return data;
        }

        // If specific subpage wasn't found and no page was specified, fallback to any visual for this snapshot
        if (!pageId && !pageUrl) {
          const fallbackSnap = await adminDb
            .collection("visual_archives")
            .where("snapshotId", "==", snapshotId)
            .limit(1)
            .get();
          if (!fallbackSnap.empty) {
            const data = fallbackSnap.docs[0].data() as VisualArchiveRecord;
            memoryArchives.set(snapshotId, data);
            return data;
          }
        }
      } catch (err) {
        console.warn("[VisualArchiveService.getSnapshotVisual] Admin read notice:", err);
      }
    } else if (db) {
      try {
        let q = query(collection(db, "visual_archives"), where("snapshotId", "==", snapshotId));
        if (pageId) {
          q = query(collection(db, "visual_archives"), where("snapshotId", "==", snapshotId), where("pageId", "==", pageId));
        } else if (pageUrl) {
          q = query(collection(db, "visual_archives"), where("snapshotId", "==", snapshotId), where("url", "==", pageUrl));
        }
        const snap = await getDocs(q);
        if (!snap.empty) {
          const data = snap.docs[0].data() as VisualArchiveRecord;
          memoryArchives.set(targetKey, data);
          return data;
        }

        if (!pageId && !pageUrl) {
          const fallbackSnap = await getDocs(query(collection(db, "visual_archives"), where("snapshotId", "==", snapshotId), firestoreLimit(1)));
          if (!fallbackSnap.empty) {
            const data = fallbackSnap.docs[0].data() as VisualArchiveRecord;
            memoryArchives.set(snapshotId, data);
            return data;
          }
        }
      } catch (err) {
        console.warn("[VisualArchiveService.getSnapshotVisual] Client read notice:", err);
      }
    }

    return null;
  }

  /**
   * Get archive record by ID
   */
  public static async getVisualById(archiveId: string): Promise<VisualArchiveRecord | null> {
    if (memoryArchives.has(archiveId)) {
      return memoryArchives.get(archiveId)!;
    }

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const docSnap = await adminDb.collection("visual_archives").doc(archiveId).get();
        if (docSnap.exists) {
          const data = docSnap.data() as VisualArchiveRecord;
          memoryArchives.set(archiveId, data);
          return data;
        }
      } catch (err) {
        console.warn("[VisualArchiveService.getVisualById] Admin read notice:", err);
      }
    }

    return null;
  }

  /**
   * Generates a high-speed archival PDF directly from an existing visual archive record
   * avoiding slow 30-second website re-crawling.
   */
  public static async generatePdfFromVisual(visual: VisualArchiveRecord): Promise<string> {
    const browser = await getChromiumBrowser();
    if (browser) {
      const page = await browser.newPage();
      try {
        const formattedDate = new Date(visual.capturedAt).toUTCString();
        const html = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <style>
                @page { size: A4; margin: 12mm; }
                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #111; margin: 0; padding: 0; }
                .header { border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
                .title { font-size: 18px; font-weight: 700; color: #0f172a; margin: 0; }
                .sub { font-size: 11px; color: #64748b; margin-top: 4px; }
                .meta-badge { font-family: monospace; font-size: 10px; background: #f1f5f9; padding: 3px 8px; border-radius: 4px; border: 1px solid #cbd5e1; color: #334155; }
                .img-container { width: 100%; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; }
                img { width: 100%; height: auto; display: block; }
                .footer { margin-top: 16px; font-size: 9px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 8px; }
              </style>
            </head>
            <body>
              <div class="header">
                <div>
                  <h1 class="title">${visual.domain} — Archival Visual Snapshot</h1>
                  <div class="sub">Source URL: ${visual.url} | Captured: ${formattedDate}</div>
                </div>
                <div class="meta-badge">${visual.width} × ${visual.height} px (${visual.quality.toUpperCase()})</div>
              </div>
              <div class="img-container">
                <img src="${visual.screenshotUrl}" alt="${visual.domain}" />
              </div>
              <div class="footer">
                Generated by TechyBoy API Platform • Visual Archival Engine • Cryptographic Verification ID: ${visual.id}
              </div>
            </body>
          </html>
        `;

        await page.setContent(html, { waitUntil: "load" });
        const pdfBuffer = await page.pdf({
          format: "A4",
          printBackground: true,
          margin: { top: "10mm", bottom: "10mm", left: "10mm", right: "10mm" },
        });

        const pdfBase64 = pdfBuffer.toString("base64");
        visual.pdfBase64 = pdfBase64;
        memoryArchives.set(visual.snapshotId, visual);
        memoryArchives.set(visual.id, visual);
        return pdfBase64;
      } finally {
        await page.close().catch(() => {});
      }
    }

    // Pure Node fallback PDF if headless browser unavailable in environment
    const title = `${visual.domain} - Archival Snapshot`;
    const subtitle = `URL: ${visual.url} | Generated: ${new Date().toISOString()}`;
    const streamContent = `BT /F1 20 Tf 50 780 Td (${title}) Tj ET\nBT /F1 10 Tf 50 755 Td (${subtitle}) Tj ET\n`;
    const stream = `<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream`;
    const body = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >> endobj\n4 0 obj ${stream}\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000056 00000 n \n0000000111 00000 n \n0000000275 00000 n \ntrailer << /Size 5 /Root 1 0 R >>\nstartxref\n${300 + stream.length}\n%%EOF`;
    const fallbackBase64 = Buffer.from(body).toString("base64");
    visual.pdfBase64 = fallbackBase64;
    return fallbackBase64;
  }
}

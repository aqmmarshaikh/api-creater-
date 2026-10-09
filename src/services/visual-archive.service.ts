import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { CaptureVisualOptions, VisualArchiveRecord } from "@/types/visual-archive";
import { CloudinaryClient } from "@/lib/storage/cloudinary";
import { SnapshotDataService } from "./snapshot-data.service";
import { SsrfGuardService } from "./crawler/ssrf-guard.service";
import { generateSecureToken } from "@/lib/security/crypto";
import { getAdminFirestore, hasAdminCredentials } from "@/lib/firebase/admin";
import { db } from "@/lib/firebase/client";
import { collection, doc, getDoc, getDocs, setDoc, query, where } from "firebase/firestore";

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

async function getChromiumBrowser(): Promise<Browser> {
  if (sharedBrowser && sharedBrowser.isConnected()) {
    return sharedBrowser;
  }
  sharedBrowser = await chromium.launch({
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
}

export class VisualArchiveService {
  /**
   * Capture a full-page 4K/standard screenshot and visual PDF for a website snapshot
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

    const targetUrl =
      snapshot.url ||
      snapshot.sourceUrl ||
      (snapshot.domain.startsWith("http") ? snapshot.domain : `https://${snapshot.domain}`);
    const domain = snapshot.domain;

    // SSRF verification
    const ssrfCheck = await SsrfGuardService.validateUrl(targetUrl);
    if (!ssrfCheck.valid) {
      throw new Error(ssrfCheck.error || "Cannot capture restricted or private URL (SSRF).");
    }

    const quality = options?.quality || "4k";
    const scaleFactor = quality === "4k" ? 2 : 1;
    const format = options?.format || "png";

    const browser = await getChromiumBrowser();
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

    try {
      // 1. Anti-bot stealth
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "webdriver", { get: () => undefined });
      });

      // 2. Navigate with safe timeout
      await page.goto(targetUrl, {
        waitUntil: "domcontentloaded",
        timeout: 25000,
      });

      // Wait a moment for dynamic fonts/animations to settle
      await page.waitForTimeout(options?.waitForTimeoutMs || 1500);

      // 3. Scroll down gently to trigger lazy-loaded images & WebP assets
      await page.evaluate(async () => {
        await new Promise<void>((resolve) => {
          let totalHeight = 0;
          const distance = 500;
          const timer = setInterval(() => {
            const scrollHeight = document.body.scrollHeight;
            window.scrollBy(0, distance);
            totalHeight += distance;
            if (totalHeight >= scrollHeight || totalHeight >= 5000) {
              clearInterval(timer);
              window.scrollTo(0, 0);
              resolve();
            }
          }, 100);
        });
      });

      await page.waitForTimeout(600);

      const pageTitle = await page.title();

      // 4. Capture Full-Page Screenshot Buffer
      const screenshotBuffer = await page.screenshot({
        fullPage: options?.fullPage !== false,
        type: format,
      });

      // 5. Optional PDF Generation
      let pdfBase64: string | undefined = undefined;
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

      // Close browser context immediately to release RAM
      await context.close();

      // 6. Upload Screenshot to Cloudinary CDN
      const publicId = `snap_${snapshot.domain.replace(/[^a-zA-Z0-9]/g, "_")}_${snapshotId.slice(-8)}`;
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

      memoryArchives.set(snapshotId, record);
      memoryArchives.set(archiveId, record);

      // Persist to Firestore
      if (hasAdminCredentials()) {
        try {
          const adminDb = getAdminFirestore();
          await adminDb.collection("visual_archives").doc(archiveId).set(sanitizePayload(record));
          // Update website_snapshots with screenshot & thumbnail URLs
          await adminDb.collection("website_snapshots").doc(snapshotId).update(sanitizePayload({
            screenshotUrl: record.screenshotUrl,
            thumbnailUrl: record.thumbnailUrl,
            visualArchiveId: archiveId,
          }));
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
    } catch (err) {
      await context.close().catch(() => {});
      throw err;
    }
  }

  /**
   * Get the visual archive record for a given snapshot
   */
  public static async getSnapshotVisual(snapshotId: string): Promise<VisualArchiveRecord | null> {
    if (memoryArchives.has(snapshotId)) {
      return memoryArchives.get(snapshotId)!;
    }

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("visual_archives")
          .where("snapshotId", "==", snapshotId)
          .limit(1)
          .get();

        if (!snap.empty) {
          const data = snap.docs[0].data() as VisualArchiveRecord;
          memoryArchives.set(snapshotId, data);
          return data;
        }
      } catch (err) {
        console.warn("[VisualArchiveService.getSnapshotVisual] Admin read notice:", err);
      }
    } else if (db) {
      try {
        const q = query(collection(db, "visual_archives"), where("snapshotId", "==", snapshotId));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const data = snap.docs[0].data() as VisualArchiveRecord;
          memoryArchives.set(snapshotId, data);
          return data;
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
}

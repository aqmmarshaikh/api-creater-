import { SnapshotDataService } from "./snapshot-data.service";
import { PageSnapshotRecord, WebsiteSnapshotRecord } from "@/types/snapshot";
import {
  SnapshotDiffReport,
  PageDiffItem,
  DiffSummaryMetrics,
  TechStackDiff,
  SeoDiff,
  DesignTokensDiff,
  DetectedPriceChange,
  HeadingDiffItem,
} from "@/types/snapshot-diff";

// Helper to normalize URLs for 1:1 comparison
function normalizePagePath(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    let path = parsed.pathname.toLowerCase().replace(/\/+$/, "") || "/";
    return path;
  } catch {
    return rawUrl.toLowerCase().replace(/\/+$/, "") || "/";
  }
}

// Helper to extract human-readable time difference
function formatTimeDifference(msOld: number, msNew: number): string {
  const deltaMs = Math.abs(msNew - msOld);
  const minutes = Math.floor(deltaMs / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days} day${days > 1 ? "s" : ""} apart`;
  if (hours > 0) return `${hours} hour${hours > 1 ? "s" : ""} apart`;
  if (minutes > 0) return `${minutes} minute${minutes > 1 ? "s" : ""} apart`;
  return "Less than a minute apart";
}

// In-memory diff cache to make repeated comparisons instantaneous (1ms)
const memoryDiffCache = new Map<string, { report: SnapshotDiffReport; cachedAt: number }>();

// Regex to discover prices in text snippets
const PRICE_REGEX = /(?:₹|\$|€|£|Rs\.?)\s*[\d,]+(?:\.\d{2})?/gi;

function extractPricesFromText(text: string): string[] {
  if (!text || (!text.includes("$") && !text.includes("₹") && !text.includes("€") && !text.includes("£") && !text.toLowerCase().includes("rs"))) {
    return [];
  }
  const matches = text.match(PRICE_REGEX);
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

export class SnapshotDiffService {
  /**
   * Generates a comprehensive comparison report between two website snapshots
   */
  static async compareSnapshots(
    oldSnapshotId: string,
    newSnapshotId: string,
    options?: { generateAiSummary?: boolean }
  ): Promise<SnapshotDiffReport> {
    if (!oldSnapshotId || !newSnapshotId) {
      throw new Error("Both oldSnapshotId and newSnapshotId are required for comparison.");
    }

    if (oldSnapshotId === newSnapshotId) {
      throw new Error("Cannot diff identical snapshot IDs. Please select two distinct snapshots.");
    }

    // Fast in-memory cache check (cached for up to 5 minutes)
    const cacheKey = `${oldSnapshotId}_${newSnapshotId}_${options?.generateAiSummary ? "ai" : "no_ai"}`;
    const cachedEntry = memoryDiffCache.get(cacheKey);
    if (cachedEntry && Date.now() - cachedEntry.cachedAt < 5 * 60 * 1000) {
      return cachedEntry.report;
    }

    // 1 & 2. High-performance concurrent fetching: Fetch both snapshots & all pages in parallel!
    const [oldSnap, newSnap, oldPages, newPages] = await Promise.all([
      SnapshotDataService.getSnapshot(oldSnapshotId),
      SnapshotDataService.getSnapshot(newSnapshotId),
      SnapshotDataService.getPages(oldSnapshotId, 500),
      SnapshotDataService.getPages(newSnapshotId, 500),
    ]);

    if (!oldSnap) {
      throw new Error(`Baseline snapshot not found: ${oldSnapshotId}`);
    }
    if (!newSnap) {
      throw new Error(`Target snapshot not found: ${newSnapshotId}`);
    }

    // 3. Map pages by normalized path
    const oldPageMap = new Map<string, PageSnapshotRecord>();
    for (const p of oldPages) {
      oldPageMap.set(normalizePagePath(p.url), p);
    }

    const newPageMap = new Map<string, PageSnapshotRecord>();
    for (const p of newPages) {
      newPageMap.set(normalizePagePath(p.url), p);
    }

    const allPaths = Array.from(new Set([...oldPageMap.keys(), ...newPageMap.keys()])).sort();

    const pageDiffs: PageDiffItem[] = [];
    let pagesAdded = 0;
    let pagesRemoved = 0;
    let pagesModified = 0;
    let pagesUnchanged = 0;
    let totalWordDelta = 0;
    let priceChangesDetectedCount = 0;

    // 4. Compare page-by-page
    for (const path of allPaths) {
      const oldP = oldPageMap.get(path);
      const newP = newPageMap.get(path);

      if (!oldP && newP) {
        // ADDED PAGE
        pagesAdded++;
        const words = (newP.content?.paragraphs || []).join(" ").split(/\s+/).filter(Boolean).length;
        totalWordDelta += words;

        pageDiffs.push({
          url: newP.url,
          path,
          status: "ADDED",
          newTitle: newP.title,
          titleChanged: true,
          contentHashNew: newP.contentHash,
          wordCountNew: words,
          wordDelta: words,
          sampleTextChanges: {
            addedSnippets: (newP.content?.paragraphs || []).slice(0, 3),
            removedSnippets: [],
          },
        });
      } else if (oldP && !newP) {
        // REMOVED PAGE
        pagesRemoved++;
        const words = (oldP.content?.paragraphs || []).join(" ").split(/\s+/).filter(Boolean).length;
        totalWordDelta -= words;

        pageDiffs.push({
          url: oldP.url,
          path,
          status: "REMOVED",
          oldTitle: oldP.title,
          titleChanged: true,
          contentHashOld: oldP.contentHash,
          wordCountOld: words,
          wordDelta: -words,
          sampleTextChanges: {
            addedSnippets: [],
            removedSnippets: (oldP.content?.paragraphs || []).slice(0, 3),
          },
        });
      } else if (oldP && newP) {
        // BOTH EXIST -> CHECK FOR CHANGES
        const wordsOld = (oldP.content?.paragraphs || []).join(" ").split(/\s+/).filter(Boolean).length;
        const wordsNew = (newP.content?.paragraphs || []).join(" ").split(/\s+/).filter(Boolean).length;
        const delta = wordsNew - wordsOld;
        totalWordDelta += delta;

        const isContentHashDiff = Boolean(oldP.contentHash && newP.contentHash && oldP.contentHash !== newP.contentHash);
        const titleChanged = Boolean(oldP.title && newP.title && oldP.title.trim() !== newP.title.trim());

        // Heading diffing
        const oldHeadings = oldP.content?.headings || [];
        const newHeadings = newP.content?.headings || [];
        const headingDiffs: HeadingDiffItem[] = [];

        const oldHeadingTexts = new Set(oldHeadings.map((h) => h.text.trim()));
        const newHeadingTexts = new Set(newHeadings.map((h) => h.text.trim()));

        for (const h of newHeadings) {
          if (!oldHeadingTexts.has(h.text.trim())) {
            headingDiffs.push({ level: h.level, text: h.text, status: "ADDED" });
          } else {
            headingDiffs.push({ level: h.level, text: h.text, status: "UNCHANGED" });
          }
        }
        for (const h of oldHeadings) {
          if (!newHeadingTexts.has(h.text.trim())) {
            headingDiffs.push({ level: h.level, text: h.text, status: "REMOVED" });
          }
        }

        // Price comparison
        const oldPrices = extractPricesFromText((oldP.content?.paragraphs || []).join(" "));
        const newPrices = extractPricesFromText((newP.content?.paragraphs || []).join(" "));
        const priceChanges: DetectedPriceChange[] = [];

        if (oldPrices.length > 0 && newPrices.length > 0) {
          const removedPrices = oldPrices.filter((p) => !newPrices.includes(p));
          const addedPrices = newPrices.filter((p) => !oldPrices.includes(p));

          if (removedPrices.length > 0 || addedPrices.length > 0) {
            priceChanges.push({
              itemOrContext: newP.title || path,
              oldPrice: removedPrices.join(", ") || "N/A",
              newPrice: addedPrices.join(", ") || "N/A",
            });
            priceChangesDetectedCount += priceChanges.length;
          }
        }

        const isModified = isContentHashDiff || titleChanged || headingDiffs.some((h) => h.status !== "UNCHANGED") || priceChanges.length > 0;

        if (isModified) {
          pagesModified++;
        } else {
          pagesUnchanged++;
        }

        pageDiffs.push({
          url: newP.url,
          path,
          status: isModified ? "MODIFIED" : "UNCHANGED",
          oldTitle: oldP.title,
          newTitle: newP.title,
          titleChanged,
          contentHashOld: oldP.contentHash,
          contentHashNew: newP.contentHash,
          wordCountOld: wordsOld,
          wordCountNew: wordsNew,
          wordDelta: delta,
          headingsDiff: headingDiffs.length > 0 ? headingDiffs : undefined,
          priceChanges: priceChanges.length > 0 ? priceChanges : undefined,
        });
      }
    }

    // 5. Tech Stack Diff
    const oldTech = oldSnap.technologies || [];
    const newTech = newSnap.technologies || [];
    const oldTechNames = new Set(oldTech.map((t) => t.name.toLowerCase()));
    const newTechNames = new Set(newTech.map((t) => t.name.toLowerCase()));

    const techDiff: TechStackDiff = {
      added: newTech.filter((t) => !oldTechNames.has(t.name.toLowerCase())),
      removed: oldTech.filter((t) => !newTechNames.has(t.name.toLowerCase())),
      unchanged: newTech.filter((t) => oldTechNames.has(t.name.toLowerCase())),
    };

    // 6. SEO Diff
    const seoDiff: SeoDiff = {
      titleChanged: Boolean(oldSnap.title && newSnap.title && oldSnap.title !== newSnap.title),
      oldTitle: oldSnap.title,
      newTitle: newSnap.title,
      descriptionChanged: Boolean(oldSnap.description && newSnap.description && oldSnap.description !== newSnap.description),
      oldDescription: oldSnap.description,
      newDescription: newSnap.description,
    };

    // 7. Design Tokens Diff
    const oldPalette = oldSnap.designTokens?.colors?.palette || [];
    const newPalette = newSnap.designTokens?.colors?.palette || [];
    const oldPrimary = oldSnap.designTokens?.colors?.primary;
    const newPrimary = newSnap.designTokens?.colors?.primary;

    const designDiff: DesignTokensDiff = {
      colorsAdded: newPalette.filter((c) => !oldPalette.includes(c)),
      colorsRemoved: oldPalette.filter((c) => !newPalette.includes(c)),
      primaryColorChanged: Boolean(oldPrimary && newPrimary && oldPrimary !== newPrimary),
      oldPrimary,
      newPrimary,
      typographyChanged: Boolean(
        oldSnap.designTokens?.typography?.primaryFont !== newSnap.designTokens?.typography?.primaryFont
      ),
    };

    // 8. Volatility Score (0-100%)
    const totalPagesEvaluated = Math.max(1, allPaths.length);
    const volatilePages = pagesAdded + pagesRemoved + pagesModified;
    const volatilityScorePct = Math.min(100, Math.round((volatilePages / totalPagesEvaluated) * 100));

    const metrics: DiffSummaryMetrics = {
      totalOldPages: oldPages.length,
      totalNewPages: newPages.length,
      pagesAdded,
      pagesRemoved,
      pagesModified,
      pagesUnchanged,
      volatilityScorePct,
      totalWordDelta,
      priceChangesDetectedCount,
    };

    const oldTime = typeof oldSnap.createdAt === "number" ? oldSnap.createdAt : new Date(oldSnap.createdAt).getTime();
    const newTime = typeof newSnap.createdAt === "number" ? newSnap.createdAt : new Date(newSnap.createdAt).getTime();
    const timeDiffStr = formatTimeDifference(oldTime, newTime);

    // 9. Synthesize Executive Summary
    const changesList: string[] = [];
    if (pagesAdded > 0) changesList.push(`${pagesAdded} new page${pagesAdded > 1 ? "s" : ""} added`);
    if (pagesRemoved > 0) changesList.push(`${pagesRemoved} page${pagesRemoved > 1 ? "s" : ""} removed`);
    if (pagesModified > 0) changesList.push(`${pagesModified} page${pagesModified > 1 ? "s" : ""} modified`);
    if (priceChangesDetectedCount > 0) changesList.push(`${priceChangesDetectedCount} price movements detected`);
    if (techDiff.added.length > 0) changesList.push(`Tech stack added: ${techDiff.added.map((t) => t.name).join(", ")}`);
    if (seoDiff.titleChanged) changesList.push("Root SEO title updated");

    const executiveSummary =
      changesList.length > 0
        ? `Snapshot comparison for ${newSnap.domain} (${timeDiffStr}): Detected ${changesList.join(", ")} with a volatility score of ${volatilityScorePct}%.`
        : `Snapshot comparison for ${newSnap.domain} (${timeDiffStr}): Website is 100% stable with zero detected content, technical or structural modifications.`;

    // 10. Optional AI Summary using Google Gemini
    let aiInsights: string | undefined = undefined;
    if (options?.generateAiSummary) {
      aiInsights = await this.generateAiDiffSummary(newSnap.domain, metrics, techDiff, priceChangesDetectedCount);
    }

    const finalReport: SnapshotDiffReport = {
      domain: newSnap.domain || oldSnap.domain,
      oldSnapshotId,
      newSnapshotId,
      oldTimestamp: oldTime,
      newTimestamp: newTime,
      timeDifferenceReadable: timeDiffStr,
      metrics,
      techDiff,
      seoDiff,
      designDiff,
      pageDiffs,
      executiveSummary,
      aiInsights,
      generatedAt: Date.now(),
    };

    memoryDiffCache.set(cacheKey, { report: finalReport, cachedAt: Date.now() });
    return finalReport;
  }

  /**
   * Helper to synthesize AI executive summary using Gemini if API key is configured
   */
  private static async generateAiDiffSummary(
    domain: string,
    metrics: DiffSummaryMetrics,
    techDiff: TechStackDiff,
    priceCount: number
  ): Promise<string> {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
      if (!apiKey) return "";

      const prompt = `Analyze this automated website diff report for domain "${domain}":
- Pages Added: ${metrics.pagesAdded}
- Pages Removed: ${metrics.pagesRemoved}
- Pages Modified: ${metrics.pagesModified}
- Volatility Score: ${metrics.volatilityScorePct}%
- Price Movements: ${priceCount}
- New Technologies: ${techDiff.added.map((t) => t.name).join(", ") || "None"}

Provide a 2-3 bullet executive brief summarizing what this means for business intelligence, SEO, or competitor monitoring.`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500); // 2.5s maximum timeout to keep comparison ultra-fast

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 250, temperature: 0.2 },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (res.ok) {
        const json = await res.json();
        return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
      }
    } catch (err) {
      console.warn("[SnapshotDiffService] Gemini AI diff summary skipped or timed out:", err);
    }
    return "";
  }
}

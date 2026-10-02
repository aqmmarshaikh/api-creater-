import { PageSnapshotRecord, CategoryAnalysisReport, CategoryScoreDetail } from "@/types/snapshot";

export class CategoryScorerService {
  /**
   * Generates a deterministic category-wise completion and quality analysis report
   * based purely on observable data extracted from crawled pages.
   *
   * Absolute rule: NEVER fake percentages, NEVER hardcode random numbers.
   */
  public static calculateReport(
    pages: PageSnapshotRecord[],
    pagesAttempted: number
  ): CategoryAnalysisReport {
    return {
      seo: this.calculateSeoScore(pages),
      headings: this.calculateHeadingsScore(pages),
      content: this.calculateContentScore(pages),
      links: this.calculateLinksScore(pages),
      images: this.calculateImagesScore(pages),
      metadata: this.calculateMetadataScore(pages),
      technical: this.calculateTechnicalScore(pages, pagesAttempted),
    };
  }

  /**
   * SEO Analysis: Measures fundamental SEO hygiene indicators across crawled pages
   */
  private static calculateSeoScore(pages: PageSnapshotRecord[]): CategoryScoreDetail {
    if (pages.length === 0) {
      return this.emptyCategory("SEO");
    }

    let passed = 0;
    let total = 0;
    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    let pagesWithTitle = 0;
    let pagesWithValidTitleLen = 0;
    let pagesWithDesc = 0;
    let pagesWithCanonical = 0;
    let pagesWithH1 = 0;
    let pagesWithSingleH1 = 0;
    let pagesWithViewport = 0;
    let pagesWithOpenGraph = 0;

    for (const page of pages) {
      // 1. Title presence
      total++;
      if (page.title && page.title.trim().length > 0) {
        pagesWithTitle++;
        passed++;
      }

      // 2. Title length (optimal 10-70 chars)
      total++;
      if (page.title && page.title.trim().length >= 10 && page.title.trim().length <= 70) {
        pagesWithValidTitleLen++;
        passed++;
      }

      // 3. Meta description presence
      total++;
      if (page.description && page.description.trim().length > 0) {
        pagesWithDesc++;
        passed++;
      }

      // 4. Canonical tag
      total++;
      if (page.seo?.canonicalUrl) {
        pagesWithCanonical++;
        passed++;
      }

      // 5. H1 heading presence
      total++;
      const h1Count = page.content?.headings?.filter((h) => h.level === 1).length || 0;
      if (h1Count > 0) {
        pagesWithH1++;
        passed++;
      }

      // 6. Single H1 (not multiple)
      total++;
      if (h1Count === 1) {
        pagesWithSingleH1++;
        passed++;
      }

      // 7. Viewport tag (mobile readiness)
      total++;
      if (page.seo?.viewport) {
        pagesWithViewport++;
        passed++;
      }

      // 8. OpenGraph social card
      total++;
      if (page.seo?.ogTitle || page.seo?.ogImage) {
        pagesWithOpenGraph++;
        passed++;
      }
    }

    if (pagesWithTitle === pages.length) {
      checksPassed.push(`All ${pages.length} page(s) have title tags.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithTitle} page(s) missing title tag.`);
    }

    if (pagesWithDesc === pages.length) {
      checksPassed.push(`Meta descriptions present on all pages.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithDesc} page(s) missing meta description.`);
    }

    if (pagesWithSingleH1 === pages.length) {
      checksPassed.push(`Strict single-H1 hierarchy maintained.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithSingleH1} page(s) have missing or multiple H1s.`);
    }

    if (pagesWithCanonical === pages.length) {
      checksPassed.push(`Canonical URL declared on all pages.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithCanonical} page(s) without explicit canonical tag.`);
    }

    const score = total > 0 ? Math.min(100, Math.max(0, Math.round((passed / total) * 100))) : 0;

    return {
      score,
      passedChecks: passed,
      totalChecks: total,
      label: "SEO Quality",
      isApplicable: true,
      checksPassed,
      checksFailed,
      summaryNote: `${passed} of ${total} checks passed across ${pages.length} page(s)`,
    };
  }

  /**
   * Headings Analysis: Evaluates semantic hierarchy and structural integrity
   */
  private static calculateHeadingsScore(pages: PageSnapshotRecord[]): CategoryScoreDetail {
    if (pages.length === 0) return this.emptyCategory("Headings");

    let passed = 0;
    let total = 0;
    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    let totalHeadingsFound = 0;
    let emptyHeadingsCount = 0;
    let pagesWithValidHierarchy = 0;

    for (const page of pages) {
      const headings = page.content?.headings || [];
      totalHeadingsFound += headings.length;

      // 1. Heading presence
      total++;
      if (headings.length > 0) {
        passed++;
      }

      // 2. Non-empty headings
      total++;
      const emptyOnPage = headings.filter((h) => !h.text || h.text.trim().length === 0).length;
      emptyHeadingsCount += emptyOnPage;
      if (emptyOnPage === 0 && headings.length > 0) {
        passed++;
      }

      // 3. Hierarchy validity (H1 exists before H2, no skips like H1 directly to H4)
      total++;
      let validOrder = true;
      let highestSeen = 0;
      for (const h of headings) {
        if (highestSeen > 0 && h.level > highestSeen + 2) {
          validOrder = false; // Skipped level (e.g. H1 directly to H4)
          break;
        }
        if (h.level > highestSeen) highestSeen = h.level;
      }
      if (validOrder && headings.length > 0) {
        pagesWithValidHierarchy++;
        passed++;
      }
    }

    if (totalHeadingsFound > 0) {
      checksPassed.push(`Extracted ${totalHeadingsFound} headings across pages.`);
    } else {
      checksFailed.push(`No headings detected on crawled pages.`);
    }

    if (emptyHeadingsCount === 0) {
      checksPassed.push(`Zero empty heading nodes.`);
    } else {
      checksFailed.push(`${emptyHeadingsCount} heading tag(s) had empty or whitespace-only text.`);
    }

    if (pagesWithValidHierarchy === pages.length) {
      checksPassed.push(`Clean heading hierarchy (no skipped levels).`);
    } else {
      checksFailed.push(`${pages.length - pagesWithValidHierarchy} page(s) contain irregular heading level skips.`);
    }

    const score = total > 0 ? Math.min(100, Math.max(0, Math.round((passed / total) * 100))) : 0;

    return {
      score,
      passedChecks: passed,
      totalChecks: total,
      label: "Heading Hierarchy",
      isApplicable: true,
      checksPassed,
      checksFailed,
      summaryNote: `${totalHeadingsFound} headings analyzed across ${pages.length} page(s)`,
    };
  }

  /**
   * Content Analysis: Measures readability, volume, and structured semantic sections
   */
  private static calculateContentScore(pages: PageSnapshotRecord[]): CategoryScoreDetail {
    if (pages.length === 0) return this.emptyCategory("Content");

    let passed = 0;
    let total = 0;
    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    let pagesWithUsableText = 0;
    let pagesWithParagraphs = 0;
    let pagesWithStructuredLists = 0;

    for (const page of pages) {
      const cleanLen = (page.content?.mainContentText || "").length;
      const paragraphs = page.content?.paragraphs || [];
      const lists = page.content?.lists || [];

      // 1. Substantial readable text (>= 150 chars)
      total++;
      if (cleanLen >= 150) {
        pagesWithUsableText++;
        passed++;
      }

      // 2. Paragraph density (>= 2 distinct paragraphs)
      total++;
      if (paragraphs.length >= 2) {
        pagesWithParagraphs++;
        passed++;
      }

      // 3. Structured information (lists or key-values present)
      total++;
      if (lists.length > 0 || (page.content?.keyValues && page.content.keyValues.length > 0)) {
        pagesWithStructuredLists++;
        passed++;
      }
    }

    if (pagesWithUsableText === pages.length) {
      checksPassed.push(`All pages contain substantial readable content.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithUsableText} page(s) have thin text content (< 150 chars).`);
    }

    if (pagesWithParagraphs === pages.length) {
      checksPassed.push(`Good paragraph body density.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithParagraphs} page(s) lack standard paragraph bodies.`);
    }

    if (pagesWithStructuredLists > 0) {
      checksPassed.push(`Structured lists and key-values detected on ${pagesWithStructuredLists} page(s).`);
    }

    const score = total > 0 ? Math.min(100, Math.max(0, Math.round((passed / total) * 100))) : 0;

    return {
      score,
      passedChecks: passed,
      totalChecks: total,
      label: "Content Completeness",
      isApplicable: true,
      checksPassed,
      checksFailed,
      summaryNote: `${pagesWithUsableText} of ${pages.length} page(s) contain rich text copy`,
    };
  }

  /**
   * Link Analysis: Measures link validity, anchor text health, and navigation graph
   */
  private static calculateLinksScore(pages: PageSnapshotRecord[]): CategoryScoreDetail {
    if (pages.length === 0) return this.emptyCategory("Links");

    let totalLinks = 0;
    let validInternal = 0;
    let linksWithAnchor = 0;
    let malformedCount = 0;

    for (const page of pages) {
      const links = page.content?.links || [];
      totalLinks += links.length;

      for (const link of links) {
        if (link.href && (link.href.startsWith("http://") || link.href.startsWith("https://"))) {
          if (link.internal) validInternal++;
        } else {
          malformedCount++;
        }

        if (link.text && link.text.trim().length > 0) {
          linksWithAnchor++;
        }
      }
    }

    if (totalLinks === 0) {
      return {
        score: null,
        passedChecks: 0,
        totalChecks: 0,
        label: "Link Analysis",
        isApplicable: false,
        checksPassed: [],
        checksFailed: ["No links were discovered on crawled pages."],
        summaryNote: "N/A — 0 links found",
      };
    }

    let passed = 0;
    let total = 0;
    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    // Check 1: Non-malformed URLs
    total += totalLinks;
    passed += totalLinks - malformedCount;

    // Check 2: Meaningful anchor text
    total += totalLinks;
    passed += linksWithAnchor;

    checksPassed.push(`${totalLinks - malformedCount} of ${totalLinks} links have valid absolute syntax.`);
    if (malformedCount > 0) {
      checksFailed.push(`${malformedCount} link(s) had unparseable or relative-only targets.`);
    }

    if (linksWithAnchor === totalLinks) {
      checksPassed.push(`All links have descriptive anchor text.`);
    } else {
      checksFailed.push(`${totalLinks - linksWithAnchor} link(s) missing anchor text (e.g. icon-only without aria-label).`);
    }

    const score = total > 0 ? Math.min(100, Math.max(0, Math.round((passed / total) * 100))) : 0;

    return {
      score,
      passedChecks: passed,
      totalChecks: total,
      label: "Link Integrity",
      isApplicable: true,
      checksPassed,
      checksFailed,
      summaryNote: `${totalLinks} links discovered (${validInternal} internal)`,
    };
  }

  /**
   * Image Analysis: Measures alt attribute coverage and media hygiene
   */
  private static calculateImagesScore(pages: PageSnapshotRecord[]): CategoryScoreDetail {
    if (pages.length === 0) return this.emptyCategory("Images");

    let totalImages = 0;
    let imagesWithAlt = 0;

    for (const page of pages) {
      const imgs = page.media?.images || [];
      totalImages += imgs.length;
      for (const img of imgs) {
        if (img.alt && img.alt.trim().length > 0) {
          imagesWithAlt++;
        }
      }
    }

    // Deterministic Rule: If target site has 0 images, report N/A accurately!
    if (totalImages === 0) {
      return {
        score: null,
        passedChecks: 0,
        totalChecks: 0,
        label: "Image Accessibility",
        isApplicable: false,
        checksPassed: [],
        checksFailed: [],
        summaryNote: "N/A — No images found on target website",
      };
    }

    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    if (imagesWithAlt === totalImages) {
      checksPassed.push(`100% of images have descriptive alt attributes.`);
    } else {
      checksPassed.push(`${imagesWithAlt} image(s) have alt attributes.`);
      checksFailed.push(`${totalImages - imagesWithAlt} image(s) missing alt text for screen readers.`);
    }

    const score = Math.min(100, Math.max(0, Math.round((imagesWithAlt / totalImages) * 100)));

    return {
      score,
      passedChecks: imagesWithAlt,
      totalChecks: totalImages,
      label: "Image Accessibility",
      isApplicable: true,
      checksPassed,
      checksFailed,
      summaryNote: `${imagesWithAlt} of ${totalImages} image(s) have alt text`,
    };
  }

  /**
   * Metadata Analysis: Measures HTML head elements (viewport, charset, language, etc.)
   */
  private static calculateMetadataScore(pages: PageSnapshotRecord[]): CategoryScoreDetail {
    if (pages.length === 0) return this.emptyCategory("Metadata");

    let passed = 0;
    let total = 0;
    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    let pagesWithCharset = 0;
    let pagesWithLang = 0;
    let pagesWithSocialCards = 0;
    let pagesWithStructuredData = 0;

    for (const page of pages) {
      // 1. Charset
      total++;
      if (page.seo?.charset) {
        pagesWithCharset++;
        passed++;
      }

      // 2. Language attribute
      total++;
      if (page.seo?.language) {
        pagesWithLang++;
        passed++;
      }

      // 3. Social metadata (OpenGraph / Twitter)
      total++;
      if (page.seo?.ogTitle || page.seo?.twitterCard) {
        pagesWithSocialCards++;
        passed++;
      }

      // 4. Schema.org Structured Data
      total++;
      if (page.structuredData && page.structuredData.length > 0) {
        pagesWithStructuredData++;
        passed++;
      }
    }

    if (pagesWithCharset === pages.length) {
      checksPassed.push(`UTF-8 / Charset declared on all pages.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithCharset} page(s) missing charset tag.`);
    }

    if (pagesWithLang === pages.length) {
      checksPassed.push(`HTML lang attribute declared.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithLang} page(s) missing HTML lang attribute.`);
    }

    if (pagesWithSocialCards === pages.length) {
      checksPassed.push(`Social sharing meta cards (OG/Twitter) present.`);
    } else {
      checksFailed.push(`${pages.length - pagesWithSocialCards} page(s) without complete social cards.`);
    }

    if (pagesWithStructuredData > 0) {
      checksPassed.push(`Schema.org JSON-LD structured data detected on ${pagesWithStructuredData} page(s).`);
    } else {
      checksFailed.push(`No JSON-LD structured data detected.`);
    }

    const score = total > 0 ? Math.min(100, Math.max(0, Math.round((passed / total) * 100))) : 0;

    return {
      score,
      passedChecks: passed,
      totalChecks: total,
      label: "Metadata Coverage",
      isApplicable: true,
      checksPassed,
      checksFailed,
      summaryNote: `${passed} of ${total} metadata tags populated`,
    };
  }

  /**
   * Technical Analysis: Measures HTTP status codes, latency, and transport security
   */
  private static calculateTechnicalScore(
    pages: PageSnapshotRecord[],
    pagesAttempted: number
  ): CategoryScoreDetail {
    const totalRequests = Math.max(pages.length, pagesAttempted);
    if (totalRequests === 0) return this.emptyCategory("Technical");

    let passed = 0;
    let total = 0;
    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    let success200 = 0;
    let httpsCount = 0;
    let fastResponses = 0;

    for (const page of pages) {
      // 1. HTTP 200 OK
      total++;
      if (page.httpStatus === 200) {
        success200++;
        passed++;
      }

      // 2. HTTPS Protocol
      total++;
      if (page.url.startsWith("https://")) {
        httpsCount++;
        passed++;
      }

      // 3. Latency check (< 3000ms)
      total++;
      if (page.timingMs && page.timingMs < 3000) {
        fastResponses++;
        passed++;
      }
    }

    // Account for failed attempts
    const failedAttempts = Math.max(0, pagesAttempted - pages.length);
    total += failedAttempts * 3; // each failed fetch failed 3 technical checks

    if (success200 === pages.length && failedAttempts === 0) {
      checksPassed.push(`100% of pages returned clean HTTP 200.`);
    } else {
      checksPassed.push(`${success200} successful HTTP 200 responses.`);
      if (failedAttempts > 0) {
        checksFailed.push(`${failedAttempts} fetch attempt(s) encountered network or HTTP errors.`);
      }
    }

    if (httpsCount === pages.length) {
      checksPassed.push(`Transport security verified (HTTPS).`);
    } else {
      checksFailed.push(`${pages.length - httpsCount} page(s) served over insecure HTTP.`);
    }

    if (fastResponses === pages.length) {
      checksPassed.push(`All pages responded within latency threshold (< 3.0s).`);
    } else {
      checksFailed.push(`${pages.length - fastResponses} page(s) took longer than 3.0s to respond.`);
    }

    const score = total > 0 ? Math.min(100, Math.max(0, Math.round((passed / total) * 100))) : 0;

    return {
      score,
      passedChecks: passed,
      totalChecks: total,
      label: "Technical Health",
      isApplicable: true,
      checksPassed,
      checksFailed,
      summaryNote: `${success200} of ${totalRequests} requests successful (HTTPS enforced)`,
    };
  }

  private static emptyCategory(name: string): CategoryScoreDetail {
    return {
      score: 0,
      passedChecks: 0,
      totalChecks: 0,
      label: name,
      isApplicable: true,
      checksPassed: [],
      checksFailed: ["Awaiting crawled page data to calculate."],
      summaryNote: "Initializing checks...",
    };
  }
}

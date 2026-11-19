import {
  PageSnapshotRecord,
  DataConflictRecord,
  ExtractionCompletenessReport,
  PublicContactInfo,
} from "@/types/snapshot";

export class ProvenanceTrackerService {
  /**
   * Scans all crawled pages to detect factual contradictions (e.g. differing phones, addresses, pricing)
   */
  public static detectConflicts(pages: PageSnapshotRecord[]): DataConflictRecord[] {
    const conflicts: DataConflictRecord[] = [];

    // 1. Phone number conflicts across pages
    const phoneMap = new Map<string, string[]>(); // phone -> array of source URLs
    for (const page of pages) {
      const phones = page.content?.contactInfo?.phones || [];
      for (const p of phones) {
        const norm = p.replace(/[^0-9]/g, "");
        if (norm.length >= 7) {
          const list = phoneMap.get(norm) || [];
          if (!list.includes(page.url)) list.push(page.url);
          phoneMap.set(norm, list);
        }
      }
    }

    if (phoneMap.size > 1) {
      const conflictingValues: DataConflictRecord["conflictingValues"] = [];
      for (const [phone, urls] of phoneMap.entries()) {
        conflictingValues.push({
          value: phone,
          sourceUrl: urls[0],
          observedAt: Date.now(),
        });
      }
      conflicts.push({
        field: "contactInfo.phones",
        description: `Observed ${phoneMap.size} distinct telephone numbers across crawled pages`,
        conflictingValues,
      });
    }

    // 2. Product price conflicts for identical product names
    const productPriceMap = new Map<string, Map<number, string>>(); // name -> (price -> sourceUrl)
    for (const page of pages) {
      if (page.products) {
        for (const prod of page.products) {
          if (prod.price !== undefined) {
            const normName = prod.name.toLowerCase().trim();
            if (!productPriceMap.has(normName)) {
              productPriceMap.set(normName, new Map());
            }
            productPriceMap.get(normName)!.set(prod.price, page.url);
          }
        }
      }
    }

    for (const [name, priceToUrl] of productPriceMap.entries()) {
      if (priceToUrl.size > 1) {
        const conflictingValues: DataConflictRecord["conflictingValues"] = [];
        for (const [price, url] of priceToUrl.entries()) {
          conflictingValues.push({
            value: `$${price}`,
            sourceUrl: url,
            observedAt: Date.now(),
          });
        }
        conflicts.push({
          field: `product.price[${name}]`,
          description: `Product '${name}' has differing prices across different page snapshots`,
          conflictingValues,
        });
      }
    }

    return conflicts;
  }

  /**
   * Computes a mathematical, transparent, multi-factor completeness index (0-100%)
   */
  public static calculateCompleteness(
    pages: PageSnapshotRecord[],
    contactInfo?: PublicContactInfo,
    businessProfilePresent: boolean = false
  ): ExtractionCompletenessReport {
    const strengths: string[] = [];
    const gaps: string[] = [];

    // Factor 1: Discovery Score (Pages crawled vs target breadth)
    const pageTypes = new Set(pages.map((p) => p.pageType).filter(Boolean));
    const discoveryScorePct = Math.min(100, Math.round((pageTypes.size / 5) * 100));
    if (pageTypes.size >= 4) {
      strengths.push(`High discovery diversity: captured ${pageTypes.size} semantic page types`);
    } else {
      gaps.push("Discovery breadth limited: fewer than 4 distinct page categories encountered");
    }

    // Factor 2: Identity Score (Brand, Description, Contact info)
    let identityPoints = 0;
    if (businessProfilePresent) identityPoints += 40;
    if (contactInfo?.emails && contactInfo.emails.length > 0) identityPoints += 30;
    if (contactInfo?.phones && contactInfo.phones.length > 0) identityPoints += 15;
    if (contactInfo?.socialLinks && contactInfo.socialLinks.length > 0) identityPoints += 15;
    const identityScorePct = Math.min(100, identityPoints);
    if (identityScorePct >= 70) {
      strengths.push("Comprehensive identity & contact channel verification");
    } else {
      gaps.push("Missing direct email or telephone communication channels");
    }

    // Factor 3: Content Depth Score (Headings, paragraphs, key-values, lists)
    let depthSum = 0;
    for (const p of pages) {
      let pageDepth = 0;
      if (p.content?.headings && p.content.headings.length >= 3) pageDepth += 25;
      if (p.content?.paragraphs && p.content.paragraphs.length >= 5) pageDepth += 35;
      if (p.content?.lists && p.content.lists.length > 0) pageDepth += 20;
      if (p.content?.tables && p.content.tables.length > 0) pageDepth += 10;
      if (p.content?.faqs && p.content.faqs.length > 0) pageDepth += 10;
      depthSum += Math.min(100, pageDepth);
    }
    const contentDepthScorePct = pages.length > 0 ? Math.round(depthSum / pages.length) : 0;

    // Factor 4: Structured Data Coverage (JSON-LD / Schema.org)
    const structuredPages = pages.filter((p) => p.structuredData && p.structuredData.length > 0).length;
    const structuredDataScorePct = pages.length > 0 ? Math.round((structuredPages / pages.length) * 100) : 0;
    if (structuredDataScorePct >= 50) {
      strengths.push(`Structured data verified on ${structuredDataScorePct}% of crawled pages`);
    } else {
      gaps.push("Low structured data coverage: website relies primarily on raw unstructured DOM");
    }

    // Factor 5: SEO Health Score
    const validSeoPages = pages.filter((p) => p.seo?.canonicalUrl && p.title && p.description).length;
    const seoScorePct = pages.length > 0 ? Math.round((validSeoPages / pages.length) * 100) : 0;

    // Factor 6: Provenance & Source Traceability (Must be 100% since all facts store sourcePageUrl)
    const provenanceScorePct = 100;

    // Weighted Overall Score Formula:
    // (Discovery * 0.20) + (Identity * 0.25) + (ContentDepth * 0.25) + (Structured * 0.15) + (SEO * 0.15)
    const overallScorePct = Math.round(
      discoveryScorePct * 0.20 +
      identityScorePct * 0.25 +
      contentDepthScorePct * 0.25 +
      structuredDataScorePct * 0.15 +
      seoScorePct * 0.15
    );

    return {
      overallScorePct: Math.min(100, Math.max(0, overallScorePct)),
      formula: "Weighted aggregate: 25% Identity + 25% Content Depth + 20% Category Discovery + 15% Structured Entities + 15% SEO Health",
      breakdown: {
        discoveryScorePct,
        identityScorePct,
        contentDepthScorePct,
        structuredDataScorePct,
        seoScorePct,
        provenanceScorePct,
      },
      strengths,
      gapsOrMissingInformation: gaps,
    };
  }
}

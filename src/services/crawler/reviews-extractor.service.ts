import type { CheerioAPI } from "cheerio";
import { ExtractedReview, StructuredDataItem } from "@/types/snapshot";

export class ReviewsExtractorService {
  /**
   * Extracts customer reviews and testimonials from JSON-LD and testimonial components
   */
  public static extract(
    $: CheerioAPI,
    currentUrl: string,
    structuredData: StructuredDataItem[] = []
  ): ExtractedReview[] {
    const reviews: ExtractedReview[] = [];
    const seenBodies = new Set<string>();

    // 1. JSON-LD Review extraction
    for (const item of structuredData) {
      if (!item.parsed) continue;
      this.extractFromJsonLd(item.parsed, currentUrl, reviews, seenBodies);
    }

    // 2. Testimonial DOM Card Selectors
    const testimonialSelectors = [
      ".testimonial-item",
      ".testimonial-card",
      "[class*='testimonial-card']",
      "[class*='review-card']",
      ".review-item",
      "blockquote",
      "[class*='testimonial']",
      "[class*='Testimonial']",
    ];

    $(testimonialSelectors.join(", ")).each((idx, el) => {
      if (reviews.length >= 15) return false;

      // Extract review text
      const bodyEl = $(el).find("p, blockquote, .review-text, [class*='content'], [class*='quote']").first();
      const body = (bodyEl.length > 0 ? bodyEl.text() : $(el).text()).replace(/\s+/g, " ").trim();
      if (!body || body.length < 15 || body.length > 800) return;

      const bodyKey = body.slice(0, 80).toLowerCase();
      if (seenBodies.has(bodyKey)) return;

      // Extract author & role
      const authorEl = $(el).find(".author, .name, [class*='author'], [class*='name'], cite, strong").first();
      const author = authorEl.text().trim().slice(0, 50) || undefined;

      const roleEl = $(el).find(".role, .title, .company, [class*='role'], [class*='company']").first();
      const roleOrTitle = roleEl.text().trim().slice(0, 60) || undefined;

      // Extract star rating if present
      let rating: number | undefined = undefined;
      const starCount = $(el).find(".star, [class*='star'], svg[class*='star']").length;
      if (starCount >= 1 && starCount <= 5) {
        rating = starCount;
      }

      seenBodies.add(bodyKey);
      reviews.push({
        id: `rev_${reviews.length + 1}`,
        author,
        roleOrTitle,
        reviewBody: body.slice(0, 600),
        rating,
        sourcePageUrl: currentUrl,
      });
    });

    return reviews;
  }

  private static extractFromJsonLd(
    entity: any,
    currentUrl: string,
    reviews: ExtractedReview[],
    seenBodies: Set<string>
  ): void {
    if (!entity || typeof entity !== "object") return;

    const type = String(entity["@type"] || "");
    if (type === "Review" || type === "UserReview") {
      const body = String(entity.reviewBody || entity.description || "").trim();
      const bodyKey = body.slice(0, 80).toLowerCase();
      if (body && !seenBodies.has(bodyKey)) {
        seenBodies.add(bodyKey);
        const rating = entity.reviewRating ? parseFloat(entity.reviewRating.ratingValue) : undefined;
        const author = typeof entity.author === "string" ? entity.author : entity.author?.name ? String(entity.author.name) : undefined;

        reviews.push({
          id: `rev_ld_${reviews.length + 1}`,
          author,
          reviewBody: body.slice(0, 600),
          rating: !isNaN(rating as any) ? rating : undefined,
          datePublished: entity.datePublished ? String(entity.datePublished) : undefined,
          sourcePageUrl: currentUrl,
        });
      }
    }

    if (Array.isArray(entity.review)) {
      for (const r of entity.review) {
        this.extractFromJsonLd(r, currentUrl, reviews, seenBodies);
      }
    }

    if (Array.isArray(entity["@graph"])) {
      for (const sub of entity["@graph"]) {
        this.extractFromJsonLd(sub, currentUrl, reviews, seenBodies);
      }
    }
  }
}

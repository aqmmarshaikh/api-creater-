import type { CheerioAPI } from "cheerio";
import { ExtractedService, StructuredDataItem } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export class ServicesExtractorService {
  /**
   * Extracts structured business services, solutions, and offerings
   */
  public static extract(
    $: CheerioAPI,
    currentUrl: string,
    structuredData: StructuredDataItem[] = []
  ): ExtractedService[] {
    const services: ExtractedService[] = [];
    const seenNames = new Set<string>();

    // 1. JSON-LD Service entity extraction
    for (const item of structuredData) {
      if (!item.parsed) continue;
      this.extractFromJsonLd(item.parsed, currentUrl, services, seenNames);
    }

    // 2. DOM Services Containers
    const serviceCardSelectors = [
      ".service-card",
      ".service-item",
      "[class*='service-card']",
      "[class*='solution-card']",
      ".solution-item",
      "[class*='service-box']",
      "[class*='capability-card']",
    ];

    $(serviceCardSelectors.join(", ")).each((idx, el) => {
      if (services.length >= 15) return false;

      const titleEl = $(el).find("h2, h3, h4, [class*='title'], .heading").first();
      const name = titleEl.text().replace(/\s+/g, " ").trim();
      if (!name || name.length < 3 || name.length > 80 || seenNames.has(name.toLowerCase())) return;

      const descEl = $(el).find("p, .description, [class*='desc']").first();
      const description = descEl.text().replace(/\s+/g, " ").trim().slice(0, 400);

      const deliverables: string[] = [];
      $(el).find("ul li, ol li").each((_, li) => {
        const item = $(li).text().trim();
        if (item && item.length < 100) deliverables.push(item);
      });

      const ctaEl = $(el).find("a[href]").first();
      const ctaText = ctaEl.text().trim();
      const ctaHref = ctaEl.attr("href");

      seenNames.add(name.toLowerCase());
      services.push({
        id: `srv_${services.length + 1}`,
        name,
        description: description || undefined,
        deliverables: deliverables.length > 0 ? deliverables.slice(0, 8) : undefined,
        cta: ctaText ? { text: ctaText.slice(0, 30), href: ctaHref ? UrlNormalizerService.normalize(ctaHref, currentUrl) || ctaHref : undefined } : undefined,
        sourcePageUrl: currentUrl,
      });
    });

    return services;
  }

  private static extractFromJsonLd(
    entity: any,
    currentUrl: string,
    services: ExtractedService[],
    seenNames: Set<string>
  ): void {
    if (!entity || typeof entity !== "object") return;

    const type = String(entity["@type"] || "");
    if (type === "Service" || type === "FinancialProduct" || type.includes("Service")) {
      const name = String(entity.name || "").trim();
      if (name && !seenNames.has(name.toLowerCase())) {
        seenNames.add(name.toLowerCase());
        services.push({
          id: `srv_ld_${services.length + 1}`,
          name,
          description: entity.description ? String(entity.description).slice(0, 400).trim() : undefined,
          category: entity.category ? String(entity.category) : entity.serviceType ? String(entity.serviceType) : undefined,
          sourcePageUrl: currentUrl,
        });
      }
    }

    if (Array.isArray(entity["@graph"])) {
      for (const sub of entity["@graph"]) {
        this.extractFromJsonLd(sub, currentUrl, services, seenNames);
      }
    }
  }
}

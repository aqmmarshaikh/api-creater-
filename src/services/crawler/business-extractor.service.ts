import type { CheerioAPI } from "cheerio";
import { ExtractedBusinessProfile, PublicContactInfo, StructuredDataItem, OperatingHours } from "@/types/snapshot";

export class BusinessExtractorService {
  /**
   * Synthesizes a high-fidelity business profile from DOM, JSON-LD, and page metadata
   */
  public static extract(
    $: CheerioAPI,
    currentUrl: string,
    domain: string,
    structuredData: StructuredDataItem[] = [],
    existingContact?: PublicContactInfo
  ): ExtractedBusinessProfile {
    let brandName: string | undefined = undefined;
    let legalName: string | undefined = undefined;
    let description: string | undefined = undefined;
    let tagline: string | undefined = undefined;
    let industry: string | undefined = undefined;
    const targetAudience: string[] = [];
    const uniqueSellingPoints: string[] = [];
    const operatingHours: OperatingHours[] = [];
    const addresses: ExtractedBusinessProfile["addresses"] = [];

    // 1. JSON-LD Organization / LocalBusiness Extraction
    for (const item of structuredData) {
      if (!item.parsed) continue;
      this.extractFromOrganizationEntity(item.parsed, currentUrl, (data) => {
        if (data.name && !brandName) brandName = data.name;
        if (data.legalName && !legalName) legalName = data.legalName;
        if (data.description && !description) description = data.description;
        if (data.slogan && !tagline) tagline = data.slogan;
        if (data.address) addresses.push(data.address);
        if (data.openingHours) operatingHours.push(...data.openingHours);
      });
    }

    // 2. DOM Metadata & Brand Detection
    if (!brandName) {
      const siteName = $("meta[property='og:site_name']").attr("content");
      const appName = $("meta[name='application-name']").attr("content");
      if (siteName) brandName = siteName.trim();
      else if (appName) brandName = appName.trim();
      else {
        // Fallback: Infer from domain root
        const cleanDomain = domain.replace(/^www\./, "").split(".")[0];
        brandName = cleanDomain.charAt(0).toUpperCase() + cleanDomain.slice(1);
      }
    }

    if (!description) {
      description = $("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content");
    }

    // 3. Tagline / Hero Heading Detection
    if (!tagline) {
      const heroHeading = $("h1, .hero h2, [class*='hero'] h1, [class*='banner'] h1").first().text().replace(/\s+/g, " ").trim();
      if (heroHeading && heroHeading.length > 5 && heroHeading.length < 120) {
        tagline = heroHeading;
      }
    }

    // 4. Physical Address Detection in Footer & Contact Containers
    $("footer, .footer, address, [class*='contact'], [class*='address'], [itemprop='address']").each((_, el) => {
      if (addresses.length >= 5) return;
      const text = $(el).text().replace(/\s+/g, " ").trim();

      // Look for street address regex (e.g. "123 Main St, Suite 400, New York, NY 10001")
      const addressMatch = text.match(/(?:\d+\s+[A-Za-z0-9\s,.-]+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Way|Lane|Ln|Floor|Suite|Ste)\b[A-Za-z0-9\s,.-]+(?:\d{5}|\b[A-Z]{2}\b))/i);
      if (addressMatch) {
        const rawAddr = addressMatch[0].trim().slice(0, 150);
        if (!addresses.some((a) => a.raw.toLowerCase() === rawAddr.toLowerCase())) {
          addresses.push({
            raw: rawAddr,
            sourceUrl: currentUrl,
          });
        }
      }
    });

    // 5. Operating Hours Extraction
    $("time[itemprop='openingHours'], [class*='hours'], [class*='schedule'], dt:contains('Hours') + dd").each((_, el) => {
      if (operatingHours.length >= 7) return;
      const rawText = $(el).text().replace(/\s+/g, " ").trim();
      if (rawText && rawText.length > 4 && rawText.length < 80 && (rawText.includes(":") || rawText.includes("AM") || rawText.includes("PM"))) {
        if (!operatingHours.some((oh) => oh.raw === rawText)) {
          operatingHours.push({ raw: rawText });
        }
      }
    });

    // 6. USPs and Value Propositions
    $("[class*='benefit'], [class*='value-prop'], [class*='usp'], [class*='why-us'] li, [class*='feature'] h3").slice(0, 6).each((_, el) => {
      const usp = $(el).text().replace(/\s+/g, " ").trim();
      if (usp.length > 10 && usp.length < 120 && !uniqueSellingPoints.includes(usp)) {
        uniqueSellingPoints.push(usp);
      }
    });

    // 7. Industry & Audience Inference
    const textSample = $("body").text().slice(0, 3000).toLowerCase();
    if (textSample.includes("saas") || textSample.includes("cloud platform") || textSample.includes("software")) {
      industry = "Software / SaaS";
      targetAudience.push("Developers", "Enterprises", "Businesses");
    } else if (textSample.includes("ecommerce") || textSample.includes("shop") || textSample.includes("cart") || textSample.includes("checkout")) {
      industry = "E-Commerce / Retail";
      targetAudience.push("Consumers", "Shoppers");
    } else if (textSample.includes("agency") || textSample.includes("marketing") || textSample.includes("design studio")) {
      industry = "Creative / Marketing Agency";
      targetAudience.push("Clients", "Brands");
    } else if (textSample.includes("healthcare") || textSample.includes("medical") || textSample.includes("patient")) {
      industry = "Healthcare / Medicine";
    }

    return {
      brandName,
      legalName,
      tagline,
      description,
      industry,
      targetAudience: targetAudience.length > 0 ? targetAudience : undefined,
      uniqueSellingPoints: uniqueSellingPoints.length > 0 ? uniqueSellingPoints : undefined,
      operatingHours: operatingHours.length > 0 ? operatingHours : undefined,
      addresses: addresses.length > 0 ? addresses : undefined,
      contactInfo: existingContact || {},
      languages: [$("html").attr("lang") || "en"],
    };
  }

  private static extractFromOrganizationEntity(
    entity: any,
    currentUrl: string,
    callback: (data: {
      name?: string;
      legalName?: string;
      description?: string;
      slogan?: string;
      address?: { raw: string; sourceUrl: string; street?: string; city?: string; country?: string };
      openingHours?: OperatingHours[];
    }) => void
  ): void {
    if (!entity || typeof entity !== "object") return;

    const type = String(entity["@type"] || "");
    const isOrg =
      type === "Organization" ||
      type === "Corporation" ||
      type === "LocalBusiness" ||
      type.includes("Store") ||
      type.includes("Restaurant") ||
      type.includes("Company");

    if (isOrg) {
      let addrObj: any = undefined;
      if (entity.address) {
        const a = entity.address;
        if (typeof a === "string") {
          addrObj = { raw: a, sourceUrl: currentUrl };
        } else if (typeof a === "object") {
          const raw = [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode, a.addressCountry]
            .filter(Boolean)
            .join(", ");
          addrObj = {
            raw: raw || "Observed physical address",
            street: a.streetAddress,
            city: a.addressLocality,
            country: a.addressCountry,
            sourceUrl: currentUrl,
          };
        }
      }

      const openingHours: OperatingHours[] = [];
      if (Array.isArray(entity.openingHoursSpecification)) {
        for (const spec of entity.openingHoursSpecification) {
          const days = Array.isArray(spec.dayOfWeek) ? spec.dayOfWeek.join(", ") : String(spec.dayOfWeek || "");
          const hours = `${spec.opens || ""} - ${spec.closes || ""}`;
          openingHours.push({ days, hours, raw: `${days}: ${hours}` });
        }
      }

      callback({
        name: entity.name ? String(entity.name).trim() : undefined,
        legalName: entity.legalName ? String(entity.legalName).trim() : undefined,
        description: entity.description ? String(entity.description).trim() : undefined,
        slogan: entity.slogan ? String(entity.slogan).trim() : undefined,
        address: addrObj,
        openingHours: openingHours.length > 0 ? openingHours : undefined,
      });
    }

    if (Array.isArray(entity["@graph"])) {
      for (const sub of entity["@graph"]) {
        this.extractFromOrganizationEntity(sub, currentUrl, callback);
      }
    }
  }
}

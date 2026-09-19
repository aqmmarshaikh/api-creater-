import type { CheerioAPI } from "cheerio";
import { StructuredDataItem, SeoAuditSummary } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export interface ExtractedSeoData {
  canonicalUrl?: string;
  robotsDirective?: string;
  language?: string;
  viewport?: string;
  charset?: string;
  hreflang?: Array<{ lang: string; href: string }>;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: string;
  ogSiteName?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  schemaOrgTypes?: string[];
  structuredData: StructuredDataItem[];
  audit: SeoAuditSummary;
}

export class SeoExtractorService {
  public static extract($: CheerioAPI, currentUrl: string, headings: Array<{ level: number }>): ExtractedSeoData {
    const rawCanonical = $("link[rel='canonical']").attr("href");
    const canonicalUrl = rawCanonical ? UrlNormalizerService.normalize(rawCanonical, currentUrl) || rawCanonical : undefined;
    const robotsDirective = $("meta[name='robots']").attr("content") || "index, follow";
    const language = $("html").attr("lang") || $("meta[http-equiv='content-language']").attr("content") || undefined;
    const viewport = $("meta[name='viewport']").attr("content") || undefined;
    const charset = $("meta[charset]").attr("charset") || $("meta[http-equiv='Content-Type']").attr("content") || undefined;

    // Hreflang alternates
    const hreflang: Array<{ lang: string; href: string }> = [];
    $("link[rel='alternate'][hreflang]").each((_, el) => {
      const lang = $(el).attr("hreflang");
      const href = $(el).attr("href");
      if (lang && href) {
        const normalized = UrlNormalizerService.normalize(href, currentUrl) || href;
        hreflang.push({ lang, href: normalized });
      }
    });

    // OpenGraph
    const ogTitle = $("meta[property='og:title']").attr("content") || undefined;
    const ogDescription = $("meta[property='og:description']").attr("content") || undefined;
    const ogImageRaw = $("meta[property='og:image']").attr("content");
    const ogImage = ogImageRaw ? UrlNormalizerService.normalize(ogImageRaw, currentUrl) || ogImageRaw : undefined;
    const ogType = $("meta[property='og:type']").attr("content") || undefined;
    const ogSiteName = $("meta[property='og:site_name']").attr("content") || undefined;

    // Twitter / X
    const twitterCard = $("meta[name='twitter:card']").attr("content") || undefined;
    const twitterTitle = $("meta[name='twitter:title']").attr("content") || undefined;
    const twitterDescription = $("meta[name='twitter:description']").attr("content") || undefined;
    const twitterImageRaw = $("meta[name='twitter:image']").attr("content");
    const twitterImage = twitterImageRaw ? UrlNormalizerService.normalize(twitterImageRaw, currentUrl) || twitterImageRaw : undefined;

    // Schema.org / JSON-LD Extraction
    const structuredData: StructuredDataItem[] = [];
    const schemaOrgTypes = new Set<string>();

    $("script[type='application/ld+json']").each((_, el) => {
      const rawText = $(el).html()?.trim();
      if (!rawText) return;

      try {
        const parsed = JSON.parse(rawText);
        const items = Array.isArray(parsed) ? parsed : [parsed];

        for (const item of items) {
          if (!item) continue;
          const typeStr = item["@type"];
          if (typeStr) {
            const types = Array.isArray(typeStr) ? typeStr : [typeStr];
            types.forEach((t) => schemaOrgTypes.add(String(t)));
          }

          structuredData.push({
            type: String(item["@type"] || "Thing"),
            rawJson: rawText.slice(0, 4000),
            parsed: item,
            source: "json-ld",
          });
        }
      } catch {
        // Safe skip on malformed inline JSON-LD
      }
    });

    // Images alt text audit
    let totalImages = 0;
    let missingAlt = 0;
    $("img").each((_, el) => {
      totalImages++;
      const alt = $(el).attr("alt");
      if (!alt || alt.trim() === "") {
        missingAlt++;
      }
    });

    // SEO Issue Checks
    const title = $("title").text().trim();
    const metaDesc = $("meta[name='description']").attr("content") || "";
    const h1Count = headings.filter((h) => h.level === 1).length;

    const audit: SeoAuditSummary = {
      missingTitle: !title || title.length < 5,
      missingDescription: !metaDesc || metaDesc.length < 15,
      missingH1: h1Count === 0,
      multipleH1s: h1Count > 1,
      missingCanonical: !canonicalUrl,
      brokenCanonical: Boolean(canonicalUrl && !canonicalUrl.startsWith("http")),
      missingAltCount: missingAlt,
      totalImagesCount: totalImages,
      hasOpenGraph: Boolean(ogTitle || ogImage),
      hasTwitterCard: Boolean(twitterCard || twitterTitle),
      hasSchemaOrg: structuredData.length > 0,
    };

    return {
      canonicalUrl,
      robotsDirective,
      language,
      viewport,
      charset,
      hreflang: hreflang.slice(0, 10),
      ogTitle,
      ogDescription,
      ogImage,
      ogType,
      ogSiteName,
      twitterCard,
      twitterTitle,
      twitterDescription,
      twitterImage,
      schemaOrgTypes: Array.from(schemaOrgTypes),
      structuredData: structuredData.slice(0, 15),
      audit,
    };
  }
}

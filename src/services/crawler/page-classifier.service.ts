export interface PageClassificationResult {
  pageType: string;
  confidence: "high" | "medium" | "low";
  matchedSignals: string[];
}

export class PageClassifierService {
  /**
   * Deterministically classifies a web page into a high-utility semantic category
   */
  public static classify(
    url: string,
    title: string,
    headings: string[],
    schemaOrgTypes: string[] = []
  ): PageClassificationResult {
    const normalizedUrl = url.toLowerCase();
    const normalizedTitle = (title || "").toLowerCase();
    const joinedHeadings = headings.join(" ").toLowerCase();
    const signals: string[] = [];

    // 1. Homepage Detection
    try {
      const parsed = new URL(url);
      const path = parsed.pathname.replace(/\/$/, "");
      if (path === "" || path === "/" || path === "/index.html" || path === "/index.php" || path === "/home") {
        return {
          pageType: "homepage",
          confidence: "high",
          matchedSignals: ["URL root path"],
        };
      }
    } catch {}

    // 2. Schema.org structural signals
    for (const st of schemaOrgTypes) {
      const lowerSt = st.toLowerCase();
      if (lowerSt.includes("faq")) {
        return { pageType: "faq", confidence: "high", matchedSignals: ["Schema.org: FAQPage"] };
      }
      if (lowerSt.includes("product")) {
        return { pageType: "product", confidence: "high", matchedSignals: ["Schema.org: Product"] };
      }
      if (lowerSt.includes("article") || lowerSt.includes("blogposting")) {
        return { pageType: "article", confidence: "high", matchedSignals: ["Schema.org: Article"] };
      }
      if (lowerSt.includes("contactpage")) {
        return { pageType: "contact", confidence: "high", matchedSignals: ["Schema.org: ContactPage"] };
      }
      if (lowerSt.includes("aboutpage")) {
        return { pageType: "about", confidence: "high", matchedSignals: ["Schema.org: AboutPage"] };
      }
    }

    // 3. Category match rules
    const rules: Array<{
      type: string;
      urlPatterns: RegExp[];
      titlePatterns: RegExp[];
      headingPatterns: RegExp[];
    }> = [
      {
        type: "contact",
        urlPatterns: [/\/contact/i, /\/get-in-touch/i, /\/reach-us/i],
        titlePatterns: [/contact\s*us/i, /get\s*in\s*touch/i],
        headingPatterns: [/contact\s*us/i, /send\s*us\s*a\s*message/i, /our\s*offices/i],
      },
      {
        type: "about",
        urlPatterns: [/\/about/i, /\/who-we-are/i, /\/company/i, /\/our-story/i],
        titlePatterns: [/about\s*us/i, /who\s*we\s*are/i, /our\s*story/i, /our\s*mission/i],
        headingPatterns: [/about\s*us/i, /our\s*team/i, /our\s*mission/i, /our\s*values/i],
      },
      {
        type: "pricing",
        urlPatterns: [/\/pricing/i, /\/plans/i, /\/subscriptions/i],
        titlePatterns: [/pricing/i, /plans\s*&\s*pricing/i, /membership/i],
        headingPatterns: [/choose\s*your\s*plan/i, /simple\s*pricing/i, /monthly\s*billing/i],
      },
      {
        type: "documentation",
        urlPatterns: [/\/docs/i, /\/documentation/i, /\/api-docs/i, /\/guides/i, /\/developers/i],
        titlePatterns: [/documentation/i, /developer\s*docs/i, /api\s*reference/i],
        headingPatterns: [/getting\s*started/i, /quickstart/i, /installation/i, /api\s*overview/i],
      },
      {
        type: "faq",
        urlPatterns: [/\/faq/i, /\/frequently-asked/i, /\/questions/i, /\/help-center/i],
        titlePatterns: [/frequently\s*asked/i, /faq/i, /help\s*center/i],
        headingPatterns: [/frequently\s*asked\s*questions/i, /have\s*questions/i],
      },
      {
        type: "blog",
        urlPatterns: [/\/blog/i, /\/posts/i, /\/articles/i, /\/news/i, /\/insights/i],
        titlePatterns: [/blog/i, /latest\s*news/i, /insights\s*&\s*articles/i],
        headingPatterns: [/recent\s*posts/i, /from\s*the\s*blog/i, /latest\s*articles/i],
      },
      {
        type: "services",
        urlPatterns: [/\/services/i, /\/solutions/i, /\/what-we-do/i, /\/capabilities/i],
        titlePatterns: [/services/i, /our\s*solutions/i, /what\s*we\s*offer/i],
        headingPatterns: [/our\s*services/i, /tailored\s*solutions/i, /core\s*capabilities/i],
      },
      {
        type: "product",
        urlPatterns: [/\/products?/i, /\/features/i, /\/platform/i, /\/app/i],
        titlePatterns: [/product/i, /features/i, /platform\s*overview/i],
        headingPatterns: [/powerful\s*features/i, /product\s*tour/i, /built\s*for/i],
      },
      {
        type: "privacy",
        urlPatterns: [/\/privacy/i, /\/privacy-policy/i],
        titlePatterns: [/privacy\s*policy/i, /data\s*protection/i],
        headingPatterns: [/privacy\s*policy/i, /information\s*we\s*collect/i],
      },
      {
        type: "terms",
        urlPatterns: [/\/terms/i, /\/terms-of-service/i, /\/tos/i, /\/conditions/i],
        titlePatterns: [/terms\s*of\s*service/i, /terms\s*and\s*conditions/i],
        headingPatterns: [/terms\s*of\s*service/i, /user\s*agreement/i],
      },
      {
        type: "careers",
        urlPatterns: [/\/careers/i, /\/jobs/i, /\/work-with-us/i, /\/join-us/i],
        titlePatterns: [/careers/i, /open\s*positions/i, /join\s*our\s*team/i],
        headingPatterns: [/open\s*roles/i, /why\s*work\s*with\s*us/i, /life\s*at/i],
      },
    ];

    for (const rule of rules) {
      const urlMatch = rule.urlPatterns.some((p) => p.test(normalizedUrl));
      if (urlMatch) {
        signals.push(`URL pattern match for ${rule.type}`);
        return { pageType: rule.type, confidence: "high", matchedSignals: signals };
      }

      const titleMatch = rule.titlePatterns.some((p) => p.test(normalizedTitle));
      if (titleMatch) {
        signals.push(`Title keyword match for ${rule.type}`);
        return { pageType: rule.type, confidence: "high", matchedSignals: signals };
      }

      const headingMatch = rule.headingPatterns.some((p) => p.test(joinedHeadings));
      if (headingMatch) {
        signals.push(`Heading keyword match for ${rule.type}`);
        return { pageType: rule.type, confidence: "medium", matchedSignals: signals };
      }
    }

    return {
      pageType: "content",
      confidence: "low",
      matchedSignals: ["Default content fallback"],
    };
  }
}

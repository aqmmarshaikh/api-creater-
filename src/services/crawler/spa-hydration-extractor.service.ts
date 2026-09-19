import type { CheerioAPI } from "cheerio";

export interface SpaHydrationResult {
  hasHydrationState: boolean;
  framework?: string;
  extractedTitle?: string;
  extractedDescription?: string;
  headings: string[];
  paragraphs: string[];
  metadata: Record<string, any>;
}

export class SpaHydrationExtractorService {
  /**
   * Scans raw HTML for framework hydration scripts and parses observable data
   */
  public static extract($: CheerioAPI, html: string): SpaHydrationResult {
    const result: SpaHydrationResult = {
      hasHydrationState: false,
      headings: [],
      paragraphs: [],
      metadata: {},
    };

    // 1. Next.js Pages Router: <script id="__NEXT_DATA__">
    const nextDataEl = $("script#__NEXT_DATA__");
    if (nextDataEl.length > 0) {
      try {
        const json = JSON.parse(nextDataEl.html() || "{}");
        result.hasHydrationState = true;
        result.framework = "Next.js (Pages Router)";
        result.metadata.buildId = json.buildId;
        result.metadata.page = json.page;

        const pageProps = json.props?.pageProps;
        if (pageProps && typeof pageProps === "object") {
          this.extractTextFromObject(pageProps, result.headings, result.paragraphs);
          if (pageProps.title && typeof pageProps.title === "string") {
            result.extractedTitle = pageProps.title;
          }
          if (pageProps.description && typeof pageProps.description === "string") {
            result.extractedDescription = pageProps.description;
          }
        }
      } catch {}
    }

    // 2. Next.js App Router (RSC Payload Chunks: self.__next_f.push)
    if (!result.hasHydrationState && html.includes("self.__next_f.push")) {
      try {
        const matches = html.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
        if (matches && matches.length > 0) {
          result.hasHydrationState = true;
          result.framework = "Next.js (App Router / RSC)";

          matches.slice(0, 10).forEach((chunk) => {
            // Unescape JSON string
            const cleaned = chunk
              .replace(/self\.__next_f\.push\(\[1,"/g, "")
              .replace(/"\]\)$/g, "")
              .replace(/\\"/g, '"')
              .replace(/\\n/g, " ");

            // Look for sentences and headings in RSC payload
            const textMatches = cleaned.match(/[A-Z][a-zA-Z0-9\s,.'":;!?-]{20,200}/g);
            if (textMatches) {
              textMatches.slice(0, 5).forEach((t) => {
                if (!t.includes("$") && !t.includes("{") && !t.includes("/")) {
                  result.paragraphs.push(t.trim());
                }
              });
            }
          });
        }
      } catch {}
    }

    // 3. Nuxt.js: window.__NUXT__
    if (!result.hasHydrationState && html.includes("window.__NUXT__")) {
      result.hasHydrationState = true;
      result.framework = "Nuxt.js";
      const nuxtMatch = html.match(/window\.__NUXT__\s*=\s*(\{.+?\});/s);
      if (nuxtMatch) {
        try {
          const nuxtObj = JSON.parse(nuxtMatch[1]);
          this.extractTextFromObject(nuxtObj, result.headings, result.paragraphs);
        } catch {}
      }
    }

    return result;
  }

  private static extractTextFromObject(obj: any, headings: string[], paragraphs: string[], depth = 0): void {
    if (!obj || depth > 5) return;

    if (typeof obj === "string") {
      const clean = obj.trim();
      if (clean.length > 3 && clean.length < 80 && /^[A-Z0-9]/.test(clean)) {
        if (!headings.includes(clean)) headings.push(clean);
      } else if (clean.length >= 80 && clean.length < 600) {
        if (!paragraphs.includes(clean)) paragraphs.push(clean);
      }
      return;
    }

    if (Array.isArray(obj)) {
      obj.slice(0, 15).forEach((item) => this.extractTextFromObject(item, headings, paragraphs, depth + 1));
      return;
    }

    if (typeof obj === "object") {
      const keys = Object.keys(obj).slice(0, 20);
      for (const k of keys) {
        // Skip code/hashes/keys
        if (k.toLowerCase().includes("token") || k.toLowerCase().includes("secret") || k.startsWith("_")) {
          continue;
        }
        this.extractTextFromObject(obj[k], headings, paragraphs, depth + 1);
      }
    }
  }
}

import type { CheerioAPI } from "cheerio";
import { TechnologyEvidence } from "@/types/snapshot";

interface TechRule {
  name: string;
  category: string;
  detect: ($: CheerioAPI, html: string, headers?: Headers) => { matched: boolean; evidence?: string; confidence?: "high" | "medium" | "low" };
}

export class TechDetectorService {
  private static readonly RULES: TechRule[] = [
    // Next.js
    {
      name: "Next.js",
      category: "Framework",
      detect: ($, html, headers) => {
        if ($("script#__NEXT_DATA__").length > 0) {
          return { matched: true, evidence: "DOM: <script id='__NEXT_DATA__'>", confidence: "high" };
        }
        if (html.includes("/_next/static/")) {
          return { matched: true, evidence: "Script asset: /_next/static/ bundle path", confidence: "high" };
        }
        if (headers?.get("x-powered-by")?.includes("Next.js")) {
          return { matched: true, evidence: "HTTP Header: x-powered-by: Next.js", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // React
    {
      name: "React",
      category: "UI Library",
      detect: ($, html) => {
        if ($("[data-reactroot], [data-reactid]").length > 0) {
          return { matched: true, evidence: "DOM attribute: data-reactroot", confidence: "high" };
        }
        if (html.includes("react.production.min.js") || html.includes("react-dom") || html.includes("__reactFiber$")) {
          return { matched: true, evidence: "Script/Symbol: React DOM bundle signature", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Vue.js
    {
      name: "Vue.js",
      category: "Framework",
      detect: ($, html) => {
        if ($("[data-v-], [v-cloak], [v-app]").length > 0) {
          return { matched: true, evidence: "DOM attribute: Vue scoped CSS (data-v-*)", confidence: "high" };
        }
        if (html.includes("__vue__") || html.includes("vue.min.js") || html.includes("/vue@")) {
          return { matched: true, evidence: "Script/Global: Vue runtime signature", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Nuxt.js
    {
      name: "Nuxt.js",
      category: "Framework",
      detect: ($, html) => {
        if (html.includes("window.__NUXT__") || html.includes("/_nuxt/")) {
          return { matched: true, evidence: "Script/Global: window.__NUXT__ payload", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Angular
    {
      name: "Angular",
      category: "Framework",
      detect: ($, html) => {
        if ($("[ng-version], [ng-app], [_nghost-]").length > 0) {
          const version = $("[ng-version]").attr("ng-version");
          return { matched: true, evidence: `DOM: [ng-version='${version || "unknown"}']`, confidence: "high" };
        }
        if (html.includes("main.es2015.") || html.includes("polyfills.es2015.")) {
          return { matched: true, evidence: "Script: Angular CLI production bundle structure", confidence: "medium" };
        }
        return { matched: false };
      },
    },
    // Svelte
    {
      name: "Svelte",
      category: "UI Library",
      detect: ($, html) => {
        if (html.match(/class="svelte-[a-zA-Z0-9]+"/)) {
          return { matched: true, evidence: "CSS class: svelte-* scoped component style", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Tailwind CSS
    {
      name: "Tailwind CSS",
      category: "CSS Framework",
      detect: ($, html) => {
        // Look for characteristic multi-utility combinations
        const hasTailwindClasses = html.includes("flex-col") && html.includes("items-center") && (html.includes("justify-between") || html.includes("rounded-lg"));
        if (hasTailwindClasses) {
          return { matched: true, evidence: "Utility CSS classes: flex-col, items-center, rounded-lg", confidence: "high" };
        }
        if (html.includes("tailwindcss") || html.includes("/tailwind.")) {
          return { matched: true, evidence: "Stylesheet reference: tailwindcss", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // WordPress
    {
      name: "WordPress",
      category: "CMS",
      detect: ($, html) => {
        if ($("meta[name='generator'][content*='WordPress']").length > 0) {
          const gen = $("meta[name='generator'][content*='WordPress']").attr("content");
          return { matched: true, evidence: `Meta generator: ${gen}`, confidence: "high" };
        }
        if (html.includes("/wp-content/") || html.includes("/wp-includes/")) {
          return { matched: true, evidence: "Asset paths: /wp-content/ theme structure", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Webflow
    {
      name: "Webflow",
      category: "CMS",
      detect: ($, html) => {
        if ($("html[data-wf-page], html[data-wf-site]").length > 0) {
          return { matched: true, evidence: "HTML attributes: data-wf-site / data-wf-page", confidence: "high" };
        }
        if (html.includes("webflow.com") || html.includes("assets.website-files.com")) {
          return { matched: true, evidence: "Asset CDN: Webflow asset hosting domain", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Shopify
    {
      name: "Shopify",
      category: "E-Commerce",
      detect: ($, html) => {
        if (html.includes("cdn.shopify.com") || html.includes("Shopify.theme")) {
          return { matched: true, evidence: "Script/CDN: cdn.shopify.com theme core", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Google Analytics / Tag Manager
    {
      name: "Google Analytics (GA4/GTM)",
      category: "Analytics",
      detect: ($, html) => {
        if (html.includes("googletagmanager.com/gtag/js") || html.includes("googletagmanager.com/gtm.js")) {
          return { matched: true, evidence: "Script tag: googletagmanager.com loader", confidence: "high" };
        }
        if (html.includes("google-analytics.com/analytics.js")) {
          return { matched: true, evidence: "Script tag: google-analytics.com legacy script", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Cloudflare
    {
      name: "Cloudflare",
      category: "CDN & Security",
      detect: ($, html, headers) => {
        const serverHeader = headers?.get("server")?.toLowerCase() || "";
        const cfRay = headers?.get("cf-ray");
        if (serverHeader.includes("cloudflare") || cfRay) {
          return { matched: true, evidence: `HTTP Header: server: cloudflare (cf-ray: ${cfRay || "present"})`, confidence: "high" };
        }
        if (html.includes("/cdn-cgi/")) {
          return { matched: true, evidence: "Resource path: /cdn-cgi/ security endpoint", confidence: "high" };
        }
        return { matched: false };
      },
    },
    // Vercel
    {
      name: "Vercel",
      category: "Hosting & Edge",
      detect: ($, html, headers) => {
        const serverHeader = headers?.get("server")?.toLowerCase() || "";
        const vercelId = headers?.get("x-vercel-id");
        if (serverHeader.includes("vercel") || vercelId) {
          return { matched: true, evidence: `HTTP Header: x-vercel-id: ${vercelId ? "present" : "header observed"}`, confidence: "high" };
        }
        return { matched: false };
      },
    },
  ];

  /**
   * Detects observable technologies with empirical evidence
   */
  public static detect($: CheerioAPI, html: string, headers?: Headers): TechnologyEvidence[] {
    const detected: TechnologyEvidence[] = [];

    for (const rule of this.RULES) {
      try {
        const result = rule.detect($, html, headers);
        if (result.matched) {
          detected.push({
            name: rule.name,
            category: rule.category,
            confidence: result.confidence || "high",
            evidence: result.evidence,
          });
        }
      } catch {}
    }

    return detected;
  }
}

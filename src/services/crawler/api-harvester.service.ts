import type { CheerioAPI } from "cheerio";
import { DiscoveredApiEndpoint } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export class ApiHarvesterService {
  /**
   * Reverse-engineers and extracts internal/public APIs, GraphQL queries, and JSON feeds
   * from intercepted network traffic, inline JavaScript bundles, hydration scripts, and HTML forms.
   */
  public static extract(
    $: CheerioAPI,
    currentUrl: string,
    domain: string,
    html: string,
    interceptedNetworkJson: Array<{ url: string; data: any }> = []
  ): DiscoveredApiEndpoint[] {
    const apis: DiscoveredApiEndpoint[] = [];
    const seenEndpoints = new Set<string>();

    // 1. Extract from intercepted live network requests (Highest Fidelity)
    for (const item of interceptedNetworkJson) {
      if (!item.url) continue;
      try {
        const parsedUrl = new URL(item.url);
        const endpointPath = parsedUrl.pathname;
        const key = `GET:${endpointPath}`.toLowerCase();

        if (!seenEndpoints.has(key)) {
          seenEndpoints.add(key);

          const params = Array.from(parsedUrl.searchParams.keys());
          let category: DiscoveredApiEndpoint["category"] = "rest";
          if (endpointPath.includes("graphql")) category = "graphql";
          else if (endpointPath.endsWith(".json") || endpointPath.includes("/feed")) category = "json_feed";
          else if (/auth|login|token|session/i.test(endpointPath)) category = "auth";

          let sampleSnippet: string | undefined = undefined;
          if (item.data && typeof item.data === "object") {
            const keys = Object.keys(item.data).slice(0, 8);
            sampleSnippet = `JSON Keys: [${keys.join(", ")}]`;
          }

          apis.push({
            id: `api_net_${apis.length + 1}`,
            endpoint: endpointPath,
            fullUrl: item.url,
            method: "GET",
            category,
            parameters: params.length > 0 ? params : undefined,
            sampleResponseSnippet: sampleSnippet,
            sourcePageUrl: currentUrl,
            discoveryMethod: "network_interception",
          });
        }
      } catch {}
    }

    // 2. Static Analysis: Scan inline JavaScript and script bundles for API routes
    const apiRegex = /(?:["'`])(\/(?:api|v[0-9]+|graphql|wp-json|trpc|rpc|rest|odata|data)\/[a-zA-Z0-9_\-\.\/]+)(?:["'`])/g;
    let match: RegExpExecArray | null;

    // Scan inside <script> tags
    $("script").each((_, scriptEl) => {
      const scriptContent = $(scriptEl).html() || "";
      if (scriptContent.length > 10 && scriptContent.length < 500000) {
        while ((match = apiRegex.exec(scriptContent)) !== null) {
          const rawEndpoint = match[1];
          if (rawEndpoint && rawEndpoint.length > 4 && rawEndpoint.length < 150) {
            const cleanPath = rawEndpoint.split("?")[0];
            const key = `GET:${cleanPath}`.toLowerCase();

            if (!seenEndpoints.has(key)) {
              seenEndpoints.add(key);

              let category: DiscoveredApiEndpoint["category"] = "rest";
              if (cleanPath.includes("graphql")) category = "graphql";
              else if (cleanPath.endsWith(".json")) category = "json_feed";
              else if (/auth|login|token/i.test(cleanPath)) category = "auth";

              apis.push({
                id: `api_js_${apis.length + 1}`,
                endpoint: cleanPath,
                fullUrl: UrlNormalizerService.normalize(cleanPath, currentUrl) || `https://${domain}${cleanPath}`,
                method: cleanPath.includes("graphql") || /create|update|submit|delete/i.test(cleanPath) ? "POST" : "GET",
                category,
                sourcePageUrl: currentUrl,
                discoveryMethod: "script_analysis",
              });
            }
          }
        }
      }
    });

    // 3. Scan Next.js / Nuxt / SvelteKit Client Manifest Scripts
    $("script#__NEXT_DATA__, script[type='application/json']").each((_, el) => {
      try {
        const jsonText = $(el).html();
        if (jsonText) {
          const parsed = JSON.parse(jsonText);
          const pagePath = parsed.page;
          if (pagePath && typeof pagePath === "string" && pagePath.startsWith("/api/")) {
            const key = `GET:${pagePath}`.toLowerCase();
            if (!seenEndpoints.has(key)) {
              seenEndpoints.add(key);
              apis.push({
                id: `api_manifest_${apis.length + 1}`,
                endpoint: pagePath,
                fullUrl: `https://${domain}${pagePath}`,
                method: "GET",
                category: "rest",
                sourcePageUrl: currentUrl,
                discoveryMethod: "script_analysis",
              });
            }
          }
        }
      } catch {}
    });

    // 4. Form Actions (REST POST/GET Endpoints)
    $("form[action]").each((_, formEl) => {
      const action = $(formEl).attr("action");
      if (action && !action.startsWith("javascript:") && !action.startsWith("#")) {
        const method = ($(formEl).attr("method") || "GET").toUpperCase() as any;
        const normalized = UrlNormalizerService.normalize(action, currentUrl);
        if (normalized && UrlNormalizerService.isInternalDomain(normalized, domain)) {
          const parsed = new URL(normalized);
          const cleanPath = parsed.pathname;
          const key = `${method}:${cleanPath}`.toLowerCase();

          if (!seenEndpoints.has(key)) {
            seenEndpoints.add(key);

            const formInputs: string[] = [];
            $(formEl).find("input[name], select[name], textarea[name]").each((_, inp) => {
              const name = $(inp).attr("name");
              if (name && !formInputs.includes(name)) formInputs.push(name);
            });

            apis.push({
              id: `api_form_${apis.length + 1}`,
              endpoint: cleanPath,
              fullUrl: normalized,
              method: method === "POST" ? "POST" : "GET",
              category: /auth|login|signup|register/i.test(cleanPath) ? "auth" : "internal",
              parameters: formInputs.length > 0 ? formInputs : undefined,
              sourcePageUrl: currentUrl,
              discoveryMethod: "form_action",
            });
          }
        }
      }
    });

    return apis.slice(0, 30);
  }
}

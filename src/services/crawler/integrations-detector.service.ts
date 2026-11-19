import type { CheerioAPI } from "cheerio";
import { DetectedIntegration } from "@/types/snapshot";

interface KnownIntegrationRule {
  name: string;
  category: DetectedIntegration["category"];
  pattern: RegExp;
}

export class IntegrationsDetectorService {
  private static readonly RULES: KnownIntegrationRule[] = [
    // 1. Analytics & Tracking
    { name: "Google Analytics / Tag Manager", category: "analytics", pattern: /(?:googletagmanager\.com\/gtag|google-analytics\.com\/analytics\.js|gtag\()/i },
    { name: "Mixpanel", category: "analytics", pattern: /(?:cdn\.mxpnl\.com|mixpanel\.init)/i },
    { name: "Hotjar", category: "analytics", pattern: /(?:static\.hotjar\.com|_hjSettings)/i },
    { name: "PostHog", category: "analytics", pattern: /(?:posthog\.init|app\.posthog\.com)/i },
    { name: "Segment", category: "analytics", pattern: /(?:cdn\.segment\.com\/analytics\.js)/i },
    { name: "Meta / Facebook Pixel", category: "analytics", pattern: /(?:connect\.facebook\.net\/.*\/fbevents\.js|fbq\()/i },
    { name: "TikTok Pixel", category: "analytics", pattern: /(?:analytics\.tiktok\.com\/i18n\/pixel)/i },

    // 2. Payments & Checkout
    { name: "Stripe", category: "payment", pattern: /(?:js\.stripe\.com\/v[0-9]+|Stripe\()/i },
    { name: "PayPal", category: "payment", pattern: /(?:paypal\.com\/sdk\/js|paypalobjects\.com)/i },
    { name: "Razorpay", category: "payment", pattern: /(?:checkout\.razorpay\.com)/i },
    { name: "Shopify Pay", category: "payment", pattern: /(?:cdn\.shopify\.com\/shopifycloud\/shopify_pay)/i },
    { name: "Klarna", category: "payment", pattern: /(?:x\.klarnacdn\.net)/i },
    { name: "Paddle", category: "payment", pattern: /(?:cdn\.paddle\.com\/paddle\/paddle\.js)/i },

    // 3. Chat & Customer Support
    { name: "Intercom", category: "chat_support", pattern: /(?:widget\.intercom\.io|Intercom\()/i },
    { name: "Crisp", category: "chat_support", pattern: /(?:client\.crisp\.chat)/i },
    { name: "Zendesk", category: "chat_support", pattern: /(?:static\.zdassets\.com|zE\()/i },
    { name: "Tawk.to", category: "chat_support", pattern: /(?:embed\.tawk\.to)/i },
    { name: "WhatsApp Chat", category: "chat_support", pattern: /(?:wa\.me\/|api\.whatsapp\.com\/send)/i },
    { name: "LiveChat", category: "chat_support", pattern: /(?:cdn\.livechatinc\.com)/i },

    // 4. Marketing & Email
    { name: "HubSpot", category: "marketing", pattern: /(?:js\.hs-scripts\.com|js\.hsforms\.net)/i },
    { name: "Klaviyo", category: "marketing", pattern: /(?:static\.klaviyo\.com\/onsite)/i },
    { name: "Mailchimp", category: "marketing", pattern: /(?:chimpstatic\.com)/i },

    // 5. Infrastructure & Cloud
    { name: "Cloudflare", category: "infrastructure", pattern: /(?:cloudflare\.com\/beacon|cf-cache-status)/i },
    { name: "Vercel Analytics", category: "infrastructure", pattern: /(?:va\.vercel-scripts\.com|_vercel\/insights)/i },
  ];

  /**
   * Detects third-party APIs, SaaS tools, trackers, and payment gateways operating on the website.
   */
  public static detect($: CheerioAPI, html: string): DetectedIntegration[] {
    const detected: DetectedIntegration[] = [];
    const seenNames = new Set<string>();

    // Collect external script URLs, link tags, and inline scripts
    const scriptSrcs: string[] = [];
    $("script[src]").each((_, el) => {
      const src = $(el).attr("src");
      if (src) scriptSrcs.push(src);
    });

    const linkHrefs: string[] = [];
    $("link[href], a[href]").each((_, el) => {
      const href = $(el).attr("href");
      if (href) linkHrefs.push(href);
    });

    const combinedInspectString = `${scriptSrcs.join(" ")} ${linkHrefs.join(" ")} ${html.slice(0, 100000)}`;

    for (const rule of this.RULES) {
      if (seenNames.has(rule.name)) continue;

      if (rule.pattern.test(combinedInspectString)) {
        seenNames.add(rule.name);
        detected.push({
          name: rule.name,
          category: rule.category,
          detectedVia: `pattern: ${rule.pattern.source.slice(0, 40)}`,
          confidence: "high",
        });
      }
    }

    return detected;
  }
}

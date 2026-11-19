import type { CheerioAPI } from "cheerio";
import { ExtractedPricingPlan } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export class PricingExtractorService {
  /**
   * Extracts structured subscription tiers and pricing plans from DOM pricing cards & tables
   */
  public static extract($: CheerioAPI, currentUrl: string): ExtractedPricingPlan[] {
    const plans: ExtractedPricingPlan[] = [];
    const seenPlanNames = new Set<string>();

    // Common pricing card container selectors
    const pricingCardSelectors = [
      ".pricing-card",
      ".pricing-tier",
      ".pricing-table",
      "[class*='pricing-card']",
      "[class*='PricingCard']",
      "[class*='pricing_tier']",
      "[class*='plan-card']",
      "[data-plan]",
      ".tier-card",
    ];

    $(pricingCardSelectors.join(", ")).each((idx, el) => {
      if (plans.length >= 8) return false;

      const nameEl = $(el).find("h2, h3, h4, .plan-name, [class*='title'], [class*='plan-name']").first();
      const planName = nameEl.text().trim();
      if (!planName || planName.length > 40 || seenPlanNames.has(planName.toLowerCase())) return;

      // Detect Popular / Recommended Badge
      const isPopular =
        $(el).find(".badge, [class*='popular'], [class*='featured'], [class*='highlight']").length > 0 ||
        $(el).attr("class")?.toLowerCase().includes("popular") === true ||
        $(el).attr("class")?.toLowerCase().includes("featured") === true;

      // Extract price string and numeric value
      const priceEl = $(el).find(".price, [class*='price'], [class*='amount']").first();
      const rawPriceText = priceEl.text().replace(/\s+/g, " ").trim();
      const numMatch = rawPriceText.replace(/,/g, "").match(/[0-9]+(?:\.[0-9]{1,2})?/);
      const numericPrice = numMatch ? parseFloat(numMatch[0]) : undefined;

      let currency = "$";
      if (rawPriceText.includes("€")) currency = "€";
      else if (rawPriceText.includes("£")) currency = "£";
      else if (rawPriceText.includes("₹")) currency = "₹";

      // Detect Billing Cycle
      let billingCycle: ExtractedPricingPlan["billingCycle"] = "monthly";
      const cardText = $(el).text().toLowerCase();
      if (cardText.includes("/year") || cardText.includes("/yr") || cardText.includes("annually") || cardText.includes("billed yearly")) {
        billingCycle = "yearly";
      } else if (cardText.includes("one-time") || cardText.includes("lifetime")) {
        billingCycle = "one-time";
      } else if (cardText.includes("usage") || cardText.includes("per request") || cardText.includes("pay as you go")) {
        billingCycle = "usage";
      } else if (rawPriceText.toLowerCase().includes("custom") || rawPriceText.toLowerCase().includes("contact")) {
        billingCycle = "custom";
      }

      // Extract Features List (bullets)
      const features: string[] = [];
      const excludedFeatures: string[] = [];

      $(el).find("ul li, [class*='feature'] li, [class*='item']").each((_, li) => {
        const featText = $(li).text().replace(/\s+/g, " ").trim();
        if (featText.length > 2 && featText.length < 150) {
          const isCrossed = $(li).hasClass("disabled") || $(li).hasClass("crossed") || $(li).find(".cross, svg.lucide-x, [class*='close']").length > 0;
          if (isCrossed) {
            excludedFeatures.push(featText);
          } else {
            features.push(featText);
          }
        }
      });

      // Extract Call to Action button & link
      const ctaBtn = $(el).find("a.btn, a.button, button, a[href]").last();
      const ctaText = ctaBtn.text().replace(/\s+/g, " ").trim();
      const ctaHref = ctaBtn.attr("href");

      seenPlanNames.add(planName.toLowerCase());
      plans.push({
        id: `plan_${plans.length + 1}`,
        planName,
        price: rawPriceText || undefined,
        numericPrice,
        currency,
        billingCycle,
        features: features.slice(0, 15),
        excludedFeatures: excludedFeatures.length > 0 ? excludedFeatures.slice(0, 10) : undefined,
        isPopular,
        cta: ctaText ? { text: ctaText.slice(0, 30), href: ctaHref ? UrlNormalizerService.normalize(ctaHref, currentUrl) || ctaHref : undefined } : undefined,
        sourcePageUrl: currentUrl,
      });
    });

    return plans;
  }
}

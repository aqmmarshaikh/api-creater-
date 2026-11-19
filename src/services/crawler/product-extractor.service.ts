import type { CheerioAPI } from "cheerio";
import { ExtractedProduct, StructuredDataItem } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export class ProductExtractorService {
  private static readonly CURRENCY_SYMBOLS: Record<string, string> = {
    "$": "USD",
    "€": "EUR",
    "£": "GBP",
    "¥": "JPY",
    "₹": "INR",
    "c$": "CAD",
    "a$": "AUD",
    "chf": "CHF",
    "kr": "SEK",
    "zł": "PLN",
    "r$": "BRL",
  };

  /**
   * Extracts detailed product data from JSON-LD, microdata, OpenGraph, DOM cards, and intercepted JSON
   */
  public static extract(
    $: CheerioAPI,
    currentUrl: string,
    structuredData: StructuredDataItem[] = [],
    interceptedJson: Array<{ url: string; data: any }> = []
  ): ExtractedProduct[] {
    const products: ExtractedProduct[] = [];
    const seenNames = new Set<string>();

    // 1. JSON-LD Structured Data Extraction (Highest fidelity)
    for (const item of structuredData) {
      if (!item.parsed) continue;
      this.extractFromJsonLdEntity(item.parsed, currentUrl, products, seenNames);
    }

    // 2. OpenGraph Product Meta Tags
    const ogPrice = $("meta[property='product:price:amount'], meta[property='og:price:amount']").attr("content");
    const ogCurrency = $("meta[property='product:price:currency'], meta[property='og:price:currency']").attr("content");
    const ogTitle = $("meta[property='og:title']").attr("content");
    const ogDesc = $("meta[property='og:description']").attr("content");
    const ogImage = $("meta[property='og:image']").attr("content");
    const ogAvailability = $("meta[property='product:availability']").attr("content");

    if (ogPrice && ogTitle && !seenNames.has(ogTitle.toLowerCase().trim())) {
      const numPrice = parseFloat(ogPrice.replace(/[^0-9.]/g, ""));
      if (!isNaN(numPrice)) {
        seenNames.add(ogTitle.toLowerCase().trim());
        const curr = ogCurrency || "USD";
        products.push({
          id: `prod_og_${products.length + 1}`,
          name: ogTitle.trim(),
          description: ogDesc?.trim(),
          price: numPrice,
          currency: curr,
          currencySymbol: this.getCurrencySymbol(curr),
          availability: this.normalizeAvailability(ogAvailability),
          images: ogImage ? [UrlNormalizerService.normalize(ogImage, currentUrl) || ogImage] : [],
          sourcePageUrl: currentUrl,
        });
      }
    }

    // 3. Microdata Extraction ([itemtype*="Product"])
    $("[itemscope][itemtype*='Product' i]").each((idx, el) => {
      const name = $(el).find("[itemprop='name']").first().text().trim() || $(el).find("h1, h2, h3").first().text().trim();
      if (!name || seenNames.has(name.toLowerCase())) return;

      const desc = $(el).find("[itemprop='description']").first().text().trim();
      const rawPrice = $(el).find("[itemprop='price']").attr("content") || $(el).find("[itemprop='price']").text().trim();
      const rawCurrency = $(el).find("[itemprop='priceCurrency']").attr("content") || $(el).find("[itemprop='priceCurrency']").text().trim();
      const availability = $(el).find("[itemprop='availability']").attr("href") || $(el).find("[itemprop='availability']").attr("content");
      const sku = $(el).find("[itemprop='sku']").text().trim() || $(el).find("[itemprop='sku']").attr("content");
      const img = $(el).find("[itemprop='image']").attr("src") || $(el).find("[itemprop='image']").attr("content");

      const parsedPrice = this.parsePrice(rawPrice);
      seenNames.add(name.toLowerCase());

      products.push({
        id: `prod_micro_${products.length + 1}`,
        name,
        description: desc || undefined,
        price: parsedPrice.price,
        currency: rawCurrency || parsedPrice.currency,
        currencySymbol: parsedPrice.symbol,
        availability: this.normalizeAvailability(availability),
        sku: sku || undefined,
        images: img ? [UrlNormalizerService.normalize(img, currentUrl) || img] : [],
        sourcePageUrl: currentUrl,
      });
    });

    // 4. DOM Heuristic Extraction for Common E-commerce Patterns (WooCommerce, Shopify, Webflow)
    if (products.length < 15) {
      $(".product-item, .product-card, .type-product, [class*='product-card'], [class*='ProductCard'], .shop-item").each((idx, el) => {
        if (products.length >= 25) return false;

        const nameEl = $(el).find(".woocommerce-loop-product__title, .product-title, .title, h2, h3, a[class*='title']").first();
        const name = nameEl.text().trim();
        if (!name || name.length < 3 || seenNames.has(name.toLowerCase())) return;

        const saleEl = $(el).find(".sale-price, [class*='sale-price'], ins, .current-price, [class*='current-price']").first();
        const regEl = $(el).find(".regular-price, [class*='regular-price'], del, s, strike, .original-price").first();
        const priceEl = $(el).find(".price, .product-price, [class*='price'], .amount").first();

        const saleText = saleEl.text().trim();
        const regText = regEl.text().trim();
        const priceText = saleText || priceEl.text().trim();

        const parsedPrice = this.parsePrice(priceText);
        const parsedReg = regText ? this.parsePrice(regText) : undefined;
        const parsedSale = saleText ? this.parsePrice(saleText) : undefined;

        const stockEl = $(el).find("[class*='stock'], [class*='availability'], [class*='badge']").first();
        const stockText = stockEl.text().trim();
        const availability = this.normalizeAvailability(stockText);

        const imgEl = $(el).find("img").first();
        const imgSrc = imgEl.attr("data-src") || imgEl.attr("data-original") || imgEl.attr("src");
        const productHref = $(el).find("a[href]").first().attr("href");

        seenNames.add(name.toLowerCase());
        products.push({
          id: `prod_dom_${products.length + 1}`,
          name,
          price: parsedPrice.price,
          regularPrice: parsedReg?.price,
          salePrice: parsedSale?.price ?? (parsedReg && parsedPrice.price ? parsedPrice.price : undefined),
          currency: parsedPrice.currency,
          currencySymbol: parsedPrice.symbol,
          images: imgSrc ? [UrlNormalizerService.normalize(imgSrc, currentUrl) || imgSrc] : [],
          url: productHref ? UrlNormalizerService.normalize(productHref, currentUrl) || undefined : undefined,
          sourcePageUrl: currentUrl,
          availability,
        });
      });
    }

    // 5. Intercepted Network JSON Payloads
    for (const item of interceptedJson) {
      if (products.length >= 35) break;
      const data = item.data;
      if (!data) continue;

      const candidateArrays = Array.isArray(data)
        ? [data]
        : [data.products, data.items, data.catalog, data.data].filter(Array.isArray);

      for (const list of candidateArrays) {
        for (const raw of list) {
          if (products.length >= 35) break;
          if (raw && typeof raw === "object") {
            const name = String(raw.title || raw.name || raw.product_name || "").trim();
            if (name && !seenNames.has(name.toLowerCase())) {
              const rawPrice = raw.price || raw.current_price || raw.sale_price;
              const parsedPrice = this.parsePrice(String(rawPrice || ""));
              seenNames.add(name.toLowerCase());

              const images = Array.isArray(raw.images)
                ? raw.images.map((i: any) => typeof i === "string" ? i : i.src).filter(Boolean)
                : raw.image ? [String(raw.image)] : [];

              const brand = typeof raw.brand === "string" ? raw.brand : raw.vendor ? String(raw.vendor) : undefined;
              const rawAvail = raw.in_stock ?? raw.available ?? raw.availability;

              products.push({
                id: `prod_json_${products.length + 1}`,
                name,
                description: raw.description ? String(raw.description).replace(/<[^>]+>/g, " ").slice(0, 300).trim() : undefined,
                price: parsedPrice.price,
                currency: raw.currency || parsedPrice.currency,
                currencySymbol: parsedPrice.symbol,
                sku: raw.sku ? String(raw.sku) : undefined,
                brand,
                category: raw.category || raw.product_type ? String(raw.category || raw.product_type) : undefined,
                images: images.slice(0, 3).map((u: string) => UrlNormalizerService.normalize(u, currentUrl) || u),
                sourcePageUrl: currentUrl,
                availability: this.normalizeAvailability(rawAvail),
              });
            }
          }
        }
      }
    }

    return products;
  }

  private static extractFromJsonLdEntity(
    entity: any,
    currentUrl: string,
    products: ExtractedProduct[],
    seenNames: Set<string>
  ): void {
    if (!entity || typeof entity !== "object") return;

    const type = entity["@type"];
    const isProduct =
      type === "Product" ||
      type === "IndividualProduct" ||
      (Array.isArray(type) && type.includes("Product"));

    if (isProduct && entity.name) {
      const name = String(entity.name).trim();
      if (!seenNames.has(name.toLowerCase())) {
        seenNames.add(name.toLowerCase());
        const offers = entity.offers;
        let price: number | undefined;
        let currency = "USD";
        let availability: ExtractedProduct["availability"] = "Unknown";

        if (offers) {
          const offerObj = Array.isArray(offers) ? offers[0] : offers;
          if (offerObj) {
            price = parseFloat(String(offerObj.price).replace(/[^0-9.]/g, ""));
            if (isNaN(price)) price = undefined;
            currency = offerObj.priceCurrency || currency;
            availability = this.normalizeAvailability(offerObj.availability);
          }
        }

        const images = Array.isArray(entity.image)
          ? entity.image.map(String)
          : entity.image ? [String(entity.image)] : [];

        products.push({
          id: `prod_ld_${products.length + 1}`,
          name,
          description: entity.description ? String(entity.description).slice(0, 400).trim() : undefined,
          price,
          currency,
          currencySymbol: currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : currency,
          availability,
          sku: entity.sku ? String(entity.sku) : undefined,
          brand: typeof entity.brand === "string" ? entity.brand : entity.brand?.name ? String(entity.brand.name) : undefined,
          category: entity.category ? String(entity.category) : undefined,
          images: images.slice(0, 4).map((u: string) => UrlNormalizerService.normalize(u, currentUrl) || u),
          sourcePageUrl: currentUrl,
          rating: entity.aggregateRating
            ? {
                score: parseFloat(entity.aggregateRating.ratingValue) || 5,
                maxScore: parseFloat(entity.aggregateRating.bestRating) || 5,
                reviewCount: parseInt(entity.aggregateRating.reviewCount || entity.aggregateRating.ratingCount, 10) || undefined,
              }
            : undefined,
        });
      }
    }

    // Traverse @graph or nested items
    if (Array.isArray(entity["@graph"])) {
      for (const sub of entity["@graph"]) {
        this.extractFromJsonLdEntity(sub, currentUrl, products, seenNames);
      }
    }
  }

  private static parsePrice(raw?: string): { price?: number; currency: string; symbol: string } {
    if (!raw) return { currency: "USD", symbol: "$" };
    const clean = raw.trim();

    let symbol = "$";
    let currency = "USD";

    for (const [sym, code] of Object.entries(this.CURRENCY_SYMBOLS)) {
      if (clean.toLowerCase().includes(sym)) {
        symbol = sym.toUpperCase();
        currency = code;
        break;
      }
    }

    const numericMatch = clean.replace(/,/g, "").match(/[0-9]+(?:\.[0-9]{1,2})?/);
    const price = numericMatch ? parseFloat(numericMatch[0]) : undefined;

    return { price, currency, symbol };
  }

  public static getCurrencySymbol(currency: string): string {
    const upper = (currency || "").toUpperCase().trim();
    if (upper === "EUR") return "€";
    if (upper === "GBP") return "£";
    if (upper === "JPY" || upper === "CNY") return "¥";
    if (upper === "INR") return "₹";
    if (upper === "CAD") return "C$";
    if (upper === "AUD") return "A$";
    if (upper === "BRL") return "R$";
    return "$";
  }

  private static normalizeAvailability(raw?: any): ExtractedProduct["availability"] {
    if (raw === true) return "InStock";
    if (raw === false) return "OutOfStock";
    if (!raw) return "Unknown";
    const lower = String(raw).toLowerCase().trim();
    if (lower.includes("instock") || lower.includes("in_stock") || lower.includes("in stock") || lower === "true" || lower.includes("available")) return "InStock";
    if (lower.includes("outofstock") || lower.includes("out_of_stock") || lower.includes("sold out") || lower === "false") return "OutOfStock";
    if (lower.includes("preorder") || lower.includes("pre_order")) return "PreOrder";
    if (lower.includes("discontinued")) return "Discontinued";
    return "Unknown";
  }
}

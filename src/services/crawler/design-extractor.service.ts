import type { CheerioAPI } from "cheerio";

export interface ExtractedDesignData {
  colors: {
    primary?: string;
    secondary?: string;
    accent?: string;
    palette: string[];
  };
  typography: {
    primaryFont: string;
    headingFont?: string;
    fontSources: string[];
  };
  spacing: {
    containerWidth: string;
  };
  borders: {
    radius: string;
  };
  layoutMode: "flex" | "grid" | "mixed";
  detectedComponents: Array<{ name: string; type: string; confidence?: string }>;
}

export class DesignExtractorService {
  public static extract($: CheerioAPI): ExtractedDesignData {
    const discoveredColors = new Set<string>();
    const discoveredFonts = new Set<string>();
    const fontSources: string[] = [];

    // 1. Extract Google Fonts / External fonts from <link>
    $("link[rel*='stylesheet'], link[rel*='preload']").each((_, el) => {
      const href = $(el).attr("href") || "";
      if (href.includes("fonts.googleapis.com/css")) {
        fontSources.push("Google Fonts");
        const familyMatch = href.match(/family=([^&:]+)/);
        if (familyMatch) {
          const fontName = decodeURIComponent(familyMatch[1]).replace(/\+/g, " ");
          discoveredFonts.add(fontName);
        }
      } else if (href.includes("use.typekit.net")) {
        fontSources.push("Adobe Typekit");
      } else if (href.includes("fontawesome") || href.includes("font-awesome")) {
        fontSources.push("FontAwesome");
      }
    });

    // 2. Extract from <style> blocks and CSS variables
    $("style").each((_, el) => {
      const css = $(el).text();

      // Hex colors (#3b82f6, #fff, #1e293b)
      const hexMatches = css.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g);
      if (hexMatches) {
        hexMatches.forEach((c) => {
          const clean = c.toLowerCase();
          if (clean !== "#fff" && clean !== "#ffffff" && clean !== "#000" && clean !== "#000000") {
            discoveredColors.add(clean);
          }
        });
      }

      // CSS Custom Properties (--primary: #..., --background: #...)
      const varMatches = css.match(/--[a-zA-Z0-9_-]*(?:color|primary|bg|accent)[a-zA-Z0-9_-]*\s*:\s*([^;\}]+)/gi);
      if (varMatches) {
        varMatches.forEach((v) => {
          const val = v.split(":")[1]?.trim();
          if (val && val.startsWith("#")) {
            discoveredColors.add(val.toLowerCase());
          }
        });
      }

      // Font-family matches
      const fontMatches = css.match(/font-family\s*:\s*([^;\}]+)/gi);
      if (fontMatches) {
        fontMatches.forEach((f) => {
          const fontName = f.replace(/font-family\s*:\s*/i, "").split(",")[0].replace(/['"]/g, "").trim();
          if (fontName && fontName.length < 35 && !fontName.includes("var(") && !fontName.includes("inherit")) {
            discoveredFonts.add(fontName);
          }
        });
      }
    });

    // 3. Extract colors from Tailwind classnames or inline styles
    $("[class*='bg-['], [class*='text-[']").each((_, el) => {
      const cls = $(el).attr("class") || "";
      const matches = cls.match(/(?:bg|text)-\[(#[0-9a-fA-F]{3,8})\]/g);
      if (matches) {
        matches.forEach((m) => {
          const hex = m.match(/#[0-9a-fA-F]+/);
          if (hex) discoveredColors.add(hex[0].toLowerCase());
        });
      }
    });

    const palette = Array.from(discoveredColors).slice(0, 10);
    const fonts = Array.from(discoveredFonts);

    const primaryColor = palette[0] || "#0f172a";
    const secondaryColor = palette[1] || "#3b82f6";
    const accentColor = palette[2] || "#10b981";

    const primaryFont = fonts[0] || "Inter, -apple-system, sans-serif";
    const headingFont = fonts[1] || primaryFont;

    // 4. Observable UI Components Detection
    const detectedComponents: Array<{ name: string; type: string; confidence?: string }> = [];

    if ($("header, nav, .navbar, .header").length > 0) {
      detectedComponents.push({ name: "Navigation Bar", type: "Header", confidence: "high" });
    }
    if ($(".hero, [data-hero], section:first-of-type h1").length > 0) {
      detectedComponents.push({ name: "Hero Section", type: "Hero", confidence: "high" });
    }
    if ($(".card, [class*='card'], .pricing-card").length > 0) {
      detectedComponents.push({ name: "Content Cards", type: "Cards", confidence: "high" });
    }
    if ($("[class*='pricing'], #pricing").length > 0) {
      detectedComponents.push({ name: "Pricing Table", type: "Pricing", confidence: "medium" });
    }
    if ($("[class*='testimonial'], [data-testimonial]").length > 0) {
      detectedComponents.push({ name: "Testimonials Carousel/Grid", type: "Testimonials", confidence: "medium" });
    }
    if ($("details, .faq-item, [data-faq]").length > 0) {
      detectedComponents.push({ name: "FAQ Accordion", type: "FAQ", confidence: "high" });
    }
    if ($("footer, .footer").length > 0) {
      detectedComponents.push({ name: "Site Footer", type: "Footer", confidence: "high" });
    }

    // 5. Layout mode detection
    const htmlStr = $("body").html() || "";
    const hasFlex = htmlStr.includes("flex") || htmlStr.includes("display: flex");
    const hasGrid = htmlStr.includes("grid") || htmlStr.includes("display: grid");
    const layoutMode: "flex" | "grid" | "mixed" = hasFlex && hasGrid ? "mixed" : hasGrid ? "grid" : "flex";

    return {
      colors: {
        primary: primaryColor,
        secondary: secondaryColor,
        accent: accentColor,
        palette,
      },
      typography: {
        primaryFont,
        headingFont,
        fontSources: Array.from(new Set(fontSources)),
      },
      spacing: {
        containerWidth: "1280px",
      },
      borders: {
        radius: "8px",
      },
      layoutMode,
      detectedComponents,
    };
  }
}

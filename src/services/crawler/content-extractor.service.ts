import type { CheerioAPI } from "cheerio";
import { PublicFormSchema, PublicDocumentLink, PublicContactInfo } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export interface ExtractedPageContent {
  headings: Array<{ level: number; text: string; selector?: string; section?: string }>;
  paragraphs: string[];
  lists: Array<{ type: "ordered" | "unordered" | "definition"; items: string[] }>;
  keyValues: Array<{ key: string; value: string }>;
  sections: Array<{ title?: string; type?: string; text?: string; order: number }>;
  mainContentText: string;
  cleanedText: string;
  rawExtractedText: string;
  buttons: Array<{ text: string; href?: string; type?: string }>;
  links: Array<{ text: string; href: string; internal?: boolean; nofollow?: boolean; location?: string }>;
  faqs: Array<{ question: string; answer: string }>;
  forms: Array<PublicFormSchema>;
  tables: Array<{ headers: string[]; rowCount: number; sampleRows?: string[][] }>;
  ctas: Array<{ text: string; href?: string }>;
  visibleTextExcerpt: string;
  breadcrumbs: Array<{ label: string; url?: string }>;
  publicDocuments: Array<PublicDocumentLink>;
  contactInfo: PublicContactInfo;
}

export class ContentExtractorService {
  public static extract($: CheerioAPI, currentUrl: string, rootDomain: string): ExtractedPageContent {
    // 1. Headings hierarchy with section association
    const headings: ExtractedPageContent["headings"] = [];
    $("h1, h2, h3, h4, h5, h6").each((i, el) => {
      const tag = el.tagName.toLowerCase();
      const level = parseInt(tag.replace("h", ""), 10);
      const text = $(el).text().replace(/\s+/g, " ").trim();
      const id = $(el).attr("id");

      // Find closest enclosing semantic section
      const parentSection = $(el).closest("header, nav, main, section, article, footer, aside");
      let sectionName = "body";
      if (parentSection.length > 0) {
        sectionName = parentSection.attr("id") || parentSection.attr("class")?.split(" ")[0] || parentSection.prop("tagName")?.toLowerCase() || "section";
      }

      if (text.length > 1 && text.length < 300) {
        headings.push({
          level,
          text,
          selector: id ? `#${id}` : `${tag}:nth-of-type(${i + 1})`,
          section: sectionName,
        });
      }
    });

    // 2. Paragraphs & Visible text
    const paragraphs: string[] = [];
    const textBlocks: string[] = [];
    $("p, article p, section p, main p, div.prose p, [class*='text-'] p").each((_, el) => {
      const text = $(el).text().replace(/\s+/g, " ").trim();
      if (text.length >= 15 && text.length < 1500) {
        paragraphs.push(text);
        textBlocks.push(text);
      }
    });

    // 3. Lists extraction (unordered, ordered, definitions)
    const lists: ExtractedPageContent["lists"] = [];
    $("ul, ol").each((_, listEl) => {
      // Avoid tiny navigation lists
      if ($(listEl).closest("nav, header").length > 0 && $(listEl).find("li").length < 3) return;

      const isOrdered = listEl.tagName.toLowerCase() === "ol";
      const items: string[] = [];

      $(listEl).children("li").each((_, liEl) => {
        const itemText = $(liEl).text().replace(/\s+/g, " ").trim();
        if (itemText.length > 2 && itemText.length < 400) {
          items.push(itemText);
        }
      });

      if (items.length >= 2) {
        lists.push({
          type: isOrdered ? "ordered" : "unordered",
          items: items.slice(0, 20),
        });
      }
    });

    // Definition lists (<dl><dt><dd>)
    $("dl").each((_, dlEl) => {
      const items: string[] = [];
      $(dlEl).find("dt").each((_, dtEl) => {
        const term = $(dtEl).text().trim();
        const def = $(dtEl).next("dd").text().trim();
        if (term && def) {
          items.push(`${term}: ${def}`);
        }
      });
      if (items.length > 0) {
        lists.push({ type: "definition", items: items.slice(0, 15) });
      }
    });

    // 4. Key-Value pairs & Metrics (e.g. "Pricing: $29/mo", "Users: 10,000+")
    const keyValues: ExtractedPageContent["keyValues"] = [];
    $("[class*='stat'], [class*='metric'], [class*='spec'], [data-metric]").each((_, el) => {
      const key = $(el).find(".label, [class*='label'], [class*='title'], span:first-child").text().trim();
      const val = $(el).find(".value, [class*='value'], [class*='number'], strong, b, h2, h3").text().trim();
      if (key && val && key.length < 50 && val.length < 50 && key !== val) {
        keyValues.push({ key, value: val });
      }
    });

    // 5. Semantic Sections Breakdown
    const sections: ExtractedPageContent["sections"] = [];
    $("main > section, article > section, section[id], section[class*='section']").slice(0, 15).each((idx, sEl) => {
      const title = $(sEl).find("h1, h2, h3").first().text().trim() || undefined;
      const rawText = $(sEl).text().replace(/\s+/g, " ").trim();
      const sectionClass = $(sEl).attr("class") || "";
      const sectionId = $(sEl).attr("id") || "";

      let sType = "general";
      if (/hero/i.test(sectionClass + sectionId)) sType = "hero";
      else if (/feature/i.test(sectionClass + sectionId)) sType = "features";
      else if (/price|pricing/i.test(sectionClass + sectionId)) sType = "pricing";
      else if (/testimonial|review/i.test(sectionClass + sectionId)) sType = "testimonials";
      else if (/faq|accordion/i.test(sectionClass + sectionId)) sType = "faq";
      else if (/contact/i.test(sectionClass + sectionId)) sType = "contact";
      else if (/about|story/i.test(sectionClass + sectionId)) sType = "about";

      if (rawText.length > 30) {
        sections.push({
          title,
          type: sType,
          text: rawText.slice(0, 600),
          order: idx + 1,
        });
      }
    });

    // 6. Buttons & CTAs
    const buttons: ExtractedPageContent["buttons"] = [];
    const ctas: ExtractedPageContent["ctas"] = [];
    $("button, a.btn, a.button, a[role='button'], input[type='submit'], input[type='button'], .btn, .button").each((_, el) => {
      const text = $(el).text().replace(/\s+/g, " ").trim() || $(el).attr("value") || $(el).attr("aria-label") || "";
      const href = $(el).attr("href");
      if (text.length > 1 && text.length < 50) {
        let bType = "general";
        if (/sign up|get started|register|join/i.test(text)) bType = "primary-cta";
        else if (/learn more|read more|explore/i.test(text)) bType = "secondary";
        else if (/buy now|order|subscribe|checkout/i.test(text)) bType = "purchase";
        else if (/contact|demo|talk to sales/i.test(text)) bType = "contact";

        const item = { text, href, type: bType };
        buttons.push(item);

        if (bType === "primary-cta" || bType === "purchase" || bType === "contact") {
          ctas.push({ text, href });
        }
      }
    });

    // 7. Links with context & internal/external classification
    const links: ExtractedPageContent["links"] = [];
    const publicDocuments: Array<PublicDocumentLink> = [];

    $("a[href]").each((_, el) => {
      const rawHref = $(el).attr("href");
      const text = $(el).text().replace(/\s+/g, " ").trim();
      const rel = ($(el).attr("rel") || "").toLowerCase();
      const nofollow = rel.includes("nofollow");

      const normalizedHref = UrlNormalizerService.normalize(rawHref || "", currentUrl);
      if (!normalizedHref) return;

      const isInternal = UrlNormalizerService.isInternalDomain(normalizedHref, rootDomain);

      // Determine DOM location
      let location = "body";
      if ($(el).closest("header, nav, .navbar, .header").length > 0) {
        location = "navigation";
      } else if ($(el).closest("footer, .footer").length > 0) {
        location = "footer";
      } else if ($(el).closest("aside, .sidebar").length > 0) {
        location = "sidebar";
      }

      links.push({
        text: text.slice(0, 100) || normalizedHref,
        href: normalizedHref,
        internal: isInternal,
        nofollow,
        location,
      });

      // Detect public documents (PDF, DOC, XLS, ZIP)
      const docMatch = normalizedHref.match(/\.(pdf|docx?|xlsx?|pptx?|zip)(\?|$)/i);
      if (docMatch) {
        const ext = docMatch[1].toLowerCase() as any;
        publicDocuments.push({
          url: normalizedHref,
          type: ext.startsWith("doc") ? "docx" : ext.startsWith("xls") ? "xlsx" : ext === "pdf" ? "pdf" : "other",
          title: text || undefined,
          sourcePageUrl: currentUrl,
        });
      }
    });

    // 7b. Expand Link Discovery via <link rel="canonical|next|prev"> and data-href/data-url
    $("link[rel='canonical'], link[rel='next'], link[rel='prev']").each((_, el) => {
      const relHref = $(el).attr("href");
      if (!relHref) return;
      const normalizedHref = UrlNormalizerService.normalize(relHref, currentUrl);
      if (!normalizedHref) return;
      const isInternal = UrlNormalizerService.isInternalDomain(normalizedHref, rootDomain);
      if (isInternal && !links.some((l) => l.href === normalizedHref)) {
        links.push({
          text: $(el).attr("rel") || "rel-link",
          href: normalizedHref,
          internal: true,
          nofollow: false,
          location: "head",
        });
      }
    });

    $("[data-href], [data-url]").each((_, el) => {
      const rawHref = $(el).attr("data-href") || $(el).attr("data-url");
      if (!rawHref) return;
      const normalizedHref = UrlNormalizerService.normalize(rawHref, currentUrl);
      if (!normalizedHref) return;
      const isInternal = UrlNormalizerService.isInternalDomain(normalizedHref, rootDomain);
      if (!links.some((l) => l.href === normalizedHref)) {
        const text = $(el).text().replace(/\s+/g, " ").trim() || "data-link";
        links.push({
          text: text.slice(0, 100),
          href: normalizedHref,
          internal: isInternal,
          nofollow: false,
          location: "body",
        });
      }
    });

    // 8. FAQs from <details> or accordion components
    const faqs: ExtractedPageContent["faqs"] = [];
    $("details").each((_, el) => {
      const q = $(el).find("summary").text().trim();
      const a = $(el).clone().children("summary").remove().end().text().replace(/\s+/g, " ").trim();
      if (q && a) {
        faqs.push({ question: q, answer: a.slice(0, 600) });
      }
    });

    // Check custom FAQ selectors (.faq, [data-faq], .accordion)
    if (faqs.length === 0) {
      $(".faq-item, .accordion-item, [class*='faq'], [class*='accordion']").each((_, el) => {
        const q = $(el).find(".faq-question, .accordion-title, h3, h4, summary").first().text().trim();
        const a = $(el).find(".faq-answer, .accordion-content, p").first().text().replace(/\s+/g, " ").trim();
        if (q && a && q.length > 5 && a.length > 10 && q !== a) {
          faqs.push({ question: q, answer: a.slice(0, 600) });
        }
      });
    }

    // 9. Public Form Schemas (NO auto-submitting)
    const forms: Array<PublicFormSchema> = [];
    $("form").each((i, el) => {
      const formId = $(el).attr("id") || `form_${i + 1}`;
      const action = $(el).attr("action");
      const method = ($(el).attr("method") || "GET").toUpperCase();
      const fields: Array<{ name: string; type?: string; label?: string; placeholder?: string; required?: boolean }> = [];

      $(el).find("input, select, textarea").each((_, field) => {
        const type = $(field).attr("type") || field.tagName.toLowerCase();
        if (type === "hidden" || type === "submit") return;

        const name = $(field).attr("name") || $(field).attr("id") || `input_${fields.length + 1}`;
        const placeholder = $(field).attr("placeholder");
        const required = $(field).is("[required]");
        const label = $(field).attr("aria-label") || $(el).find(`label[for='${$(field).attr("id")}']`).text().trim() || undefined;

        fields.push({ name, type, label, placeholder, required });
      });

      const submitText = $(el).find("button[type='submit'], input[type='submit']").first().text().trim() ||
        $(el).find("button").last().text().trim() || "Submit";

      forms.push({
        formId,
        action: action ? UrlNormalizerService.normalize(action, currentUrl) || action : undefined,
        method,
        fields,
        submitButtonText: submitText.slice(0, 40),
      });
    });

    // 10. Structured Tables
    const tables: Array<{ headers: string[]; rowCount: number; sampleRows?: string[][] }> = [];
    $("table").each((_, tableEl) => {
      const headers: string[] = [];
      $(tableEl).find("thead th, tr:first-child th").each((_, th) => {
        headers.push($(th).text().trim());
      });

      const sampleRows: string[][] = [];
      $(tableEl).find("tbody tr, tr").slice(1, 5).each((_, tr) => {
        const rowCells: string[] = [];
        $(tr).find("td").each((_, td) => {
          rowCells.push($(td).text().trim().slice(0, 120));
        });
        if (rowCells.length > 0) sampleRows.push(rowCells);
      });

      const rowCount = $(tableEl).find("tr").length;
      if (headers.length > 0 || rowCount > 1) {
        tables.push({ headers, rowCount, sampleRows });
      }
    });

    // 11. Breadcrumbs
    const breadcrumbs: Array<{ label: string; url?: string }> = [];
    $("nav[aria-label*='breadcrumb' i], .breadcrumb, .breadcrumbs, [class*='breadcrumb']").find("li, a, span").each((_, el) => {
      const label = $(el).text().replace(/\s+/g, " ").trim();
      const href = $(el).attr("href");
      if (label && label.length > 1 && label.length < 50 && !label.includes(">") && !label.includes("/")) {
        breadcrumbs.push({
          label,
          url: href ? UrlNormalizerService.normalize(href, currentUrl) || undefined : undefined,
        });
      }
    });

    // 12. Contact info extraction (emails, phones, social)
    const bodyHtml = $("body").html() || "";
    const emailMatches = bodyHtml.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g) || [];
    const cleanEmails = Array.from(new Set(emailMatches))
      .filter((e) => !e.endsWith(".png") && !e.endsWith(".jpg") && !e.includes("example.com") && !e.includes("w3.org"))
      .slice(0, 8);

    const telLinks = $("a[href^='tel:']").map((_, el) => $(el).attr("href")?.replace("tel:", "").trim()).get();
    const cleanPhones = Array.from(new Set(telLinks)).slice(0, 8);

    const socialPlatforms = [
      { platform: "GitHub", regex: /github\.com\/([a-zA-Z0-9_-]+)/i },
      { platform: "Twitter / X", regex: /(?:twitter|x)\.com\/([a-zA-Z0-9_]+)/i },
      { platform: "LinkedIn", regex: /linkedin\.com\/(?:company|in)\/([a-zA-Z0-9_-]+)/i },
      { platform: "YouTube", regex: /youtube\.com\/(?:@|channel\/)([a-zA-Z0-9_-]+)/i },
      { platform: "Discord", regex: /discord\.(?:gg|com\/invite)\/([a-zA-Z0-9_-]+)/i },
      { platform: "Instagram", regex: /instagram\.com\/([a-zA-Z0-9_.-]+)/i },
      { platform: "Facebook", regex: /facebook\.com\/([a-zA-Z0-9_.-]+)/i },
    ];

    const socialLinks: Array<{ platform: string; url: string }> = [];
    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") || "";
      for (const sp of socialPlatforms) {
        if (sp.regex.test(href) && !socialLinks.some((s) => s.platform === sp.platform)) {
          socialLinks.push({ platform: sp.platform, url: href });
        }
      }
    });

    // 12b. Physical Address Extraction
    const extractedAddresses: string[] = [];
    $("address, [itemprop='address'], [class*='address'], [id*='address']").each((_, el) => {
      if ($(el).is("body, main, #__next, #root")) return;
      const addrText = $(el).text().replace(/\s+/g, " ").trim();
      if (addrText.length >= 10 && addrText.length <= 250 && /\d+/.test(addrText)) {
        if (!addrText.includes("function()") && !addrText.includes("{") && !extractedAddresses.includes(addrText)) {
          extractedAddresses.push(addrText);
        }
      }
    });
    const cleanAddresses = extractedAddresses.slice(0, 5);

    // 13. Clean text vs Main content text
    // Clone main content area without script/style/nav/footer for pure mainContentText
    const mainClone = $("main, article, #content, .content, #main, .main").first().clone();
    if (mainClone.length === 0) {
      // fallback to body clone
      const bodyClone = $("body").clone();
      bodyClone.find("script, style, noscript, nav, header, footer, svg, iframe").remove();
      mainClone.append(bodyClone);
    } else {
      mainClone.find("script, style, noscript, nav, footer, svg, iframe").remove();
    }
    const mainContentText = mainClone.text().replace(/\s+/g, " ").trim().slice(0, 4000);

    const rawExtractedText = textBlocks.join(" \n");
    const cleanedText = rawExtractedText.slice(0, 5000);

    return {
      headings: headings.slice(0, 50),
      paragraphs: paragraphs.slice(0, 60),
      lists: lists.slice(0, 20),
      keyValues: keyValues.slice(0, 20),
      sections: sections.slice(0, 15),
      mainContentText,
      cleanedText,
      rawExtractedText: rawExtractedText.slice(0, 6000),
      buttons: buttons.slice(0, 40),
      links: links.slice(0, 100),
      faqs: faqs.slice(0, 25),
      forms: forms.slice(0, 15),
      tables: tables.slice(0, 15),
      ctas: ctas.slice(0, 20),
      visibleTextExcerpt: (mainContentText || textBlocks.join(" ")).slice(0, 1500),
      breadcrumbs: breadcrumbs.slice(0, 10),
      publicDocuments: publicDocuments.slice(0, 25),
      contactInfo: {
        emails: cleanEmails,
        phones: cleanPhones,
        socialLinks,
        addresses: cleanAddresses,
      },
    };
  }
}

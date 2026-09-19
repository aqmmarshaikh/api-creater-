import type { CheerioAPI } from "cheerio";
import { PublicFormSchema, PublicDocumentLink, PublicContactInfo } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export interface ExtractedPageContent {
  headings: Array<{ level: number; text: string; selector?: string }>;
  paragraphs: string[];
  buttons: Array<{ text: string; href?: string }>;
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
    // 1. Headings hierarchy
    const headings: Array<{ level: number; text: string; selector?: string }> = [];
    $("h1, h2, h3, h4, h5, h6").each((i, el) => {
      const tag = el.tagName.toLowerCase();
      const level = parseInt(tag.replace("h", ""), 10);
      const text = $(el).text().replace(/\s+/g, " ").trim();
      const id = $(el).attr("id");
      if (text.length > 1 && text.length < 300) {
        headings.push({
          level,
          text,
          selector: id ? `#${id}` : `${tag}:nth-of-type(${i + 1})`,
        });
      }
    });

    // 2. Paragraphs & Visible text
    const paragraphs: string[] = [];
    const textBlocks: string[] = [];
    $("p, article p, section p").each((_, el) => {
      const text = $(el).text().replace(/\s+/g, " ").trim();
      if (text.length >= 20 && text.length < 800) {
        paragraphs.push(text);
        textBlocks.push(text);
      }
    });

    // 3. Buttons & CTAs
    const buttons: Array<{ text: string; href?: string }> = [];
    const ctas: Array<{ text: string; href?: string }> = [];
    $("button, a.btn, a.button, a[role='button'], input[type='submit'], input[type='button']").each((_, el) => {
      const text = $(el).text().replace(/\s+/g, " ").trim() || $(el).attr("value") || $(el).attr("aria-label") || "";
      const href = $(el).attr("href");
      if (text.length > 1 && text.length < 50) {
        const item = { text, href };
        buttons.push(item);
        if (/sign up|get started|buy now|try free|subscribe|join|demo|contact/i.test(text)) {
          ctas.push(item);
        }
      }
    });

    // 4. Links with context & internal/external classification
    const links: Array<{ text: string; href: string; internal?: boolean; nofollow?: boolean; location?: string }> = [];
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

    // 5. FAQs from <details> or accordion components
    const faqs: Array<{ question: string; answer: string }> = [];
    $("details").each((_, el) => {
      const q = $(el).find("summary").text().trim();
      const a = $(el).clone().children("summary").remove().end().text().replace(/\s+/g, " ").trim();
      if (q && a) {
        faqs.push({ question: q, answer: a.slice(0, 500) });
      }
    });

    // Check custom FAQ selectors (.faq, [data-faq], .accordion)
    if (faqs.length === 0) {
      $(".faq-item, .accordion-item").each((_, el) => {
        const q = $(el).find(".faq-question, .accordion-title, h3, h4").first().text().trim();
        const a = $(el).find(".faq-answer, .accordion-content, p").first().text().replace(/\s+/g, " ").trim();
        if (q && a && q.length > 5 && a.length > 10) {
          faqs.push({ question: q, answer: a.slice(0, 500) });
        }
      });
    }

    // 6. Public Form Schemas (NO auto-submitting)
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

    // 7. Structured Tables
    const tables: Array<{ headers: string[]; rowCount: number; sampleRows?: string[][] }> = [];
    $("table").each((_, tableEl) => {
      const headers: string[] = [];
      $(tableEl).find("thead th, tr:first-child th").each((_, th) => {
        headers.push($(th).text().trim());
      });

      const sampleRows: string[][] = [];
      $(tableEl).find("tbody tr, tr").slice(1, 4).each((_, tr) => {
        const rowCells: string[] = [];
        $(tr).find("td").each((_, td) => {
          rowCells.push($(td).text().trim().slice(0, 100));
        });
        if (rowCells.length > 0) sampleRows.push(rowCells);
      });

      const rowCount = $(tableEl).find("tr").length;
      if (headers.length > 0 || rowCount > 1) {
        tables.push({ headers, rowCount, sampleRows });
      }
    });

    // 8. Breadcrumbs
    const breadcrumbs: Array<{ label: string; url?: string }> = [];
    $("nav[aria-label*='breadcrumb' i], .breadcrumb, .breadcrumbs").find("li, a, span").each((_, el) => {
      const label = $(el).text().replace(/\s+/g, " ").trim();
      const href = $(el).attr("href");
      if (label && label.length > 1 && label.length < 50 && !label.includes(">") && !label.includes("/")) {
        breadcrumbs.push({
          label,
          url: href ? UrlNormalizerService.normalize(href, currentUrl) || undefined : undefined,
        });
      }
    });

    // 9. Contact info extraction (emails, phones, social)
    const bodyHtml = $("body").html() || "";
    const emailMatches = bodyHtml.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g) || [];
    const cleanEmails = Array.from(new Set(emailMatches))
      .filter((e) => !e.endsWith(".png") && !e.endsWith(".jpg") && !e.includes("example.com"))
      .slice(0, 5);

    const telLinks = $("a[href^='tel:']").map((_, el) => $(el).attr("href")?.replace("tel:", "").trim()).get();
    const cleanPhones = Array.from(new Set(telLinks)).slice(0, 5);

    const socialPlatforms = [
      { platform: "GitHub", regex: /github\.com\/([a-zA-Z0-9_-]+)/i },
      { platform: "Twitter / X", regex: /(?:twitter|x)\.com\/([a-zA-Z0-9_]+)/i },
      { platform: "LinkedIn", regex: /linkedin\.com\/(?:company|in)\/([a-zA-Z0-9_-]+)/i },
      { platform: "YouTube", regex: /youtube\.com\/(?:@|channel\/)([a-zA-Z0-9_-]+)/i },
      { platform: "Discord", regex: /discord\.(?:gg|com\/invite)\/([a-zA-Z0-9_-]+)/i },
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

    return {
      headings: headings.slice(0, 40),
      paragraphs: paragraphs.slice(0, 40),
      buttons: buttons.slice(0, 30),
      links: links.slice(0, 60),
      faqs: faqs.slice(0, 15),
      forms: forms.slice(0, 10),
      tables: tables.slice(0, 10),
      ctas: ctas.slice(0, 15),
      visibleTextExcerpt: textBlocks.join(" ").slice(0, 1200),
      breadcrumbs: breadcrumbs.slice(0, 10),
      publicDocuments: publicDocuments.slice(0, 20),
      contactInfo: {
        emails: cleanEmails,
        phones: cleanPhones,
        socialLinks,
      },
    };
  }
}

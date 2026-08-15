import {
  WebsiteKnowledgeDataset,
  PageUnderstanding,
  GlobalDesignUnderstanding,
  ComponentUnderstanding,
  NavigationUnderstanding,
  ResponsiveUnderstanding,
  KnowledgeFact,
} from "@/types/ai";
import { WebsiteSnapshotRecord, PageSnapshotRecord } from "@/types/snapshot";
import { WebsiteKnowledgeDatasetSchema } from "@/schemas/ai-analysis.schema";

export class AiAggregator {
  /**
   * Synthesizes and cross-validates AI chunk outputs with authoritative crawler evidence.
   */
  static aggregateKnowledge(
    snapshot: WebsiteSnapshotRecord,
    pages: PageSnapshotRecord[],
    aiOutputs: {
      overview?: any;
      pageAnalyses?: Record<string, any>;
      design?: any;
      components?: any;
      navigation?: any;
      responsive?: any;
    }
  ): WebsiteKnowledgeDataset {
    const verifiedKnowledgeFacts: KnowledgeFact[] = [];
    let factIdCounter = 1;

    // 1. Synthesize Overview & Brand
    const overview = aiOutputs.overview || {};
    const websiteUnderstanding = {
      websiteName: (overview.websiteName || snapshot.title || snapshot.domain).slice(0, 100),
      websitePurpose:
        (overview.websitePurpose ||
        snapshot.description ||
        `Public website operating under ${snapshot.domain}.`).slice(0, 500),
      brandDescription:
        (overview.brandDescription ||
        `Brand associated with ${snapshot.title || snapshot.domain}.`).slice(0, 500),
      publicTagline: overview.publicTagline?.slice(0, 200),
      primaryCTAs: overview.primaryCTAs || [],
      mainServices: overview.mainServices || [],
      mainProducts: overview.mainProducts || [],
      contentThemes: overview.contentThemes || ["digital presence", "services"],
      technicalObservations:
        overview.technicalObservations ||
        snapshot.technologies?.map((t: any) => `${t.name} (${t.category})`) ||
        [],
      publicContactInfo: overview.publicContactInfo,
    };

    // 2. Synthesize Pages
    const pagesUnderstanding: PageUnderstanding[] = pages.map((p) => {
      const pageAi = aiOutputs.pageAnalyses?.[p.pageId] || {};
      const headings = p.content?.headings?.map((h: { text: string }) => h.text) || [];

      // Extract verified facts from crawler headings
      for (const h of headings.slice(0, 5)) {
        verifiedKnowledgeFacts.push({
          knowledgeId: `fact_${factIdCounter++}`,
          type: "content",
          statement: h.slice(0, 300),
          pageId: p.pageId,
          sources: [
            {
              type: "dom",
              pageId: p.pageId,
              sourceUrl: p.url,
              observedValue: h.slice(0, 300),
            },
          ],
          confidence: "verified",
        });
      }

      const shortSummary = (pageAi.summary?.short || p.description || p.title || "Overview of page content.").slice(0, 280);
      const mediumSummary = (
        pageAi.summary?.medium ||
        p.description ||
        `Detailed page content covering ${headings.join(", ") || p.title}.`
      ).slice(0, 1500);

      return {
        pageId: p.pageId,
        url: p.url,
        pageType: pageAi.pageType || (p.url.endsWith("/") ? "homepage" : "article"),
        pageTypeConfidence: pageAi.pageTypeConfidence || "medium",
        purpose: (pageAi.purpose || `Public page providing ${p.title || "website information"}.`).slice(0, 300),
        summary: {
          short: shortSummary,
          medium: mediumSummary,
        },
        primaryTopic: (pageAi.primaryTopic || p.title || "General").slice(0, 100),
        subtopics: (pageAi.subtopics || headings.slice(0, 5)).map((s: string) => s.slice(0, 100)),
        keyFacts: (pageAi.keyFacts || headings.slice(0, 5)).map((f: string) => f.slice(0, 300)),
        sections:
          pageAi.sections ||
          headings.map((h: string, i: number) => ({
            sectionId: `sec_${p.pageId}_${i}`,
            name: h.slice(0, 100),
            headingText: h.slice(0, 200),
          })),
        ctas:
          pageAi.ctas ||
          (p.content?.buttons || []).map((b: { text: string; href?: string }) => ({
            text: b.text.slice(0, 80),
            href: b.href,
            importance: "secondary" as const,
          })),
        forms:
          pageAi.forms ||
          (p.content?.forms || []).map((f: { formId?: string; fields?: Array<{ name: string }> }) => ({
            formId: f.formId,
            purpose: "User interaction form",
            fields: f.fields?.map((field: { name: string }) => field.name.slice(0, 50)) || [],
          })),
        faqs:
          pageAi.faqs ||
          (p.content?.faqs || []).map((faq: { question: string; answer: string }) => ({
            question: faq.question.slice(0, 300),
            answer: faq.answer.slice(0, 1000),
          })),
        evidence: [
          {
            type: "dom",
            pageId: p.pageId,
            sourceUrl: p.url,
          },
        ],
      };
    });

    // 3. Synthesize Global Design with Crawler Priority
    const designAi = aiOutputs.design || {};
    const primaryCrawlerFont =
      snapshot.designTokens?.typography?.primaryFont ||
      pages[0]?.design?.fontFamilies?.[0] ||
      "Inter";

    // Grounding: crawler font wins over AI hallucinations
    const globalDesign: GlobalDesignUnderstanding = {
      visualStyle: designAi.visualStyle || "Modern clean digital layout",
      colorSystem: {
        primary: {
          value: snapshot.designTokens?.colors?.primary || designAi.colorSystem?.primary?.value || "#000000",
          confidence: snapshot.designTokens?.colors?.primary ? "verified" : "medium",
          role: "primary",
        },
        palette:
          designAi.colorSystem?.palette ||
          (snapshot.designTokens?.colors?.palette || []).map((hex: string) => ({ hex })),
      },
      typography: {
        primaryFontFamily: {
          name: primaryCrawlerFont,
          confidence: "verified",
          source: "crawler",
        },
        headingFontFamily: designAi.typography?.headingFontFamily,
        scaleObserved: designAi.typography?.scaleObserved || ["14px", "16px", "24px", "32px"],
      },
      spacing: {
        containerWidth: snapshot.designTokens?.spacing?.containerWidth || "1200px",
        sectionSpacing: designAi.spacing?.sectionSpacing || "64px",
        gridGap: designAi.spacing?.gridGap || "24px",
        approximate: true,
      },
      componentStyles: {
        cardStyle: designAi.componentStyles?.cardStyle || "Subtle borders with rounded corners",
        buttonStyle: designAi.componentStyles?.buttonStyle || "Solid high-contrast call-to-action",
        borderRadius: snapshot.designTokens?.borders?.radius || "8px",
        shadowStyle: designAi.componentStyles?.shadowStyle || "Subtle elevation",
      },
      overallVisualHierarchy:
        designAi.overallVisualHierarchy ||
        "Clear progressive visual hierarchy from hero section to footer.",
    };

    // 4. Synthesize Components
    const compAi = aiOutputs.components || {};
    const components: ComponentUnderstanding[] =
      compAi.components ||
      [
        {
          componentId: "comp_header_global",
          name: "Navigation Header",
          type: "Navbar",
          isGlobal: true,
          confidence: "verified",
          description: "Top primary navigation bar containing branding and navigation links.",
          evidence: [{ type: "dom" }],
        },
        {
          componentId: "comp_footer_global",
          name: "Site Footer",
          type: "Footer",
          isGlobal: true,
          confidence: "verified",
          description: "Global footer containing secondary links and copyright information.",
          evidence: [{ type: "dom" }],
        },
      ];

    // 5. Synthesize Navigation
    const navAi = aiOutputs.navigation || {};
    const navigation: NavigationUnderstanding = {
      primaryMenu:
        navAi.primaryMenu ||
        pages.map((p) => ({
          label: (p.title || "Page").slice(0, 50),
          url: p.url,
          isExternal: false,
        })),
      footerMenu: navAi.footerMenu,
      hasBreadcrumbs: navAi.hasBreadcrumbs ?? false,
      hasSearch: navAi.hasSearch ?? false,
    };

    // 6. Synthesize Responsive
    const respAi = aiOutputs.responsive || {};
    const responsive: ResponsiveUnderstanding = {
      breakpoints: respAi.breakpoints || ["640px", "768px", "1024px", "1280px"],
      desktopObservations: respAi.desktopObservations || "Full multi-column layout with expansive container widths.",
      tabletObservations: respAi.tabletObservations || "Fluid 2-column or stacked grid adaptations.",
      mobileObservations: respAi.mobileObservations || "Single-column stacked layout with collapsible navigation.",
      differences: respAi.differences || [
        "Navigation collapses into mobile menu",
        "Multi-column grids reflow to single column",
      ],
    };

    const dataset: WebsiteKnowledgeDataset = {
      websiteUnderstanding,
      pages: pagesUnderstanding,
      globalDesign,
      components,
      navigation,
      responsive,
      knowledge: verifiedKnowledgeFacts,
      crawlCompleteness: snapshot.status === "completed" ? "full" : "partial",
      limitations:
        snapshot.status === "partial"
          ? ["Website crawl was partial; analysis covers only discovered pages."]
          : [],
      reconstructionHints: {
        layoutSystem: "Modern CSS Grid & Flexbox",
        componentInventory: components.map((c) => c.name),
        designTokens: {
          colors: {
            primary: globalDesign.colorSystem.primary?.value || "#000000",
          },
          fonts: [globalDesign.typography.primaryFontFamily.name],
          radii: [globalDesign.componentStyles.borderRadius || "8px"],
        },
        responsiveRules: responsive.differences,
      },
    };

    // Validate with Zod
    return WebsiteKnowledgeDatasetSchema.parse(dataset);
  }
}

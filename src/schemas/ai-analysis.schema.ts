import { z } from "zod";

export const FactConfidenceSchema = z.enum(["verified", "high", "medium", "low"]);

export const FactSourceReferenceSchema = z.object({
  type: z.enum(["dom", "computed_style", "screenshot", "meta", "header", "sitemap"]),
  pageId: z.string().optional(),
  elementId: z.string().optional(),
  selector: z.string().optional(),
  sourceUrl: z.string().optional(),
  observedValue: z.string().optional(),
});

export const KnowledgeFactSchema = z.object({
  knowledgeId: z.string(),
  type: z.enum([
    "content",
    "design",
    "seo",
    "technical",
    "media",
    "navigation",
    "responsive",
    "page",
    "component",
  ]),
  statement: z.string().max(2000),
  pageId: z.string().optional(),
  sources: z.array(FactSourceReferenceSchema).default([]),
  confidence: FactConfidenceSchema.default("medium"),
  conflictingInference: z.string().optional(),
});

export const PageUnderstandingSchema = z.object({
  pageId: z.string(),
  url: z.string().url(),
  pageType: z.string().default("other"),
  pageTypeConfidence: FactConfidenceSchema.default("medium"),
  purpose: z.string().max(1000),
  summary: z.object({
    short: z.string().max(300),
    medium: z.string().max(1000),
  }),
  primaryTopic: z.string().max(200),
  subtopics: z.array(z.string().max(200)).default([]),
  keyFacts: z.array(z.string().max(500)).default([]),
  sections: z
    .array(
      z.object({
        sectionId: z.string(),
        name: z.string(),
        headingText: z.string().optional(),
        purpose: z.string().optional(),
        componentType: z.string().optional(),
      })
    )
    .default([]),
  ctas: z
    .array(
      z.object({
        text: z.string(),
        href: z.string().optional(),
        importance: z.enum(["primary", "secondary", "tertiary"]).default("secondary"),
        destinationType: z.string().optional(),
      })
    )
    .default([]),
  forms: z
    .array(
      z.object({
        formId: z.string().optional(),
        purpose: z.string().optional(),
        fields: z.array(z.string()),
      })
    )
    .default([]),
  faqs: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string(),
      })
    )
    .default([]),
  designCharacteristics: z
    .object({
      layoutType: z.string().optional(),
      visualHierarchy: z.string().optional(),
    })
    .optional(),
  responsiveBehavior: z
    .object({
      mobileChanges: z.string().optional(),
    })
    .optional(),
  evidence: z.array(FactSourceReferenceSchema).default([]),
});

export const GlobalDesignUnderstandingSchema = z.object({
  visualStyle: z.string().max(500),
  colorSystem: z.object({
    primary: z
      .object({
        value: z.string(),
        confidence: FactConfidenceSchema,
        role: z.string().optional(),
      })
      .optional(),
    secondary: z
      .object({
        value: z.string(),
        confidence: FactConfidenceSchema,
        role: z.string().optional(),
      })
      .optional(),
    accent: z
      .object({
        value: z.string(),
        confidence: FactConfidenceSchema,
        role: z.string().optional(),
      })
      .optional(),
    background: z
      .object({
        value: z.string(),
        confidence: FactConfidenceSchema,
        role: z.string().optional(),
      })
      .optional(),
    textPrimary: z
      .object({
        value: z.string(),
        confidence: FactConfidenceSchema,
        role: z.string().optional(),
      })
      .optional(),
    palette: z
      .array(
        z.object({
          hex: z.string(),
          role: z.string().optional(),
          frequency: z.number().optional(),
        })
      )
      .default([]),
  }),
  typography: z.object({
    primaryFontFamily: z.object({
      name: z.string(),
      confidence: FactConfidenceSchema,
      source: z.enum(["crawler", "ai_inferred"]),
    }),
    headingFontFamily: z
      .object({
        name: z.string(),
        confidence: FactConfidenceSchema,
      })
      .optional(),
    codeFontFamily: z
      .object({
        name: z.string(),
      })
      .optional(),
    scaleObserved: z.array(z.string()).optional(),
  }),
  spacing: z.object({
    containerWidth: z.string().optional(),
    sectionSpacing: z.string().optional(),
    gridGap: z.string().optional(),
    approximate: z.boolean().default(true),
  }),
  componentStyles: z.object({
    cardStyle: z.string().optional(),
    buttonStyle: z.string().optional(),
    borderRadius: z.string().optional(),
    shadowStyle: z.string().optional(),
  }),
  overallVisualHierarchy: z.string().max(1000),
});

export const ComponentUnderstandingSchema = z.object({
  componentId: z.string(),
  name: z.string(),
  type: z.string(),
  pageId: z.string().optional(),
  isGlobal: z.boolean().default(false),
  confidence: FactConfidenceSchema.default("medium"),
  description: z.string().max(500),
  relationships: z
    .object({
      parent: z.string().optional(),
      children: z.array(z.string()).optional(),
    })
    .optional(),
  evidence: z.array(FactSourceReferenceSchema).default([]),
});

export const NavigationUnderstandingSchema = z.object({
  primaryMenu: z
    .array(
      z.object({
        label: z.string(),
        url: z.string(),
        isExternal: z.boolean().default(false),
        children: z.array(z.object({ label: z.string(), url: z.string() })).optional(),
      })
    )
    .default([]),
  footerMenu: z
    .array(
      z.object({
        label: z.string(),
        url: z.string(),
      })
    )
    .optional(),
  hasBreadcrumbs: z.boolean().default(false),
  hasSearch: z.boolean().default(false),
});

export const ResponsiveUnderstandingSchema = z.object({
  breakpoints: z.array(z.string()).default([]),
  desktopObservations: z.string().max(1000).default(""),
  tabletObservations: z.string().max(1000).default(""),
  mobileObservations: z.string().max(1000).default(""),
  differences: z.array(z.string().max(500)).default([]),
});

export const ReconstructionHintsSchema = z.object({
  layoutSystem: z.string().default("Flexbox & CSS Grid"),
  componentInventory: z.array(z.string()).default([]),
  designTokens: z.object({
    colors: z.record(z.string()).default({}),
    fonts: z.array(z.string()).default([]),
    radii: z.array(z.string()).default([]),
  }),
  responsiveRules: z.array(z.string()).default([]),
});

export const WebsiteKnowledgeDatasetSchema = z.object({
  websiteUnderstanding: z.object({
    websiteName: z.string(),
    websitePurpose: z.string().max(2000),
    brandDescription: z.string().max(2000),
    publicTagline: z.string().optional(),
    primaryCTAs: z.array(z.string()).default([]),
    mainServices: z.array(z.string()).default([]),
    mainProducts: z.array(z.string()).default([]),
    contentThemes: z.array(z.string()).default([]),
    technicalObservations: z.array(z.string()).default([]),
    publicContactInfo: z
      .object({
        email: z.string().optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        socialLinks: z
          .array(
            z.object({
              platform: z.string(),
              url: z.string().url(),
            })
          )
          .optional(),
      })
      .optional(),
  }),
  pages: z.array(PageUnderstandingSchema).default([]),
  globalDesign: GlobalDesignUnderstandingSchema,
  components: z.array(ComponentUnderstandingSchema).default([]),
  navigation: NavigationUnderstandingSchema,
  responsive: ResponsiveUnderstandingSchema,
  knowledge: z.array(KnowledgeFactSchema).default([]),
  crawlCompleteness: z.enum(["full", "partial"]).default("full"),
  limitations: z.array(z.string()).default([]),
  reconstructionHints: ReconstructionHintsSchema,
});

export const AskQuestionInputSchema = z.object({
  question: z
    .string()
    .min(3, "Question must be at least 3 characters")
    .max(500, "Question cannot exceed 500 characters")
    .trim(),
});

/**
 * Centralized Typed Permission Registry
 */
export const API_PERMISSIONS = {
  // Generic Platform Permissions
  GENERIC_READ: "generic.read",
  
  // Website Module Permissions
  WEBSITE_READ: "website.read",
  PAGES_READ: "pages.read",
  CONTENT_READ: "content.read",
  DESIGN_READ: "design.read",
  SEO_READ: "seo.read",
  MEDIA_READ: "media.read",
  TECHNOLOGY_READ: "technology.read",
  NAVIGATION_READ: "navigation.read",
  RESPONSIVE_READ: "responsive.read",
  COMPONENTS_READ: "components.read",
  KNOWLEDGE_READ: "knowledge.read",
  QNA_USE: "qna.use",
  WEBSITE_AI_ASK: "website.ai.ask",
  
  // Legacy aliases for backward compatibility
  WEBSITE_CONTENT: "content.read",
  WEBSITE_STRUCTURE: "components.read",
  WEBSITE_ASSETS: "media.read",
  
  // AI Module Permissions
  AI_GENERATE: "ai.generate",
  AI_PROVIDER_CALL: "ai.provider.call",
} as const;

export type ApiPermission = (typeof API_PERMISSIONS)[keyof typeof API_PERMISSIONS];

export interface PermissionGroup {
  id: string;
  name: string;
  description: string;
  permissions: {
    id: ApiPermission;
    label: string;
    description: string;
    implemented: boolean;
  }[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: "generic",
    name: "General & Platform",
    description: "Basic read and verification capabilities",
    permissions: [
      {
        id: API_PERMISSIONS.GENERIC_READ,
        label: "Generic Read",
        description: "Access basic platform status and test verification endpoints.",
        implemented: true,
      },
    ],
  },
  {
    id: "website_data",
    name: "Website Snapshot Data",
    description: "Structured public snapshot datasets extracted from crawled websites",
    permissions: [
      {
        id: API_PERMISSIONS.WEBSITE_READ,
        label: "Website Overview",
        description: "Read general website snapshot metadata and page index.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.PAGES_READ,
        label: "Pages & Hierarchy",
        description: "Read crawled pages, sections, and individual page details.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.CONTENT_READ,
        label: "Content & Copy",
        description: "Read semantic headings, paragraphs, lists, forms, and FAQs.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.DESIGN_READ,
        label: "Design Tokens & Styles",
        description: "Read colors, typography, spacing, shadows, and layout rules.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.SEO_READ,
        label: "SEO & Social Metadata",
        description: "Read title tags, meta descriptions, OpenGraph, and Schema.org.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.MEDIA_READ,
        label: "Media & Assets",
        description: "Read image, SVG, video, and font asset references.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.TECHNOLOGY_READ,
        label: "Technology Stack",
        description: "Read detected frameworks, CDNs, libraries, and analytics.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.NAVIGATION_READ,
        label: "Navigation & Menus",
        description: "Read menu trees, header links, and footer navigation.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.RESPONSIVE_READ,
        label: "Responsive Breakpoints",
        description: "Read mobile, tablet, and desktop layout adaptations.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.COMPONENTS_READ,
        label: "Component Inventory",
        description: "Read classified UI components (hero, cards, buttons, etc.).",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.KNOWLEDGE_READ,
        label: "Knowledge & Facts",
        description: "Read verified structured facts and traceability evidence.",
        implemented: true,
      },
    ],
  },
  {
    id: "ai_qna",
    name: "AI & Natural Language Gateway",
    description: "Gemini-powered question answering & AI proxy capabilities",
    permissions: [
      {
        id: API_PERMISSIONS.QNA_USE,
        label: "Website Q&A",
        description: "Ask natural language questions answered strictly from website snapshot knowledge.",
        implemented: true,
      },
      {
        id: API_PERMISSIONS.AI_PROVIDER_CALL,
        label: "Gemini AI Gateway",
        description: "Proxy requests to Google Gemini 1.5 Pro/Flash and record telemetry stats.",
        implemented: true,
      },
    ],
  },
];

export const DEFAULT_TEMPORARY_API_PERMISSIONS: ApiPermission[] = [
  API_PERMISSIONS.WEBSITE_READ,
  API_PERMISSIONS.PAGES_READ,
  API_PERMISSIONS.CONTENT_READ,
  API_PERMISSIONS.DESIGN_READ,
  API_PERMISSIONS.SEO_READ,
  API_PERMISSIONS.MEDIA_READ,
  API_PERMISSIONS.TECHNOLOGY_READ,
  API_PERMISSIONS.NAVIGATION_READ,
  API_PERMISSIONS.RESPONSIVE_READ,
  API_PERMISSIONS.COMPONENTS_READ,
  API_PERMISSIONS.KNOWLEDGE_READ,
];

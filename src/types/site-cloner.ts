export interface ExtractedSectionItem {
  title?: string;
  description?: string;
  iconName?: string;
  price?: string;
  badge?: string;
  href?: string;
}

export interface ExtractedButton {
  label: string;
  href?: string;
  variant?: "primary" | "secondary" | "outline";
}

export interface ExtractedSection {
  id: string;
  type: "navbar" | "hero" | "features" | "stats" | "pricing" | "testimonials" | "faq" | "cta" | "footer" | "content";
  heading?: string;
  subheading?: string;
  paragraphs: string[];
  buttons: ExtractedButton[];
  images: Array<{ src: string; alt: string }>;
  svgIcons: Array<{ name: string; markup: string }>;
  items: ExtractedSectionItem[];
  rawClasses: string[];
}

export interface SinglePageDesignTokens {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  fontUrl?: string;
  borderRadius: string;
  palette: string[];
}

export interface SinglePageBlueprint {
  url: string;
  domain: string;
  title: string;
  description: string;
  designTokens: SinglePageDesignTokens;
  sections: ExtractedSection[];
  extractedSvgs: Array<{ name: string; markup: string }>;
  extractedImages: Array<{ url: string; alt: string }>;
  extractedVideos?: Array<{ src: string; poster?: string; type?: string }>;
  discoveredEndpoints: Array<{ path: string; method: string; purpose?: string }>;
  techStackDetected: string[];
  rawHtml?: string;
  bodyHtml?: string;
  htmlAttrs?: Record<string, string>;
  bodyAttrs?: Record<string, string>;
  headLinks?: string[];
  customStyles?: string[];
  headerHtml?: string;
  mainHtml?: string;
  footerHtml?: string;
  clientScripts?: string[];
  inlineScripts?: string[];
  headScripts?: string[];
  bodyScripts?: string[];
  inlineHeadScripts?: string[];
  inlineBodyScripts?: string[];
  isCanvasEngine?: boolean;
}

export interface GeneratedProjectFile {
  path: string;
  content: string;
  language: "typescript" | "javascript" | "json" | "css" | "markdown" | "html";
}

export interface GeneratedCodebase {
  id: string;
  url: string;
  domain: string;
  createdAt: string;
  targetFramework: "nextjs";
  files: Record<string, string>; // relative path -> content
  previewHtml: string;
  stats: {
    sectionsCount: number;
    componentsCount: number;
    svgsCount: number;
    tokensCount: number;
    totalFiles: number;
    aiEnriched?: boolean;
    aiModel?: string;
  };
  blueprint: SinglePageBlueprint;
}

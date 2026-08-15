export type AIProviderType = "gemini" | "openai" | "anthropic";

export type AIAnalysisStatus =
  | "queued"
  | "preparing"
  | "analyzing"
  | "validating"
  | "finalizing"
  | "completed"
  | "partial"
  | "failed"
  | "cancelled";

export type AIAnalysisStage =
  | "preparing_data"
  | "analyzing_structure"
  | "understanding_content"
  | "understanding_design"
  | "understanding_pages"
  | "analyzing_components"
  | "building_knowledge"
  | "validating_results"
  | "finalizing"
  | "completed"
  | "failed";

export type FactConfidence = "verified" | "high" | "medium" | "low";

export type FactCategory =
  | "content"
  | "design"
  | "seo"
  | "technical"
  | "media"
  | "navigation"
  | "responsive"
  | "page"
  | "component";

export interface AIModelConfig {
  provider: AIProviderType;
  model: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  retryPolicy?: {
    maxRetries: number;
    initialBackoffMs: number;
    maxBackoffMs: number;
  };
}

export interface FactSourceReference {
  type: "dom" | "computed_style" | "screenshot" | "meta" | "header" | "sitemap";
  pageId?: string;
  elementId?: string;
  selector?: string;
  sourceUrl?: string;
  observedValue?: string;
}

export interface KnowledgeFact {
  knowledgeId: string;
  type: FactCategory;
  statement: string;
  pageId?: string;
  sources: FactSourceReference[];
  confidence: FactConfidence;
  conflictingInference?: string;
}

export interface PageUnderstanding {
  pageId: string;
  url: string;
  pageType: string;
  pageTypeConfidence: FactConfidence;
  purpose: string;
  summary: {
    short: string;
    medium: string;
  };
  primaryTopic: string;
  subtopics: string[];
  keyFacts: string[];
  sections: Array<{
    sectionId: string;
    name: string;
    headingText?: string;
    purpose?: string;
    componentType?: string;
  }>;
  ctas: Array<{
    text: string;
    href?: string;
    importance: "primary" | "secondary" | "tertiary";
    destinationType?: string;
  }>;
  forms: Array<{
    formId?: string;
    purpose?: string;
    fields: string[];
  }>;
  faqs: Array<{
    question: string;
    answer: string;
  }>;
  designCharacteristics?: {
    layoutType?: string;
    visualHierarchy?: string;
  };
  responsiveBehavior?: {
    mobileChanges?: string;
  };
  evidence: FactSourceReference[];
}

export interface GlobalDesignUnderstanding {
  visualStyle: string;
  colorSystem: {
    primary?: { value: string; confidence: FactConfidence; role?: string };
    secondary?: { value: string; confidence: FactConfidence; role?: string };
    accent?: { value: string; confidence: FactConfidence; role?: string };
    background?: { value: string; confidence: FactConfidence; role?: string };
    textPrimary?: { value: string; confidence: FactConfidence; role?: string };
    palette: Array<{ hex: string; role?: string; frequency?: number }>;
  };
  typography: {
    primaryFontFamily: { name: string; confidence: FactConfidence; source: "crawler" | "ai_inferred" };
    headingFontFamily?: { name: string; confidence: FactConfidence };
    codeFontFamily?: { name: string };
    scaleObserved?: string[];
  };
  spacing: {
    containerWidth?: string;
    sectionSpacing?: string;
    gridGap?: string;
    approximate: boolean;
  };
  componentStyles: {
    cardStyle?: string;
    buttonStyle?: string;
    borderRadius?: string;
    shadowStyle?: string;
  };
  overallVisualHierarchy: string;
}

export interface ComponentUnderstanding {
  componentId: string;
  name: string;
  type: string;
  pageId?: string;
  isGlobal: boolean;
  confidence: FactConfidence;
  description: string;
  relationships?: {
    parent?: string;
    children?: string[];
  };
  evidence: FactSourceReference[];
}

export interface NavigationUnderstanding {
  primaryMenu: Array<{
    label: string;
    url: string;
    isExternal: boolean;
    children?: Array<{ label: string; url: string }>;
  }>;
  footerMenu?: Array<{
    label: string;
    url: string;
  }>;
  hasBreadcrumbs: boolean;
  hasSearch: boolean;
}

export interface ResponsiveUnderstanding {
  breakpoints: string[];
  desktopObservations: string;
  tabletObservations: string;
  mobileObservations: string;
  differences: string[];
}

export interface ReconstructionHints {
  layoutSystem: string;
  componentInventory: string[];
  designTokens: {
    colors: Record<string, string>;
    fonts: string[];
    radii: string[];
  };
  responsiveRules: string[];
}

export interface WebsiteKnowledgeDataset {
  websiteUnderstanding: {
    websiteName: string;
    websitePurpose: string;
    brandDescription: string;
    publicTagline?: string;
    primaryCTAs: string[];
    mainServices: string[];
    mainProducts: string[];
    contentThemes: string[];
    technicalObservations: string[];
    publicContactInfo?: {
      email?: string;
      phone?: string;
      address?: string;
      socialLinks?: Array<{ platform: string; url: string }>;
    };
  };
  pages: PageUnderstanding[];
  globalDesign: GlobalDesignUnderstanding;
  components: ComponentUnderstanding[];
  navigation: NavigationUnderstanding;
  responsive: ResponsiveUnderstanding;
  knowledge: KnowledgeFact[];
  crawlCompleteness: "full" | "partial";
  limitations: string[];
  reconstructionHints: ReconstructionHints;
}

export interface AiAnalysisJob {
  jobId: string;
  userId: string;
  websiteId: string;
  snapshotId: string;
  provider: AIProviderType;
  model: string;
  status: AIAnalysisStatus;
  stage: AIAnalysisStage;
  progress: number; // 0 to 100
  promptVersion: string;
  schemaVersion: string;
  analysisVersion: string;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  inputTokenEstimate?: number;
  outputTokenEstimate?: number;
  retryCount: number;
  errorCode?: string;
  errorMessage?: string;
  successfulChunks?: string[];
  failedChunks?: string[];
  limitations?: string[];
}

export interface AiChunk {
  chunkId: string;
  snapshotId: string;
  pageId?: string;
  type: "website_overview" | "page_content" | "page_design" | "components" | "navigation" | "responsive";
  sequence: number;
  inputHash: string;
  data: any;
}

export interface AiAnalysisArtifact {
  analysisId: string;
  snapshotId: string;
  websiteId: string;
  userId: string;
  provider: AIProviderType;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  analysisVersion: string;
  status: AIAnalysisStatus;
  createdAt: number;
  completedAt: number;
  tokenUsage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  results: WebsiteKnowledgeDataset;
}

export interface AskQuestionRequest {
  question: string;
  maxAnswerTokens?: number;
}

export interface AskQuestionResponse {
  answer: string;
  sources: Array<{
    pageId?: string;
    sectionId?: string;
    knowledgeId?: string;
    statement?: string;
  }>;
  confidence: FactConfidence;
  disclaimer?: string;
}

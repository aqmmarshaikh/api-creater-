/**
 * Type definitions for TechyBoy AI Crawl Data Explanation Layer
 * Uses OpenAI-compatible Chat Completions API (model: free/gpt-6-luna)
 */

export interface CrawlDataForExplanation {
  domain: string;
  url?: string;
  title?: string;
  description?: string;
  seo?: {
    score?: number | null;
    missingTitle?: boolean;
    missingDescription?: boolean;
    missingH1?: boolean;
    multipleH1s?: boolean;
    missingCanonical?: boolean;
    missingAltCount?: number;
    totalImagesCount?: number;
    hasOpenGraph?: boolean;
    hasTwitterCard?: boolean;
    hasSchemaOrg?: boolean;
  };
  headings?: {
    total: number;
    h1Count: number;
    h2Count: number;
    h3Count: number;
    sampleHeadings?: string[];
  };
  images?: {
    total: number;
    missingAlt: number;
  };
  links?: {
    total: number;
    internal: number;
    external: number;
  };
  metadata?: {
    metaDescription?: string | null;
    canonicalUrl?: string | null;
    ogTitle?: string | null;
    twitterCard?: string | null;
  };
  technologies?: string[];
  discoveredPages?: Array<{ title?: string; url?: string; pageType?: string }>;
  contentExcerpts?: string[];
  contactInfo?: {
    emails?: string[];
    phones?: string[];
    socialLinks?: Array<{ platform: string; url: string }>;
  };
  qualityReport?: {
    seoHealthScorePct?: number;
    pagesSuccessful?: number;
    pagesFailed?: number;
    structuredDataCount?: number;
    averagePageLatencyMs?: number;
    warnings?: string[];
  };
}

export interface AiKeyIssue {
  category: string;
  issue: string;
  evidence: string;
  priority: "high" | "medium" | "low";
  recommendation: string;
}

export interface AiCrawlExplanationResult {
  summary: string;
  about: string;
  coreOfferings: string[];
  targetAudience?: string;
  structureHighlights: string[];
  technicalProfile?: string;
  keyTakeaways: string[];
  model: string;
  latencyMs: number;
  tokensUsed?: {
    prompt: number;
    completion: number;
    total: number;
  };
  rawText?: string;
  // Optional legacy fields for backward compatibility
  keyIssues?: AiKeyIssue[];
  positiveFindings?: string[];
  nextSteps?: string[];
}

export interface AiExplanationError {
  stage: string;
  statusCode: number;
  type: string;
  message: string;
  action: string;
  rawResponse?: any;
}

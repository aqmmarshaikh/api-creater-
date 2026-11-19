export type SnapshotStatus =
  | "queued"
  | "crawling"
  | "processing"
  | "analyzing"
  | "completed"
  | "ready"
  | "partial"
  | "failed"
  | "expired";

export type PageCrawlState =
  | "SUCCESS"
  | "HTTP_404"
  | "HTTP_403"
  | "HTTP_429"
  | "HTTP_5XX"
  | "TIMEOUT"
  | "DNS_ERROR"
  | "ROBOTS_BLOCKED"
  | "ACCESS_RESTRICTED"
  | "CHALLENGE_BLOCKED"
  | "REDIRECT_LOOP"
  | "CONTENT_TOO_LARGE"
  | "FAILED"
  | "SKIPPED_DUPLICATE";

export interface TechnologyEvidence {
  name: string;
  category: string;
  confidence?: string; // "high" | "medium" | "low"
  evidence?: string;   // e.g. "header: x-powered-by", "script: /_next/static", "meta: generator"
  version?: string;
}

export interface CrawlQualityReport {
  pagesDiscovered: number;
  pagesAttempted: number;
  pagesSuccessful: number;
  pagesFailed: number;
  duplicatesSkipped: number;
  extractionSuccessRatePct: number;
  seoHealthScorePct: number;
  structuredDataCount: number;
  averagePageLatencyMs: number;
  totalAssetsExtracted: number;
  crawlDurationMs: number;
  warnings: string[];
}

export interface LinkGraphNode {
  id: string; // URL
  label: string; // Title or pathname
  inDegree: number;
  outDegree: number;
}

export interface LinkGraphEdge {
  source: string;
  target: string;
  anchorText?: string;
  rel?: string;
}

export interface LinkGraphData {
  nodes: LinkGraphNode[];
  edges: LinkGraphEdge[];
}

export interface StructuredDataItem {
  type: string; // e.g. "Organization", "WebSite", "Product", "FAQPage"
  rawJson?: string;
  parsed?: Record<string, any>;
  source: "json-ld" | "microdata";
}

export interface SeoAuditSummary {
  missingTitle: boolean;
  missingDescription: boolean;
  missingH1: boolean;
  multipleH1s: boolean;
  missingCanonical: boolean;
  brokenCanonical: boolean;
  missingAltCount: number;
  totalImagesCount: number;
  hasOpenGraph: boolean;
  hasTwitterCard: boolean;
  hasSchemaOrg: boolean;
}

export interface PublicDocumentLink {
  url: string;
  type: "pdf" | "doc" | "docx" | "xls" | "xlsx" | "zip" | "other";
  title?: string;
  sourcePageUrl: string;
}

export interface FormFieldInfo {
  name: string;
  type?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
}

export interface PublicFormSchema {
  formId?: string;
  action?: string;
  method?: string;
  fields?: FormFieldInfo[];
  submitButtonText?: string;
}

export interface PublicContactInfo {
  emails?: string[];
  phones?: string[];
  socialLinks?: Array<{ platform: string; url: string }>;
  addresses?: string[];
}

export interface ExtractedProduct {
  id: string;
  name: string;
  description?: string;
  price?: number;
  regularPrice?: number;
  salePrice?: number;
  currency?: string;
  currencySymbol?: string;
  availability?: "InStock" | "OutOfStock" | "PreOrder" | "Discontinued" | "Unknown";
  sku?: string;
  brand?: string;
  category?: string;
  images?: string[];
  specifications?: Record<string, string>;
  variants?: string[];
  url?: string;
  sourcePageUrl: string;
  rating?: { score: number; maxScore?: number; reviewCount?: number };
}

export interface ExtractedService {
  id: string;
  name: string;
  description?: string;
  category?: string;
  targetAudience?: string;
  deliverables?: string[];
  pricingEstimate?: string;
  cta?: { text: string; href?: string };
  sourcePageUrl: string;
}

export interface ExtractedPricingPlan {
  id: string;
  planName: string;
  price?: string;
  numericPrice?: number;
  currency?: string;
  billingCycle?: "monthly" | "yearly" | "one-time" | "usage" | "custom";
  description?: string;
  features: string[];
  excludedFeatures?: string[];
  isPopular?: boolean;
  cta?: { text: string; href?: string };
  sourcePageUrl: string;
}

export interface ExtractedReview {
  id: string;
  author?: string;
  roleOrTitle?: string;
  rating?: number;
  reviewBody: string;
  datePublished?: string;
  sourcePlatform?: string;
  sourcePageUrl: string;
}

export interface OperatingHours {
  days?: string;
  hours?: string;
  raw?: string;
}

export interface ExtractedBusinessProfile {
  brandName?: string;
  legalName?: string;
  tagline?: string;
  description?: string;
  mainPurpose?: string;
  industry?: string;
  targetAudience?: string[];
  uniqueSellingPoints?: string[];
  operatingHours?: OperatingHours[];
  addresses?: Array<{
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    raw: string;
    sourceUrl: string;
  }>;
  contactInfo: PublicContactInfo;
  languages?: string[];
}

export interface DataConflictRecord {
  field: string;
  description: string;
  conflictingValues: Array<{
    value: string;
    sourceUrl: string;
    observedAt: number;
  }>;
}

export interface ExtractionCompletenessReport {
  overallScorePct: number; // 0-100
  formula: string;
  breakdown: {
    discoveryScorePct: number;
    identityScorePct: number;
    contentDepthScorePct: number;
    structuredDataScorePct: number;
    seoScorePct: number;
    provenanceScorePct: number;
  };
  strengths: string[];
  gapsOrMissingInformation: string[];
}

export interface DiscoveredApiEndpoint {
  id: string;
  endpoint: string;          // e.g. "/api/v1/products"
  fullUrl: string;           // "https://example.com/api/v1/products"
  method: "GET" | "POST" | "PUT" | "DELETE" | "GRAPHQL" | "UNKNOWN";
  category: "rest" | "graphql" | "json_feed" | "auth" | "internal";
  parameters?: string[];
  sampleResponseSnippet?: string;
  sourcePageUrl: string;
  discoveryMethod: "network_interception" | "script_analysis" | "form_action";
}

export interface DetectedIntegration {
  name: string;
  category: "analytics" | "payment" | "chat_support" | "marketing" | "infrastructure";
  detectedVia: string;
  confidence: "high" | "medium";
}

export interface RichMediaVideo {
  provider: "youtube" | "vimeo" | "wistia" | "loom" | "html5" | "other";
  url: string;
  embedUrl?: string;
  videoId?: string;
  title?: string;
  sourcePageUrl: string;
}

export interface RichMediaAudio {
  url: string;
  type?: string;
  title?: string;
  sourcePageUrl: string;
}

export interface RichMediaAssetMatrix {
  videos: RichMediaVideo[];
  audios: RichMediaAudio[];
  totalImagesCount: number;
  totalSvgsCount: number;
}

export interface SecurityPostureAudit {
  isHttps: boolean;
  hstsHeaderPresent: boolean;
  contentSecurityPolicyPresent: boolean;
  antiClickjackingPresent: boolean;
  nosniffPresent: boolean;
  securityScore: number; // 0-100
  recommendations: string[];
}

export interface DataProvenance {
  sourceUrl: string;
  extractedAt: number;
  extractionMethod: "cheerio_dom" | "spa_hydration" | "rendered_dom";
  status: "observed" | "inferred" | "unavailable";
}

export interface WebsiteSnapshotRecord {
  id: string;
  websiteId: string;
  userId: string;
  url: string;
  domain: string;
  sourceUrl?: string;
  normalizedUrl?: string;
  title?: string;
  description?: string;
  status: SnapshotStatus;
  pageCount: number;
  assetCount?: number;
  technologies?: Array<TechnologyEvidence>;
  designTokens?: {
    colors?: { primary?: string; secondary?: string; accent?: string; palette?: string[] };
    typography?: { primaryFont?: string; headingFont?: string; fontSources?: string[] };
    spacing?: { containerWidth?: string };
    borders?: { radius?: string };
    layoutMode?: "flex" | "grid" | "mixed";
  };
  apiId?: string;
  createdAt: number | string | Date;
  updatedAt: number | string | Date;
  expiresAt?: number | string | Date;
  
  // Production hardening & Deep intelligence extensions
  schemaVersion?: string; // "2.0"
  snapshotVersion?: number; // 1, 2, 3...
  crawlJobId?: string;
  robotsTxt?: {
    allowed: boolean;
    crawlDelay?: number;
    sitemaps?: string[];
  };
  sitemapsDiscovered?: string[];
  qualityReport?: CrawlQualityReport;
  analysisReport?: CategoryAnalysisReport;
  engineStats?: {
    staticPages: number;
    browserRenderedPages: number;
    networkResponsesCaptured: number;
    lazyContentDetected: boolean;
  };
  linkGraph?: LinkGraphData;
  contactInfo?: PublicContactInfo;
  screenshotUrl?: string;
  thumbnailUrl?: string;
  visualArchiveId?: string;
  metadata?: Record<string, unknown>;

  // Next-Gen Deep Website Intelligence fields
  businessProfile?: ExtractedBusinessProfile;
  extractedProducts?: ExtractedProduct[];
  extractedServices?: ExtractedService[];
  extractedPricingPlans?: ExtractedPricingPlan[];
  extractedReviews?: ExtractedReview[];
  dataConflicts?: DataConflictRecord[];
  completenessReport?: ExtractionCompletenessReport;

  // Ultra-Deep Reverse-Engineering & Profiling Fields
  discoveredApis?: DiscoveredApiEndpoint[];
  detectedIntegrations?: DetectedIntegration[];
  richMediaMatrix?: RichMediaAssetMatrix;
  securityPosture?: SecurityPostureAudit;
}

// Alias for backward compatibility
export type WebsiteSnapshot = WebsiteSnapshotRecord;

export interface PageSnapshotRecord {
  pageId: string;
  snapshotId: string;
  url: string;
  finalUrl?: string;
  title?: string;
  description?: string;
  crawlState?: PageCrawlState;
  httpStatus?: number;
  contentType?: string;
  contentHash?: string; // SHA-256 hash of text content for deduplication
  redirectChain?: string[];
  timingMs?: number;

  pageType?: string;
  pageTypeConfidence?: "high" | "medium" | "low";

  content?: {
    headings?: Array<{ level: number; text: string; selector?: string; section?: string }>;
    paragraphs?: string[];
    lists?: Array<{ type: "ordered" | "unordered" | "definition"; items: string[] }>;
    keyValues?: Array<{ key: string; value: string }>;
    sections?: Array<{ title?: string; type?: string; text?: string; order: number }>;
    mainContentText?: string;
    cleanedText?: string;
    rawExtractedText?: string;
    buttons?: Array<{ text: string; href?: string; type?: string }>;
    links?: Array<{ text: string; href: string; internal?: boolean; nofollow?: boolean; location?: string }>;
    faqs?: Array<{ question: string; answer: string }>;
    forms?: Array<PublicFormSchema>;
    tables?: Array<{ headers: string[]; rowCount: number; sampleRows?: string[][] }>;
    ctas?: Array<{ text: string; href?: string }>;
    visibleTextExcerpt?: string;
    breadcrumbs?: Array<{ label: string; url?: string }>;
    publicDocuments?: Array<PublicDocumentLink>;
    contactInfo?: PublicContactInfo;
  };
  
  structuredData?: Array<StructuredDataItem>;

  design?: {
    fontFamilies?: string[];
    colors?: string[];
    layout?: Record<string, unknown>;
    detectedComponents?: Array<{ name: string; type: string; confidence?: string }>;
  };
  
  seo?: {
    canonicalUrl?: string;
    robotsDirective?: string;
    language?: string;
    viewport?: string;
    charset?: string;
    hreflang?: Array<{ lang: string; href: string }>;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    ogType?: string;
    ogSiteName?: string;
    twitterCard?: string;
    twitterTitle?: string;
    twitterDescription?: string;
    twitterImage?: string;
    schemaOrgTypes?: string[];
    audit?: SeoAuditSummary;
  };
  
  media?: {
    images?: Array<{
      url: string;
      alt?: string;
      width?: number;
      height?: number;
      format?: string;
      loading?: "lazy" | "eager";
    }>;
    svgs?: Array<{ content?: string; name?: string }>;
    videos?: Array<{
      url: string;
      type?: "html5" | "youtube" | "vimeo" | "embed";
      poster?: string;
    }>;
    audios?: Array<{ url: string; type?: string }>;
  };

  navigation?: {
    menuItems?: Array<{ label: string; url: string }>;
    footerItems?: Array<{ label: string; url: string }>;
  };

  components?: Array<{
    name: string;
    type: string;
    selector?: string;
  }>;

  responsive?: {
    mobileDifferences?: string[];
  };

  renderedWithBrowser?: boolean;
  interceptedJson?: Array<{ url: string; data: any }>;
  provenance?: DataProvenance;

  // Next-Gen Deep Data Extraction per page
  products?: ExtractedProduct[];
  services?: ExtractedService[];
  pricingPlans?: ExtractedPricingPlan[];
  reviews?: ExtractedReview[];
  discoveredApis?: DiscoveredApiEndpoint[];
  videos?: RichMediaVideo[];
  audios?: RichMediaAudio[];

  createdAt: number | string | Date;
}

// ----------------------------------------------------
// Real-time Crawl Progress & Deterministic Analysis Types
// ----------------------------------------------------

export interface CategoryScoreDetail {
  score: number | null; // 0-100, or null if not applicable (e.g. no images found)
  passedChecks: number;
  totalChecks: number;
  label: string;
  isApplicable: boolean;
  checksPassed: string[];
  checksFailed: string[];
  summaryNote?: string;
}

export interface CategoryAnalysisReport {
  seo: CategoryScoreDetail;
  headings: CategoryScoreDetail;
  content: CategoryScoreDetail;
  links: CategoryScoreDetail;
  images: CategoryScoreDetail;
  metadata: CategoryScoreDetail;
  technical: CategoryScoreDetail;
}

export type CrawlStage =
  | "initializing"
  | "robots_and_sitemap"
  | "queue_seeded"
  | "fetching_page"
  | "extracting_data"
  | "evaluating_categories"
  | "persisting_snapshot"
  | "completed"
  | "failed"
  | "cancelled";

export interface CrawlProgressEvent {
  type: "crawl_progress" | "crawl_completed" | "crawl_failed" | "crawl_cancelled";
  crawlJobId: string;
  targetUrl: string;
  domain: string;
  status: "queued" | "crawling" | "completed" | "failed" | "cancelled";
  currentStage: string;
  stageName: CrawlStage;
  currentUrl: string | null;
  pagesDiscovered: number;
  pagesQueued: number;
  pagesProcessed: number;
  pagesSuccessful: number;
  pagesFailed: number;
  overallProgress: number; // 0 to 100
  analysis: CategoryAnalysisReport;
  engineStats?: {
    staticPages: number;
    browserRenderedPages: number;
    networkResponsesCaptured: number;
    lazyContentDetected: boolean;
    currentEngine: "fast_static" | "hybrid_browser";
  };
  updatedAt: number;
  error?: string;
  finalData?: {
    snapshotId: string;
    websiteId: string;
    domain: string;
    pageCount: number;
    rawSecret?: string | null;
    apiId?: string | null;
    warning?: string | null;
  };
}

export interface CrawlJobRecord {
  jobId: string;
  userId: string;
  targetUrl: string;
  domain: string;
  maxPages: number;
  status: "queued" | "crawling" | "completed" | "failed" | "cancelled";
  progressEvent: CrawlProgressEvent;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  error?: string;
}

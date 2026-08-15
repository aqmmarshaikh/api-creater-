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
  technologies?: Array<{ name: string; category: string; confidence?: string }>;
  designTokens?: {
    colors?: { primary?: string; secondary?: string; palette?: string[] };
    typography?: { primaryFont?: string; headingFont?: string };
    spacing?: { containerWidth?: string };
    borders?: { radius?: string };
  };
  apiId?: string;
  createdAt: number | string | Date;
  updatedAt: number | string | Date;
  expiresAt?: number | string | Date;
  metadata?: Record<string, unknown>;
}

// Alias for backward compatibility
export type WebsiteSnapshot = WebsiteSnapshotRecord;

export interface PageSnapshotRecord {
  pageId: string;
  snapshotId: string;
  url: string;
  title?: string;
  description?: string;
  content?: {
    headings?: Array<{ level: number; text: string; selector?: string }>;
    paragraphs?: string[];
    buttons?: Array<{ text: string; href?: string }>;
    links?: Array<{ text: string; href: string }>;
    faqs?: Array<{ question: string; answer: string }>;
    forms?: Array<{ formId?: string; fields?: Array<{ name: string; type?: string }> }>;
    ctas?: Array<{ text: string; href?: string }>;
  };
  design?: {
    fontFamilies?: string[];
    colors?: string[];
    layout?: Record<string, unknown>;
  };
  seo?: {
    canonicalUrl?: string;
    robotsDirective?: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    ogType?: string;
    twitterCard?: string;
    twitterTitle?: string;
    twitterDescription?: string;
    twitterImage?: string;
    schemaOrgTypes?: string[];
  };
  media?: {
    images?: Array<{ url: string; alt?: string; width?: number; height?: number }>;
    svgs?: Array<{ content?: string; name?: string }>;
    videos?: Array<{ url: string; type?: string }>;
  };
  navigation?: {
    menuItems?: Array<{ label: string; url: string }>;
  };
  components?: Array<{
    name: string;
    type: string;
    selector?: string;
  }>;
  responsive?: {
    mobileDifferences?: string[];
  };
  createdAt: number | string | Date;
}

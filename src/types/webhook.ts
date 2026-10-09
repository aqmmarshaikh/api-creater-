import { DetectedPriceChange } from "./snapshot-diff";

export type WebhookEventType =
  | "all"
  | "crawl.completed"
  | "drift.detected"
  | "price.changed"
  | "pages.mutated"
  | "tech.changed";

export type WebhookDestinationType = "custom" | "discord" | "slack";

export interface WebhookEndpoint {
  id: string;
  userId: string;
  name: string;
  url: string;
  type: WebhookDestinationType;
  secret: string; // HMAC-SHA256 signing secret
  events: WebhookEventType[];
  enabled: boolean;
  websiteFilter?: string[]; // Optional domain or websiteIds to filter
  totalDeliveries: number;
  failedDeliveries: number;
  lastDeliveryAt?: number;
  lastStatusCode?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CreateWebhookInput {
  name: string;
  url: string;
  type?: WebhookDestinationType;
  events?: WebhookEventType[];
  websiteFilter?: string[];
  enabled?: boolean;
}

export interface UpdateWebhookInput {
  name?: string;
  url?: string;
  type?: WebhookDestinationType;
  events?: WebhookEventType[];
  websiteFilter?: string[];
  enabled?: boolean;
}

export interface WebhookPayload {
  id: string;
  event: WebhookEventType;
  timestamp: string;
  domain: string;
  targetUrl: string;
  snapshotId: string;
  previousSnapshotId?: string;
  volatilityScore?: number;
  priceChanges?: DetectedPriceChange[];
  metrics?: {
    pagesAdded: number;
    pagesRemoved: number;
    pagesModified: number;
    pagesUnchanged: number;
  };
  aiSummary?: string;
}

export interface WebhookDeliveryLog {
  id: string;
  endpointId: string;
  userId: string;
  event: string;
  targetUrl: string;
  statusCode: number;
  durationMs: number;
  success: boolean;
  error?: string;
  deliveredAt: number;
}

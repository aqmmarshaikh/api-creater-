export type CrawlScheduleFrequency = "every_6h" | "every_12h" | "every_24h" | "weekly";

export type CrawlScheduleStatus = "active" | "paused" | "completed" | "failed";

export interface CrawlSchedule {
  id: string;
  userId: string;
  websiteId?: string;
  domain: string;
  targetUrl: string;
  frequency: CrawlScheduleFrequency;
  maxPages: number;
  status: CrawlScheduleStatus;
  lastRunAt: number | null;
  nextRunAt: number;
  lastSnapshotId: string | null;
  previousSnapshotId: string | null;
  lastDiffVolatility: number | null;
  autoDiffEnabled: boolean;
  alertOnDrift: boolean;
  driftThreshold: number; // Volatility % threshold (e.g. 10%)
  totalRunsCount: number;
  failureCount: number;
  lastErrorMessage: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CreateScheduleInput {
  targetUrl: string;
  frequency?: CrawlScheduleFrequency;
  maxPages?: number;
  autoDiffEnabled?: boolean;
  alertOnDrift?: boolean;
  driftThreshold?: number;
  websiteId?: string;
}

export interface UpdateScheduleInput {
  frequency?: CrawlScheduleFrequency;
  maxPages?: number;
  status?: CrawlScheduleStatus;
  autoDiffEnabled?: boolean;
  alertOnDrift?: boolean;
  driftThreshold?: number;
}

export interface ScheduleRunExecutionRecord {
  id: string;
  scheduleId: string;
  userId: string;
  domain: string;
  targetUrl: string;
  status: "running" | "success" | "failed";
  triggeredBy: "cron" | "manual";
  newSnapshotId?: string;
  oldSnapshotId?: string;
  diffVolatility?: number;
  pagesCrawled: number;
  durationMs: number;
  errorMessage?: string;
  executedAt: number;
}

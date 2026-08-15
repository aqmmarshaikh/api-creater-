import { ApiPermission } from "./permissions";

export type ApiKeyType = "generic" | "website" | "ai" | "website-data";
export type ApiKeyStatus = "active" | "expired" | "revoked" | "disabled" | "exhausted";

export interface ApiKeyRecord {
  id: string;
  userId: string;
  websiteId?: string;
  snapshotId?: string;
  name: string;
  description: string;
  type: ApiKeyType;
  keyPrefix: string;
  keyLastFour: string;
  keyHash: string; // SHA-256 hash (never the raw secret)
  status: ApiKeyStatus;
  permissions: ApiPermission[];
  requestCount: number;
  requestLimit: number;
  createdAt: string | number | Date;
  updatedAt: string | number | Date;
  expiresAt: string | number | Date;
  lastUsedAt: string | number | Date | null;
  lastUsedIpHash?: string | null;
  revokedAt?: string | number | Date | null;
  revocationReason?: string | null;
  disabledAt?: string | number | Date | null;
  metadata?: Record<string, unknown>;
}

export interface CreateApiKeyInput {
  name: string;
  description?: string;
  type: ApiKeyType;
  websiteId?: string;
  snapshotId?: string;
  permissions: ApiPermission[];
}

export interface CreateApiKeyResult {
  apiKey: ApiKeyRecord;
  rawSecret: string; // Returned ONLY ONCE on creation
}

export interface ApiSlotStats {
  usedSlots: number;
  totalSlots: number;
  availableSlots: number;
  activeCount: number;
  expiredCount: number;
  revokedCount: number;
}

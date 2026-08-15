export interface RequestLogRecord {
  requestId: string;
  userId: string;
  apiKeyId: string | null;
  apiKeyPrefix?: string;
  apiKeyLastFour?: string;
  endpoint: string;
  method: string;
  statusCode: number;
  success: boolean;
  latencyMs: number;
  timestamp: number | Date;
  errorCode: string | null;
  userAgent?: string;
  ipHash?: string;
}

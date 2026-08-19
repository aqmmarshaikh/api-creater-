/**
 * Gemini API Gateway Telemetry & Analytics Data Models
 * (Strictly Metadata Only - ZERO Content/Secret Persistence)
 */

export interface GeminiTelemetryRecord {
  id?: string;
  requestId: string;
  userId: string;
  apiKeyId: string | null;
  apiKeyPrefix?: string;
  apiKeyLastFour?: string;
  
  provider: "gemini";
  endpoint: string;
  method: string;
  
  model: string;
  
  startedAt: number;
  completedAt: number;
  latencyMs: number;
  
  statusCode: number;
  success: boolean;
  errorCategory?: string | null;
  
  requestBytes?: number | null;
  responseBytes?: number | null;
  
  timestamp: any; // Firestore serverTimestamp or Date
}

export interface TelemetryDailyAggregate {
  id?: string; // Format: ${userId}_YYYY-MM-DD
  userId: string;
  date: string; // YYYY-MM-DD
  
  totalRequests: number;
  successful: number;
  failed: number;
  
  totalLatencyMs: number;
  rateLimitEvents: number;
  
  modelCounts: Record<string, number>;
  statusCounts: Record<string, number>;
  errorCounts: Record<string, number>;
  
  updatedAt: any;
}

import { TelemetryRepository } from "@/repositories/telemetry.repository";
import { GeminiTelemetryRecord, TelemetryDailyAggregate } from "@/types/telemetry";

export class TelemetryService {
  /**
   * Records telemetry metadata record and updates daily aggregate asynchronously (non-blocking)
   */
  static record(record: GeminiTelemetryRecord): void {
    Promise.all([
      TelemetryRepository.logTelemetry(record),
      TelemetryRepository.updateDailyAggregate(record.userId, record),
    ]).catch((err) => {
      console.error("[TelemetryService.record] Failed to persist telemetry:", err);
    });
  }

  static subscribeUserTelemetry(
    userId: string,
    onLogsUpdate: (logs: GeminiTelemetryRecord[]) => void,
    onError?: (error: Error) => void,
    maxLimit: number = 50
  ): () => void {
    return TelemetryRepository.subscribeUserTelemetry(userId, onLogsUpdate, onError, maxLimit);
  }

  static subscribeUserAggregates(
    userId: string,
    onAggregatesUpdate: (aggregates: TelemetryDailyAggregate[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    return TelemetryRepository.subscribeUserAggregates(userId, onAggregatesUpdate, onError);
  }
}

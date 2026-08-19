import { RequestLogRecord } from "@/types/request-log";
import { RequestLogRepository } from "@/repositories/request-log.repository";

export class RequestLogService {
  /**
   * Retrieves user request logs
   */
  static async listUserLogs(userId: string, limitCount = 50): Promise<RequestLogRecord[]> {
    return RequestLogRepository.listUserLogs(userId, limitCount);
  }

  /**
   * Log an API request execution safely
   */
  static async logRequest(entry: RequestLogRecord): Promise<void> {
    return RequestLogRepository.logRequest(entry);
  }

  /**
   * Subscribes to real-time Firestore log stream
   */
  static subscribeUserLogs(
    userId: string,
    onLogsUpdate: (logs: RequestLogRecord[]) => void,
    onError?: (error: Error) => void,
    maxLimit = 100
  ): () => void {
    return RequestLogRepository.subscribeUserLogs(userId, onLogsUpdate, onError, maxLimit);
  }
}

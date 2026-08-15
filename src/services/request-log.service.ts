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
}

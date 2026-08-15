import { ApiKeyRepository } from "@/repositories/api-key.repository";
import { ApiKeyRecord, ApiSlotStats, CreateApiKeyInput, CreateApiKeyResult } from "@/types/api-key";

export class ApiKeyService {
  static async listUserKeys(userId: string): Promise<ApiKeyRecord[]> {
    return ApiKeyRepository.listByUser(userId);
  }

  static async getKeyById(keyId: string, userId: string): Promise<ApiKeyRecord | null> {
    return ApiKeyRepository.getById(keyId, userId);
  }

  static async getSlotStats(userId: string): Promise<ApiSlotStats> {
    return ApiKeyRepository.getSlotStats(userId);
  }

  static async createKey(userId: string, input: CreateApiKeyInput): Promise<CreateApiKeyResult> {
    return ApiKeyRepository.createKey(userId, input);
  }

  static async revokeKey(keyId: string, userId: string): Promise<boolean> {
    return ApiKeyRepository.revokeKey(keyId, userId);
  }
}

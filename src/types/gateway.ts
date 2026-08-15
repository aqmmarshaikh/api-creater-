import { ApiKeyRecord } from "./api-key";
import { ApiPermission } from "./permissions";
import { UserProfile } from "./user";

export interface ApiRequestContext {
  requestId: string;
  apiKey: ApiKeyRecord;
  user: UserProfile;
  authenticated: boolean;
  timestamp: number;
  endpoint?: string;
  method?: string;
}

export interface ApiGatewayResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta: {
    requestId: string;
    timestamp: string;
    quota?: {
      limit: number;
      used: number;
      remaining: number;
    };
  };
}

export type UserRole = "user" | "admin";
export type UserStatus = "active" | "suspended" | "disabled";
export type AuthStatus = "INITIALIZING" | "AUTHENTICATED" | "UNAUTHENTICATED" | "ERROR";

export interface UserGovernanceConfig {
  dailyCloneLimit?: number; // e.g. 5, 20, 100, -1 for unlimited
  canUseCloneForge?: boolean; // default true
  canUseDeepCrawler?: boolean; // default true
  canUseApiKeys?: boolean; // default true
  maxApiKeySlots?: number;
  sessionsRevokedAt?: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  role: UserRole;
  status: UserStatus;
  apiSlotLimit: number;
  activeApiCount: number;
  governance?: UserGovernanceConfig;
  createdAt: string | number | Date;
  updatedAt: string | number | Date;
  lastLoginAt: string | number | Date;
}

export interface UserAuthContextState {
  user: UserProfile | null;
  firebaseUser: any | null;
  loading: boolean;
  authenticated: boolean;
  isAdmin: boolean;
  status: AuthStatus;
  authError: string | null;
  isProfileVerified?: boolean;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

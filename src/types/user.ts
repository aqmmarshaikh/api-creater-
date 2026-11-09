export type UserRole = "user" | "admin";
export type UserStatus = "active" | "suspended" | "disabled";
export type AuthStatus = "INITIALIZING" | "AUTHENTICATED" | "UNAUTHENTICATED" | "ERROR";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  role: UserRole;
  status: UserStatus;
  apiSlotLimit: number;
  activeApiCount: number;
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

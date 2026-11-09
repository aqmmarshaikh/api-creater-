"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  onIdTokenChanged,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from "firebase/auth";
import { auth, ensureAuthPersistence } from "@/lib/firebase/client";
import { UserProfile, UserAuthContextState, AuthStatus, UserRole } from "@/types/user";
import { UserService } from "@/services/user.service";
import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";

const AuthContext = createContext<UserAuthContextState>({
  user: null,
  firebaseUser: null,
  loading: true,
  authenticated: false,
  isAdmin: false,
  status: "INITIALIZING",
  authError: null,
  isProfileVerified: false,
  refreshProfile: async () => {},
  logout: async () => {},
});

export function sanitizeCachedProfile(
  raw: any,
  fbUser: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null }
): UserProfile {
  const isUnrestricted = Boolean(
    isUnrestrictedAdminUser(fbUser.uid) || isUnrestrictedAdminUser(fbUser.email)
  );

  // Untrusted local storage can NEVER self-promote to 'admin'.
  // Only officially recognized unrestricted admin accounts retain 'admin' role in cached state.
  const role: UserRole = isUnrestricted
    ? "admin"
    : raw?.role === "admin"
    ? "user"
    : raw?.role === "user"
    ? "user"
    : "user";

  // Prevent quota / slot-limit spoofing in localStorage
  const safeSlotLimit = isUnrestricted
    ? 999
    : Math.min(Math.max(1, Number(raw?.apiSlotLimit) || 5), 10);

  return {
    uid: fbUser.uid,
    email: fbUser.email || raw?.email || "",
    displayName: raw?.displayName || fbUser.displayName || fbUser.email?.split("@")[0] || "User",
    photoURL: raw?.photoURL || fbUser.photoURL || null,
    role,
    status: raw?.status === "suspended" ? "suspended" : raw?.status === "disabled" ? "disabled" : "active",
    apiSlotLimit: safeSlotLimit,
    activeApiCount: Math.max(0, Number(raw?.activeApiCount) || 0),
    createdAt: raw?.createdAt || new Date(),
    updatedAt: raw?.updatedAt || new Date(),
    lastLoginAt: new Date(),
  };
}

export function createProvisionalProfile(fbUser: FirebaseUser): UserProfile {
  const isUnrestricted = Boolean(
    isUnrestrictedAdminUser(fbUser.uid) || isUnrestrictedAdminUser(fbUser.email)
  );
  return {
    uid: fbUser.uid,
    email: fbUser.email || "",
    displayName: fbUser.displayName || fbUser.email?.split("@")[0] || "User",
    photoURL: fbUser.photoURL || null,
    role: isUnrestricted ? "admin" : "user",
    status: "active",
    apiSlotLimit: isUnrestricted ? 999 : 5,
    activeApiCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastLoginAt: new Date(),
  };
}

export function getCachedProfile(uid: string, fbUser: FirebaseUser): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`techyapi_user_profile_${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return sanitizeCachedProfile(parsed, fbUser);
    }
  } catch {}
  return null;
}

export function setCachedProfile(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`techyapi_user_profile_${profile.uid}`, JSON.stringify(profile));
  } catch {}
}

export function clearCachedProfile(uid?: string): void {
  if (typeof window === "undefined") return;
  try {
    if (uid) {
      window.localStorage.removeItem(`techyapi_user_profile_${uid}`);
    } else {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("techyapi_user_profile_")) {
          window.localStorage.removeItem(key);
        }
      }
    }
  } catch {}
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [status, setStatus] = useState<AuthStatus>("INITIALIZING");
  const [authError, setAuthError] = useState<string | null>(null);
  const [isProfileVerified, setIsProfileVerified] = useState<boolean>(false);

  const fetchProfile = useCallback(async (fbUser: FirebaseUser) => {
    try {
      const profile = await UserService.ensureProfile({
        uid: fbUser.uid,
        email: fbUser.email || "",
        displayName: fbUser.displayName || fbUser.email?.split("@")[0] || "User",
        photoURL: fbUser.photoURL,
      });
      setUser(profile);
      setIsProfileVerified(true);
      setCachedProfile(profile);
      setAuthError(null);
    } catch (err: any) {
      console.warn("[AuthProvider] Profile sync notice:", err?.message || err);
      // Retain provisional or cached profile, never de-authenticate user due to DB network delay
    }
  }, []);

  // Multi-tab synchronization: respond to logout/login in another tab
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Proactively verify persistent storage mechanism
    ensureAuthPersistence().catch((err) => {
      console.warn("[AuthProvider] Persistence init warning:", err?.message || err);
    });

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === "techyapi_logout_sync") {
        setFirebaseUser(null);
        setUser(null);
        setIsProfileVerified(false);
        setStatus("UNAUTHENTICATED");
        setLoading(false);
      }
    };

    window.addEventListener("storage", handleStorageEvent);
    return () => window.removeEventListener("storage", handleStorageEvent);
  }, []);

  // Primary authoritative session and token lifecycle listener
  useEffect(() => {
    const unsubscribe = onIdTokenChanged(
      auth,
      async (fbUser) => {
        if (fbUser) {
          setFirebaseUser(fbUser);
          setStatus("AUTHENTICATED");

          // 1. Immediately provide cached or provisional profile to guarantee instant UI rendering
          const cached = getCachedProfile(fbUser.uid, fbUser);
          const initialProfile = cached || createProvisionalProfile(fbUser);
          setUser(initialProfile);
          setLoading(false);

          // 2. Hydrate full profile from Firestore in background
          fetchProfile(fbUser);
        } else {
          setFirebaseUser(null);
          setUser(null);
          setIsProfileVerified(false);
          setStatus("UNAUTHENTICATED");
          setLoading(false);
        }
      },
      (err) => {
        console.error("[AuthProvider] onIdTokenChanged error:", err);
        setAuthError(err.message || "Authentication error.");
        setStatus("ERROR");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [fetchProfile]);

  const refreshProfile = async () => {
    if (firebaseUser) {
      await fetchProfile(firebaseUser);
    }
  };

  const logout = async () => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("techyapi_logout_sync", Date.now().toString());
        if (firebaseUser?.uid) {
          clearCachedProfile(firebaseUser.uid);
        }
      }
      await firebaseSignOut(auth);
      setUser(null);
      setFirebaseUser(null);
      setIsProfileVerified(false);
      setStatus("UNAUTHENTICATED");
    } catch (err: any) {
      console.error("[AuthProvider.logout] Error:", err);
    }
  };

  const isUnrestricted = Boolean(
    firebaseUser &&
      (isUnrestrictedAdminUser(firebaseUser.uid) || isUnrestrictedAdminUser(firebaseUser.email))
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        authenticated: status === "AUTHENTICATED" && !!firebaseUser,
        isAdmin: isUnrestricted || Boolean(isProfileVerified && user?.role === "admin"),
        status,
        authError,
        isProfileVerified,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

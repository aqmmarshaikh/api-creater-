import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  Auth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
} from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";
import { firebaseConfig } from "./config";

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let googleProvider: GoogleAuthProvider;

if (typeof window !== "undefined" || getApps().length > 0) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  auth = getAuth(app);
  db = getFirestore(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: "select_account" });

  // Enforce browser local persistence across browser restarts, refreshes, and tab lifecycle
  if (typeof window !== "undefined") {
    setPersistence(auth, browserLocalPersistence).catch((err) => {
      console.warn("[Firebase Client] Enforcing browserLocalPersistence notice:", err);
    });
  }
} else {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  googleProvider = new GoogleAuthProvider();
}

/**
 * Explicitly ensures browserLocalPersistence is active before authentication operations
 */
export async function ensureAuthPersistence(): Promise<void> {
  if (typeof window !== "undefined" && auth) {
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch (err: any) {
      console.error("[ensureAuthPersistence] Error setting persistence:", err);
      throw new Error(`Authentication persistence failed to initialize: ${err?.message || "Storage unavailable"}`);
    }
  }
}

export { app, auth, db, googleProvider };

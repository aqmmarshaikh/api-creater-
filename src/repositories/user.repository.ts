import { db } from "@/lib/firebase/client";
import { UserProfile } from "@/types/user";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";

export class UserRepository {
  /**
   * Retrieves a user profile by UID
   */
  static async getById(uid: string): Promise<UserProfile | null> {
    try {
      let fetchedViaAdmin = false;
      if (typeof window === "undefined") {
        const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
        if (hasAdminCredentials()) {
          try {
            const adminDb = getAdminFirestore();
            const snap = await adminDb.collection("users").doc(uid).get();
            if (snap.exists) {
              return snap.data() as UserProfile;
            }
            fetchedViaAdmin = true;
          } catch (adminErr) {
            console.warn("[UserRepository.getById] Admin read failed, trying client db:", adminErr);
          }
        }
      }

      if (!fetchedViaAdmin && db) {
        const userDocRef = doc(db, "users", uid);
        const snap = await getDoc(userDocRef);
        if (snap.exists()) {
          return snap.data() as UserProfile;
        }
      }
    } catch (err) {
      console.warn("[UserRepository.getById] Firestore read warning:", err);
    }

    // Default active profile for local or new users
    return {
      uid,
      email: `${uid}@techyboy.dev`,
      displayName: "Developer",
      photoURL: null,
      role: "user",
      status: "active",
      apiSlotLimit: 5,
      activeApiCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: new Date(),
    };
  }

  /**
   * Creates or safely initializes a user profile without overriding existing privileges
   */
  static async ensureProfile(params: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string | null;
  }): Promise<UserProfile> {
    const userDocRef = doc(db, "users", params.uid);
    try {
      const snap = await getDoc(userDocRef);

      if (snap.exists()) {
        const existing = snap.data() as UserProfile;
        await updateDoc(userDocRef, {
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return {
          ...existing,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        };
      }
    } catch (e) {
      console.warn("[UserRepository.ensureProfile] Firestore read warning:", e);
    }

    const newProfile: UserProfile = {
      uid: params.uid,
      email: params.email,
      displayName: params.displayName || params.email.split("@")[0],
      photoURL: params.photoURL || null,
      role: "user",
      status: "active",
      apiSlotLimit: 5,
      activeApiCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: new Date(),
    };

    try {
      await setDoc(userDocRef, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } catch (e) {
      console.warn("[UserRepository.ensureProfile] Firestore write warning:", e);
    }

    return newProfile;
  }

  /**
   * Updates safe user profile fields (displayName, photoURL)
   */
  static async updateProfile(uid: string, fields: { displayName?: string; photoURL?: string | null }): Promise<void> {
    try {
      const userDocRef = doc(db, "users", uid);
      await updateDoc(userDocRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      console.warn("[UserRepository.updateProfile] Firestore update warning:", e);
    }
  }
}

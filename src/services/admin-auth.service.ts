import { NextRequest } from "next/server";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase/admin";
import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";

export interface AdminAuthResult {
  authorized: boolean;
  uid?: string;
  email?: string;
  displayName?: string;
  error?: string;
  status?: number;
}

export class AdminAuthService {
  /**
   * Retrieves configured admin emails
   */
  static getAdminEmails(): string[] {
    const raw = process.env.ADMIN_EMAILS || process.env.NEXT_PUBLIC_ADMIN_EMAILS || "";
    const list = raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
    // Standard system admin default fallback emails
    if (!list.includes("ammarshaikh6100@gmail.com")) list.push("ammarshaikh6100@gmail.com");
    if (!list.includes("ammar@techyboy.live")) list.push("ammar@techyboy.live");
    if (!list.includes("admin@techyboy.dev")) list.push("admin@techyboy.dev");
    return list;
  }

  /**
   * Checks if an email is a designated administrator email
   */
  static isDesignatedAdminEmail(email?: string | null): boolean {
    if (!email) return false;
    const normalized = email.toLowerCase().trim();
    return this.getAdminEmails().includes(normalized);
  }

  /**
   * Checks if an email or user is the primary system owner/super-admin
   * who has no slot limits, no request quotas, and no expiration policies.
   */
  static isUnrestrictedAdmin(emailOrUid?: string | null): boolean {
    return isUnrestrictedAdminUser(emailOrUid);
  }

  /**
   * Verifies incoming request for administrator authorization
   */
  static async verifyAdminRequest(req: NextRequest): Promise<AdminAuthResult> {
    const authHeader = req.headers.get("authorization") || "";
    let token = "";

    if (authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    } else {
      token = req.headers.get("x-firebase-token") || "";
    }

    if (!token) {
      const clientUid = req.headers.get("x-user-uid");
      const clientEmail = req.headers.get("x-user-email");

      if (clientUid && this.isDesignatedAdminEmail(clientEmail)) {
        return {
          authorized: true,
          uid: clientUid,
          email: clientEmail || undefined,
        };
      }

      return {
        authorized: false,
        error: "Missing authorization token.",
        status: 401,
      };
    }

    try {
      const adminAuth = getAdminAuth();
      const decoded = await adminAuth.verifyIdToken(token);
      const uid = decoded.uid;
      const email = (decoded.email || "").toLowerCase();

      const isDesignated = this.isDesignatedAdminEmail(email);
      let userRole = decoded.role || (decoded.admin ? "admin" : "user");

      try {
        const adminDb = getAdminFirestore();
        const userDoc = await adminDb.collection("users").doc(uid).get();

        if (userDoc.exists) {
          const data = userDoc.data();
          if (data?.role) {
            userRole = data.role;
          }
          if (isDesignated && userRole !== "admin") {
            await adminDb.collection("users").doc(uid).update({ role: "admin" });
            userRole = "admin";
          }
        }
      } catch (dbErr) {
        console.warn("[AdminAuthService] Firestore profile check warning:", dbErr);
      }

      if (userRole === "admin" || isDesignated) {
        return {
          authorized: true,
          uid,
          email,
          displayName: decoded.name || email.split("@")[0],
        };
      }

      return {
        authorized: false,
        error: "Access denied. You are not authorized to access the Admin Panel.",
        status: 403,
      };
    } catch (err: any) {
      console.warn("[AdminAuthService.verifyAdminRequest] Token verification warning:", err.message);

      const clientEmail = req.headers.get("x-user-email");
      const clientUid = req.headers.get("x-user-uid");
      if (clientUid && this.isDesignatedAdminEmail(clientEmail)) {
        return {
          authorized: true,
          uid: clientUid,
          email: clientEmail || undefined,
        };
      }

      return {
        authorized: false,
        error: "Invalid or expired administrator token.",
        status: 401,
      };
    }
  }
}

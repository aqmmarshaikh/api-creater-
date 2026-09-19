import * as admin from "firebase-admin";

export function hasAdminCredentials(): boolean {
  if (typeof window !== "undefined") return false;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  if (
    clientEmail &&
    privateKey &&
    clientEmail.trim().length > 0 &&
    privateKey.trim().length > 0
  ) {
    return true;
  }
  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "api-creater-887ef";
  return Boolean(projectId);
}

function getAdminApp() {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "api-creater-887ef";
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim();
  const rawPrivateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim();

  if (clientEmail && rawPrivateKey) {
    const privateKey = rawPrivateKey.replace(/\\n/g, "\n");
    try {
      return admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    } catch (certErr) {
      console.warn("[getAdminApp] Failed to initialize with cert:", certErr);
    }
  }

  // Graceful fallback initialization for environments without full service account credentials
  return admin.initializeApp({
    projectId,
  });
}

export function getAdminFirestore() {
  const app = getAdminApp();
  return admin.firestore(app);
}

export function getAdminAuth() {
  const app = getAdminApp();
  return admin.auth(app);
}


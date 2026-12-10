import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function ensureAdminApp(): App {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim()
      .replace(/^["']|["']$/g, "") // remove accidental quotes
      .replace(/\\n/g, "\n"); // turn the text "\n" into real new lines

    const missing = [
      !projectId && "FIREBASE_PROJECT_ID",
      !clientEmail && "FIREBASE_CLIENT_EMAIL",
      !privateKey && "FIREBASE_PRIVATE_KEY",
    ].filter(Boolean);

    if (missing.length) {
      throw new Error(`Server Firebase is not configured. Missing in .env.local: ${missing.join(", ")}`);
    }

    const publicProjectId =
      process.env.NEXT_PUBLIC_CSV_FIREBASE_PROJECT_ID ??
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

    if (projectId !== publicProjectId) {
      throw new Error(
        `FIREBASE_PROJECT_ID (${projectId}) must be the same as NEXT_PUBLIC_FIREBASE_PROJECT_ID (${publicProjectId}).`
      );
    }

    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getApp();
}

/** Server-side Firebase Auth (verifies the ID token sent by the browser). */
export function adminAuth() {
  return getAuth(ensureAdminApp());
}

/** Server-side Cloud Firestore for CSV Excel Studio. */
export function adminDb() {
  return getFirestore(ensureAdminApp());
}

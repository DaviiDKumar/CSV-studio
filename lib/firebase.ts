import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

// CSV Excel Studio (Primary App - Default Firebase App)
const csvFirebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_CSV_FIREBASE_API_KEY ??
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain:
    process.env.NEXT_PUBLIC_CSV_FIREBASE_AUTH_DOMAIN ??
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId:
    process.env.NEXT_PUBLIC_CSV_FIREBASE_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket:
    process.env.NEXT_PUBLIC_CSV_FIREBASE_STORAGE_BUCKET ??
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId:
    process.env.NEXT_PUBLIC_CSV_FIREBASE_MESSAGING_SENDER_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId:
    process.env.NEXT_PUBLIC_CSV_FIREBASE_APP_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Query System (Secondary App - Named Firebase App "querysystem")
const queryFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_QUERY_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_QUERY_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_QUERY_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_QUERY_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_QUERY_FIREBASE_APP_ID,
};

const existingApps = getApps();

const csvApp: FirebaseApp =
  existingApps.find((app) => app.name === "[DEFAULT]") ??
  initializeApp(csvFirebaseConfig);

export const csvAuth: Auth = getAuth(csvApp);
export const csvDb: Firestore = getFirestore(csvApp);

// Backward-compatible export for CSV Studio modules
export const auth: Auth = csvAuth;

export const queryFirebaseReady = Boolean(
  queryFirebaseConfig.apiKey &&
    queryFirebaseConfig.projectId &&
    queryFirebaseConfig.appId
);

let queryApp: FirebaseApp | null = null;
if (queryFirebaseReady) {
  queryApp =
    existingApps.find((app) => app.name === "querysystem") ??
    initializeApp(queryFirebaseConfig, "querysystem");
}

export const queryAuth: Auth | null = queryApp ? getAuth(queryApp) : null;
export const queryDb: Firestore | null = queryApp ? getFirestore(queryApp) : null;

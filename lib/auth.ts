import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Reads "Authorization: Bearer <firebase id token>" and returns the user id. */
export async function requireUser(req: Request): Promise<{ uid: string; email?: string }> {
  const match = (req.headers.get("authorization") ?? "").match(/^Bearer (.+)$/i);
  if (!match) throw new HttpError(401, "Please sign in again.");

  // Set-up problems (missing / wrong FIREBASE_* variables) must NOT be reported as "session expired",
  // so the admin SDK is created OUTSIDE the try block.
  const auth = adminAuth();

  try {
    const decoded = await auth.verifyIdToken(match[1]);
    return { uid: decoded.uid, email: decoded.email };
  } catch (error) {
    // The real reason is printed in the terminal where `npm run dev` runs.
    console.error("[auth] verifyIdToken failed:", (error as Error).message);
    throw new HttpError(401, "Your session expired. Please sign in again.");
  }
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Invalid request body.");
  }
}

/** Validates a Firestore document ID (non-empty single path segment). */
export function requireDocId(id: string, label = "id") {
  const clean = typeof id === "string" ? id.trim() : "";
  if (!clean || clean.length > 128 || clean.includes("/") || clean === "." || clean === "..") {
    throw new HttpError(400, `Invalid ${label}.`);
  }
  return clean;
}

/** Wraps a route handler so thrown HttpErrors become clean JSON responses. */
export function route<C>(fn: (req: NextRequest, ctx: C) => Promise<Response>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      console.error(error);
      const message =
        process.env.NODE_ENV !== "production" && error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  };
}

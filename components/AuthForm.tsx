"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { auth } from "@/lib/firebase";
import Button from "@/components/Button";
import Card from "@/components/Card";
import { BrandMark } from "@/components/Navbar";

function getFirebaseError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. Please try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Please sign in.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Your password must be at least 6 characters.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google popup. Please allow popups and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Please try again later.";
    case "auth/network-request-failed":
      return "Network error. Check your internet connection.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled in Firebase.";
    default:
      return "Authentication failed. Please try again.";
  }
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [checkingSession, setCheckingSession] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      if (user) {
        router.replace("/dashboard");
      } else {
        setCheckingSession(false);
      }
    });
  }, [router]);

  const busy = loading || googleLoading;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (isRegister && !name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    if (isRegister && password.length < 6) {
      setError("Your password must contain at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      router.replace("/dashboard");
    } catch (err: unknown) {
      setError(getFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError("");
    setGoogleLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      router.replace("/dashboard");
    } catch (err: unknown) {
      setError(getFirebaseError(err));
    } finally {
      setGoogleLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#191A23] text-sm text-[#D1D5DB]">
        <div className="flex items-center gap-2.5">
          <Loader2 size={16} className="animate-spin text-[#B9FF66]" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  return (
    <main className="flex min-h-screen flex-col justify-between bg-[#191A23] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto flex w-full max-w-[420px] items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5 text-base font-bold text-white no-underline">
          <BrandMark />
          <span>CSV Excel Studio</span>
        </Link>
        <Link
          href={isRegister ? "/login" : "/register"}
          className="rounded-md bg-[#B9FF66] px-2.5 py-1 text-xs font-semibold text-[#191A23] no-underline hover:bg-[#c8ff85]"
        >
          {isRegister ? "Sign in" : "Create account"}
        </Link>
      </div>

      <Card variant="light" className="mx-auto my-8 w-full max-w-[420px] p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#191A23]">
          {isRegister ? "Create your account" : "Sign in"}
        </h1>
        <p className="mt-1.5 text-sm text-[#374151]">
          {isRegister
            ? "Set up your CSV Excel Studio workspace."
            : "Access your CSV Excel Studio workspace."}
        </p>

        <Button
          variant="outline-dark"
          size="lg"
          onClick={handleGoogle}
          disabled={busy}
          loading={googleLoading}
          className="mt-6 w-full bg-white"
        >
          {!googleLoading && (
            <svg viewBox="0 0 48 48" className="h-4 w-4 shrink-0" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
                transform="translate(0 4)"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.65 5.94c4.47-4.13 7.12-10.21 7.12-17.59Z"
                transform="translate(0 -1)"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z"
                transform="translate(0 1)"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.65-5.94c-2.13 1.43-4.84 2.27-8.26 2.27-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
              />
            </svg>
          )}
          <span>Continue with Google</span>
        </Button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#191A23]/15" />
          <span className="text-xs font-medium text-[#374151]">or</span>
          <div className="h-px flex-1 bg-[#191A23]/15" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-[#191A23]">
                Full name
              </label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-11 w-full rounded-[10px] border border-[#191A23] bg-white px-3.5 text-sm text-[#191A23] outline-none placeholder:text-[#6B7280] focus:ring-2 focus:ring-[#B9FF66]"
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#191A23]">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11 w-full rounded-[10px] border border-[#191A23] bg-white px-3.5 text-sm text-[#191A23] outline-none placeholder:text-[#6B7280] focus:ring-2 focus:ring-[#B9FF66]"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#191A23]">
              Password
            </label>
            <div className="flex h-11 items-center rounded-[10px] border border-[#191A23] bg-white px-3.5 focus-within:ring-2 focus-within:ring-[#B9FF66]">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isRegister ? "new-password" : "current-password"}
                placeholder={isRegister ? "Minimum 6 characters" : "Enter your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={isRegister ? 6 : undefined}
                required
                className="h-full w-full bg-transparent text-sm text-[#191A23] outline-none placeholder:text-[#6B7280]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="ml-2 shrink-0 text-[#374151] hover:text-[#191A23]"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-[10px] border border-[#DC2626] bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#991B1B]"
            >
              {error}
            </p>
          )}

          <Button type="submit" variant="secondary" size="lg" loading={loading} disabled={busy} className="w-full">
            {isRegister ? "Create account" : "Sign in"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-[#374151]">
          {isRegister ? "Already have an account? " : "Don't have an account? "}
          <Link
            href={isRegister ? "/login" : "/register"}
            className="font-semibold text-[#191A23] underline underline-offset-4"
          >
            {isRegister ? "Sign in" : "Create account"}
          </Link>
        </p>
      </Card>

      <p className="text-center text-xs text-[#D1D5DB]">
        Your datasets and exports remain private to your account.
      </p>
    </main>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
} from 'firebase/auth';
import { queryAuth, queryFirebaseReady } from '@/lib/firebase';
import { btnCls, btnLightCls, Field, inputCls, Msg, useAuth } from '@/lib/querysystem/app';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export default function AuthScreen({ initialSignup = false }) {
  const router = useRouter();
  const { user, isAdmin, loading } = useAuth();
  const [signup, setSignup] = useState(initialSignup);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Surface errors if returning from signInWithRedirect
  useEffect(() => {
    if (!queryAuth) return;
    getRedirectResult(queryAuth).catch((err) => {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        setError('Google sign-in failed. Make sure Google is enabled in Firebase Authentication.');
      }
      setBusy(false);
    });
  }, []);

  // Already logged in -> go to the right dashboard
  useEffect(() => {
    if (!loading && user) router.replace(isAdmin ? '/querysystem/admin' : '/querysystem/dashboard');
  }, [loading, user, isAdmin, router]);

  async function google() {
    if (!queryAuth) return;
    setError('');
    setBusy(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(queryAuth, provider);
    } catch (err) {
      if (err.code === 'auth/popup-blocked') {
        return signInWithRedirect(queryAuth, provider);
      }
      if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
        setError('Google sign-in failed. Make sure Google is enabled in Firebase Authentication.');
      }
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!queryAuth) return;
    setError('');
    if (!email || !password) return setError('Enter email and password.');
    setBusy(true);
    try {
      if (signup) {
        const cred = await createUserWithEmailAndPassword(queryAuth, email.trim(), password);
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
      } else {
        await signInWithEmailAndPassword(queryAuth, email.trim(), password);
      }
    } catch (err) {
      const map = {
        'auth/weak-password': 'Password must be at least 6 characters.',
        'auth/email-already-in-use': 'This email already has an account. Try logging in.',
        'auth/invalid-email': 'Enter a valid email address.',
      };
      setError(map[err.code] || (signup ? 'Could not create account.' : 'Wrong email or password.'));
      setBusy(false);
    }
  }

  if (!queryFirebaseReady) {
    return (
      <p className="p-8 text-sm text-red-700">
        Query System Firebase env variables are missing. Add them to .env.local and restart.
      </p>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-xl font-bold text-white">Q</span>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight">{signup ? 'Create your account' : 'Welcome back'}</h1>
            <p className="mt-1 text-sm text-gray-500">{signup ? 'Sign up to send queries to admin' : 'Sign in to QueryDesk'}</p>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border bg-white p-6 shadow-sm">
          <button type="button" onClick={google} disabled={busy} className={`${btnLightCls} w-full gap-3`}>
            <GoogleIcon /> {signup ? 'Sign up with Google' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span className="h-px flex-1 bg-gray-200" /> OR <span className="h-px flex-1 bg-gray-200" />
          </div>

          <form onSubmit={submit} className="space-y-4">
            <Msg>{error}</Msg>
            {signup && (
              <Field label="Name">
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </Field>
            )}
            <Field label="Email">
              <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>
            <Field label="Password">
              <input
                type="password"
                className={inputCls}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={signup ? 'new-password' : 'current-password'}
              />
            </Field>
            <button className={`${btnCls} w-full`} disabled={busy}>
              {busy ? 'Please wait...' : signup ? 'Create account' : 'Sign in'}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-sm text-gray-500">
          {signup ? 'Already have an account?' : 'New here?'}{' '}
          <button onClick={() => { setSignup(!signup); setError(''); }} className="font-semibold text-blue-600 hover:underline">
            {signup ? 'Sign in' : 'Create an account'}
          </button>
        </p>

        <p className="mt-3 text-center text-xs text-gray-400">
          <Link href="/" className="hover:text-gray-600 hover:underline">
            Back to CSV Excel Studio
          </Link>
        </p>
      </div>
    </div>
  );
}

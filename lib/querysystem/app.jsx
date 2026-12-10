'use client';

// Everything shared lives here: auth, page wrapper + navbar, list view, small helpers.
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { ChevronDown, ChevronLeft, Home, Inbox, LogOut, Plus, Search } from 'lucide-react';
import { queryAuth, queryDb, queryFirebaseReady } from '@/lib/firebase';

export const ISSUE_CATEGORIES = ['ID Pass', 'Final Report', 'Sample Report', 'Fresh Session'];

/* ---------------- Auth ---------------- */

const AuthContext = createContext({ user: null, isAdmin: false, loading: true });
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [state, setState] = useState(() => ({
    user: null,
    isAdmin: false,
    loading: Boolean(queryAuth),
  }));

  useEffect(() => {
    if (!queryAuth) return;
    return onAuthStateChanged(queryAuth, async (user) => {
      if (!user) return setState({ user: null, isAdmin: false, loading: false });
      const token = await user.getIdTokenResult(true);
      const isAdmin = token.claims.admin === true || token.claims.role === 'admin';
      setState({ user, isAdmin, loading: false });
    });
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

/* ---------------- Data ---------------- */

// Live list of a collection. Admin gets everything, user gets only own docs.
// Sorted newest first on the client (no Firestore index needed).
export function useDocs(name) {
  const { user, isAdmin } = useAuth();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!queryDb || !user) return;
    const ref = collection(queryDb, name);
    const q = isAdmin ? ref : query(ref, where('userId', '==', user.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
        list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setDocs(list);
        setLoading(false);
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      }
    );
  }, [name, user, isAdmin]);

  return { docs, loading, error };
}

/* ---------------- Styles ---------------- */

export const inputCls =
  'block w-full h-11 rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm placeholder:text-gray-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20';
export const textareaCls =
  'block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base sm:text-sm placeholder:text-gray-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20';
export const btnCls =
  'inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60';
export const btnLightCls =
  'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 active:scale-[0.98]';

/* ---------------- Small helpers ---------------- */

export const fmtDate = (ts) =>
  ts?.seconds ? new Date(ts.seconds * 1000).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';

export function Badge({ status }) {
  const done = status === 'Done';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        done ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${done ? 'bg-green-500' : 'bg-amber-500'}`} />
      {status}
    </span>
  );
}

export function Field({ label, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

export function Msg({ children }) {
  if (!children) return null;
  return <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{children}</p>;
}

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-3 gap-2 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="col-span-2 whitespace-pre-wrap break-words text-gray-900">{value}</span>
    </div>
  );
}

// Same details view for user and admin.
export function QueryDetails({ item, type }) {
  const codes = Array.isArray(item.resumeCodes) ? item.resumeCodes.join('\n') : '';
  return (
    <div className="space-y-2">
      <Row label="Customer" value={item.customerName} />
      <Row label="Username" value={item.username} />
      <Row label="Password" value={item.password} />
      <Row label="Mobile" value={item.mobile} />
      <Row label="Email" value={item.email} />
      {type === 'order' ? (
        <>
          <Row label="Caller" value={item.callerName} />
          <Row label="Resume codes" value={codes} />
        </>
      ) : (
        <Row label="Category" value={item.issueCategory} />
      )}
      <Row label="Description" value={item.description} />
    </div>
  );
}

// Big clickable card used for the "2 options" screens.
export function OptionCard({ href, icon: Icon, title, text }) {
  return (
    <Link
      href={href}
      className="flex items-start gap-4 rounded-xl border bg-white p-5 shadow-sm transition hover:border-blue-600 hover:shadow-md active:scale-[0.99]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
        <Icon className="h-5 w-5" />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-gray-500">{text}</span>
      </span>
    </Link>
  );
}

// Order Bookings / Customer Queries switch.
export function Tabs({ value, onChange, counts }) {
  const items = [
    ['order', 'Order bookings'],
    ['customer', 'Customer queries'],
  ];
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-200/70 p-1">
      {items.map(([key, label]) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            value === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          {label}
          {counts && <span className="ml-1.5 text-gray-400">{counts[key]}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------------- List with search + filter + expandable cards ---------------- */

// renderExtra(item) draws the part under the details (admin reply box / user response).
export function Requests({ docs, loading, error, type, showUser, renderExtra }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [open, setOpen] = useState(null);

  const q = search.trim().toLowerCase();
  const count = (s) => docs.filter((d) => s === 'All' || d.status === s).length;
  const shown = docs.filter((d) => {
    if (status !== 'All' && d.status !== status) return false;
    if (!q) return true;
    return [d.customerName, d.username, d.mobile, d.email, d.callerName, d.issueCategory, d.description, d.userName]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Search name, mobile, username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {['All', 'Pending', 'Done'].map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                status === s ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 bg-white text-gray-600'
              }`}
            >
              {s} <span className="opacity-70">{count(s)}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <Msg>{error}</Msg>}
      {loading && <p className="py-8 text-center text-sm text-gray-500">Loading...</p>}
      {!loading && !error && shown.length === 0 && (
        <div className="rounded-xl border border-dashed bg-white py-12 text-center text-sm text-gray-500">
          {docs.length === 0 ? 'Nothing here yet.' : 'No results for this filter.'}
        </div>
      )}

      <div className="space-y-3">
        {shown.map((item) => {
          const isOpen = open === item.id;
          return (
            <div key={item.id} className="rounded-xl border bg-white shadow-sm">
              <button
                onClick={() => setOpen(isOpen ? null : item.id)}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{item.customerName}</span>
                  <span className="block truncate text-sm text-gray-500">
                    {item.mobile} · {type === 'order' ? item.callerName || 'Order booking' : item.issueCategory}
                  </span>
                  <span className="mt-0.5 block text-xs text-gray-400">
                    {showUser && `${item.userName} · `}
                    {fmtDate(item.createdAt)}
                  </span>
                </span>
                <Badge status={item.status} />
                <ChevronDown className={`h-4 w-4 shrink-0 text-gray-400 transition ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="space-y-4 border-t p-4">
                  <QueryDetails item={item} type={type} />
                  {renderExtra(item)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Page wrapper: guard + top bar + mobile bottom nav ---------------- */

const USER_NAV = [
  ['/querysystem/dashboard', 'Home', Home],
  ['/querysystem/dashboard/new', 'New query', Plus],
  ['/querysystem/dashboard/responses', 'Responses', Inbox],
];

// role: 'user' | 'admin'. back: optional link shown above the title.
export function Page({ role, title, back = undefined, children }) {
  const router = useRouter();
  const path = usePathname();
  const { user, isAdmin, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/querysystem/login');
    else if (role === 'admin' && !isAdmin) router.replace('/querysystem/dashboard');
    else if (role === 'user' && isAdmin) router.replace('/querysystem/admin');
  }, [loading, user, isAdmin, role, router]);

  if (!queryFirebaseReady) {
    return (
      <p className="p-8 text-sm text-red-700">
        Query System Firebase env variables are missing. Add them to .env.local and restart.
      </p>
    );
  }
  if (loading || !user || (role === 'admin') !== isAdmin) {
    return <p className="p-8 text-sm text-gray-500">Loading...</p>;
  }

  const active = (href) => (href === '/querysystem/dashboard' ? path === href : path.startsWith(href));
  const nav = role === 'user' ? USER_NAV : [];
  const initial = (user.displayName || user.email || '?')[0].toUpperCase();

  return (
    <div className="min-h-screen bg-gray-50 pb-24 md:pb-10">
      <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link
              href={role === 'admin' ? '/querysystem/admin' : '/querysystem/dashboard'}
              className="flex items-center gap-2 font-semibold"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm text-white">Q</span>
              <span>QueryDesk</span>
              {role === 'admin' && <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">Admin</span>}
            </Link>
            {/* desktop nav */}
            <nav className="hidden items-center gap-1 md:flex">
              {nav.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                    active(href) ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {label}
                </Link>
              ))}
              <Link
                href="/"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                CSV Studio
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 md:hidden"
            >
              CSV Studio
            </Link>
            <span className="hidden text-sm text-gray-500 sm:block">{user.displayName || user.email}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-700">
              {initial}
            </span>
            <button
              aria-label="Logout"
              title="Logout"
              onClick={() => queryAuth && signOut(queryAuth).then(() => router.replace('/querysystem/login'))}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
        {back && (
          <Link href={back} className="inline-flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-900">
            <ChevronLeft className="h-4 w-4" /> Back
          </Link>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {children}
      </main>

      {/* mobile bottom nav */}
      {nav.length > 0 && (
        <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          <div className="grid grid-cols-3">
            {nav.map(([href, label, Icon]) => (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${
                  active(href) ? 'text-blue-600' : 'text-gray-500'
                }`}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

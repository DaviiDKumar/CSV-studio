"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { LogOut, Menu, X } from "lucide-react";
import { auth } from "@/lib/firebase";
import Button from "@/components/Button";

const publicLinks = [
  { label: "Features", href: "#capabilities" },
  { label: "Workflow", href: "#workflow" },
];

const dashboardLinks = [
  { label: "Dashboard", href: "/dashboard", match: (p: string) => p === "/dashboard" },
  { label: "Converter", href: "/dashboard/converter", match: (p: string) => p.startsWith("/dashboard/converter") },
  { label: "Projects", href: "/dashboard/projects", match: (p: string) => p.startsWith("/dashboard/projects") },
  { label: "Downloads", href: "/dashboard/downloads", match: (p: string) => p.startsWith("/dashboard/downloads") },
];

export function BrandMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="2" y="2" width="6.5" height="6.5" rx="1.5" fill="#B9FF66" />
      <rect x="11.5" y="2" width="6.5" height="6.5" rx="1.5" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="2" y="11.5" width="6.5" height="6.5" rx="1.5" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="11.5" y="11.5" width="6.5" height="6.5" rx="1.5" stroke="#B9FF66" strokeWidth="1.5" />
    </svg>
  );
}

export default function Navbar({
  mode = "public",
  user: propUser,
}: {
  mode?: "public" | "dashboard";
  user?: User | null;
}) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(propUser ?? null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (mode === "dashboard") return;
    return onAuthStateChanged(auth, setAuthUser);
  }, [mode]);

  const activeUser = mode === "dashboard" ? propUser ?? null : authUser;
  const userLabel = activeUser?.displayName || activeUser?.email || "Account";

  const handleSignOut = async () => {
    setSigningOut(true);
    setMenuOpen(false);
    try {
      await signOut(auth);
      router.replace(mode === "dashboard" ? "/login" : "/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#3A3B45] bg-[#191A23]">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
      >
        <Link
          href={mode === "dashboard" ? "/dashboard" : "/"}
          className="flex shrink-0 items-center gap-2.5 text-white no-underline hover:opacity-90"
        >
          <BrandMark />
          <span className="text-lg font-bold tracking-[-0.02em] text-white">
            CSV Excel Studio
          </span>
        </Link>

        {/* Desktop links + right CTA */}
        <div className="hidden items-center gap-6 md:flex">
          <div className="flex items-center gap-1">
            {mode === "public" ? (
              <>
                {publicLinks.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#D1D5DB] no-underline transition-colors hover:bg-[#1F2029] hover:text-white"
                  >
                    {item.label}
                  </a>
                ))}
                <Link
                  href="/querysystem"
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#D1D5DB] no-underline transition-colors hover:bg-[#1F2029] hover:text-white"
                >
                  Query System
                </Link>
                {!activeUser && (
                  <Link
                    href="/login"
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#D1D5DB] no-underline transition-colors hover:bg-[#1F2029] hover:text-white"
                  >
                    Login
                  </Link>
                )}
              </>
            ) : (
              <>
                {dashboardLinks.map((item) => {
                  const active = item.match(pathname);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`rounded-lg px-3.5 py-1.5 text-sm font-medium no-underline transition-colors ${
                        active
                          ? "bg-[#B9FF66] font-semibold text-[#191A23]"
                          : "text-[#D1D5DB] hover:bg-[#1F2029] hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                <Link
                  href="/querysystem"
                  className="rounded-lg px-3.5 py-1.5 text-sm font-medium text-[#D1D5DB] no-underline transition-colors hover:bg-[#1F2029] hover:text-white"
                >
                  Query System
                </Link>
              </>
            )}
          </div>

          {mode === "public" ? (
            activeUser ? (
              <div className="flex items-center gap-2.5">
                <Button variant="ghost" size="sm" onClick={handleSignOut} loading={signingOut}>
                  <LogOut size={14} />
                  <span>Sign out</span>
                </Button>
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 items-center rounded-[10px] border border-white px-5 text-sm font-medium text-white no-underline transition-colors hover:border-[#B9FF66] hover:bg-[#B9FF66] hover:text-[#191A23]"
                >
                  Open Workspace
                </Link>
              </div>
            ) : (
              <Link
                href="/register"
                className="inline-flex h-10 items-center rounded-[10px] border border-white px-5 text-sm font-medium text-white no-underline transition-colors hover:border-[#B9FF66] hover:bg-[#B9FF66] hover:text-[#191A23]"
              >
                Get Started
              </Link>
            )
          ) : (
            <div className="flex items-center gap-3 border-l border-[#3A3B45] pl-4">
              <span
                className="max-w-[160px] truncate text-xs text-[#D1D5DB]"
                title={activeUser?.email ?? undefined}
              >
                {userLabel}
              </span>
              <Button variant="outline" size="sm" onClick={handleSignOut} loading={signingOut}>
                <LogOut size={14} />
                <span>Sign out</span>
              </Button>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#3A3B45] bg-[#1F2029] text-white hover:border-[#B9FF66] md:hidden"
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </nav>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="border-t border-[#3A3B45] bg-[#1F2029] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {mode === "public" ? (
              <>
                {publicLinks.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-[#D1D5DB] no-underline hover:bg-[#191A23] hover:text-white"
                  >
                    {item.label}
                  </a>
                ))}
                <Link
                  href="/querysystem"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#D1D5DB] no-underline hover:bg-[#191A23] hover:text-white"
                >
                  Query System
                </Link>
                {!activeUser && (
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-[#D1D5DB] no-underline hover:bg-[#191A23] hover:text-white"
                  >
                    Login
                  </Link>
                )}
              </>
            ) : (
              <>
                {dashboardLinks.map((item) => {
                  const active = item.match(pathname);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={`rounded-lg px-3 py-2 text-sm font-medium no-underline ${
                        active
                          ? "bg-[#B9FF66] font-semibold text-[#191A23]"
                          : "text-[#D1D5DB] hover:bg-[#191A23] hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                <Link
                  href="/querysystem"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#D1D5DB] no-underline hover:bg-[#191A23] hover:text-white"
                >
                  Query System
                </Link>
              </>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-[#3A3B45] pt-3">
            {mode === "public" ? (
              activeUser ? (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="flex h-10 items-center justify-center rounded-[10px] bg-[#B9FF66] px-4 text-sm font-semibold text-[#191A23] no-underline"
                  >
                    Open Workspace
                  </Link>
                  <Button variant="outline" size="md" onClick={handleSignOut} loading={signingOut} className="w-full">
                    Sign out
                  </Button>
                </>
              ) : (
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-10 items-center justify-center rounded-[10px] border border-white px-4 text-sm font-medium text-white no-underline hover:bg-[#B9FF66] hover:text-[#191A23]"
                >
                  Get Started
                </Link>
              )
            ) : (
              <>
                <p className="truncate px-1 text-xs text-[#D1D5DB]">{userLabel}</p>
                <Button variant="outline" size="md" onClick={handleSignOut} loading={signingOut} className="w-full">
                  <LogOut size={14} />
                  <span>Sign out</span>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

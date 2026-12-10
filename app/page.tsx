"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { ArrowUpRight } from "lucide-react";
import { auth } from "@/lib/firebase";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Card from "@/components/Card";

const supportedFormats = ["CSV", "TSV", "TXT", "XLSX", "UTF-16", "BULK MERGE"];

const capabilityCards = [
  {
    variant: "dark" as const,
    titleLine1: "Smart Merge &",
    titleLine2: "Column Mapping",
    description:
      "Combine multiple CSV, TSV, and TXT files in sequence while aligning mismatched column headers automatically.",
    diagram: "merge",
  },
  {
    variant: "light" as const,
    titleLine1: "Deduplication &",
    titleLine2: "Data Cleaning",
    description:
      "Trim spaces, drop blank lines, strip Meta lead prefixes, and remove duplicate records by email, phone, or full row.",
    diagram: "clean",
  },
  {
    variant: "light" as const,
    titleLine1: "Dataset Splitting &",
    titleLine2: "Row Shuffle",
    description:
      "Split merged tables evenly across 1 to 200 files with deterministic seeded shuffling when randomized batches are needed.",
    diagram: "split",
  },
  {
    variant: "dark" as const,
    titleLine1: "Multi-Format Excel",
    titleLine2: "& CSV Export",
    description:
      "Generate clean .xlsx workbooks and UTF-8 BOM .csv outputs with exact string formatting so phone numbers stay intact.",
    diagram: "export",
  },
];

const workflowSteps = [
  {
    title: "1. Upload & Map",
    detail:
      "Drop comma, tab, semicolon, or UTF-16 Meta exports up to 40 MB per file, or reuse datasets from Old Projects, then choose columns to keep.",
  },
  {
    title: "2. Clean & Transform",
    detail:
      "Set append order, toggle smart header matching, apply whitespace/prefix cleanup, configure deduplication keys, and preview sample output.",
  },
  {
    title: "3. Export & Download",
    detail:
      "Split rows into 1–200 balanced Excel or CSV files, inspect output previews, and download files individually or all at once.",
  },
];

function HeroVectorGraphic() {
  return (
    <svg
      viewBox="0 0 460 360"
      fill="none"
      aria-hidden="true"
      className="mx-auto w-full max-w-[440px]"
    >
      {/* Background Orbit Ring */}
      <ellipse
        cx="230"
        cy="185"
        rx="185"
        ry="115"
        transform="rotate(-14 230 185)"
        stroke="#3A3B45"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />
      <circle cx="72" cy="116" r="10" fill="#B9FF66" stroke="#191A23" strokeWidth="2" />
      <circle cx="388" cy="258" r="14" fill="#1F2029" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M385 88L392 104L408 111L392 118L385 134L378 118L362 111L378 104L385 88Z" fill="#B9FF66" />

      {/* Input Raw CSV Stack (Top-Left) */}
      <rect x="44" y="48" width="150" height="104" rx="14" fill="#1F2029" stroke="#FFFFFF" strokeWidth="2" />
      <rect x="58" y="64" width="54" height="16" rx="4" fill="#B9FF66" />
      <rect x="64" y="69" width="42" height="6" rx="2" fill="#191A23" />
      <rect x="58" y="92" width="122" height="8" rx="4" fill="#3A3B45" />
      <rect x="58" y="108" width="96" height="8" rx="4" fill="#3A3B45" />
      <rect x="58" y="124" width="110" height="8" rx="4" fill="#3A3B45" />

      {/* Connector Flow Arrow */}
      <path
        d="M206 112C236 112 246 154 246 172"
        stroke="#B9FF66"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M239 166L246 176L253 166" stroke="#B9FF66" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Clean Output Workbook Card (Center-Right) */}
      <rect x="150" y="148" width="246" height="164" rx="18" fill="#F3F3F3" stroke="#191A23" strokeWidth="2.5" />
      <rect x="150" y="148" width="246" height="38" rx="18" fill="#191A23" />
      <rect x="150" y="172" width="246" height="14" fill="#191A23" />
      <circle cx="172" cy="167" r="4.5" fill="#B9FF66" />
      <circle cx="187" cy="167" r="4.5" fill="#FFFFFF" />
      <rect x="272" y="161" width="104" height="12" rx="6" fill="#B9FF66" />

      {/* Clean Output Table Rows */}
      <rect x="170" y="202" width="58" height="12" rx="4" fill="#191A23" />
      <rect x="238" y="202" width="76" height="12" rx="4" fill="#191A23" />
      <rect x="324" y="202" width="52" height="12" rx="4" fill="#B9FF66" stroke="#191A23" strokeWidth="1.2" />

      <rect x="170" y="226" width="58" height="10" rx="3" fill="#CBD5E1" />
      <rect x="238" y="226" width="76" height="10" rx="3" fill="#CBD5E1" />
      <rect x="324" y="226" width="52" height="10" rx="3" fill="#94A3B8" />

      <rect x="170" y="248" width="58" height="10" rx="3" fill="#CBD5E1" />
      <rect x="238" y="248" width="76" height="10" rx="3" fill="#CBD5E1" />
      <rect x="324" y="248" width="52" height="10" rx="3" fill="#94A3B8" />

      <rect x="170" y="270" width="58" height="10" rx="3" fill="#CBD5E1" />
      <rect x="238" y="270" width="76" height="10" rx="3" fill="#CBD5E1" />
      <rect x="324" y="270" width="52" height="10" rx="3" fill="#B9FF66" stroke="#191A23" strokeWidth="1" />

      {/* Bottom Accent Pill */}
      <rect x="70" y="232" width="112" height="40" rx="12" fill="#B9FF66" stroke="#191A23" strokeWidth="2" />
      <path d="M90 252L98 260L114 244" stroke="#191A23" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="124" y="248" width="42" height="8" rx="4" fill="#191A23" />
    </svg>
  );
}

function CardMiniIllustration({ type, dark }: { type: string; dark: boolean }) {
  const stroke = dark ? "#FFFFFF" : "#191A23";
  const muted = dark ? "#3A3B45" : "#D4D4D8";
  return (
    <svg width="92" height="72" viewBox="0 0 92 72" fill="none" aria-hidden="true" className="shrink-0">
      {type === "merge" && (
        <>
          <rect x="6" y="10" width="34" height="22" rx="5" stroke={stroke} strokeWidth="1.6" />
          <rect x="6" y="40" width="34" height="22" rx="5" stroke={stroke} strokeWidth="1.6" />
          <path d="M40 21H52V36M40 51H52V36M52 36H60" stroke="#B9FF66" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="60" y="20" width="26" height="32" rx="6" fill="#B9FF66" stroke="#191A23" strokeWidth="1.5" />
        </>
      )}
      {type === "clean" && (
        <>
          <rect x="10" y="12" width="72" height="48" rx="8" fill={muted} stroke={stroke} strokeWidth="1.6" />
          <rect x="20" y="24" width="32" height="6" rx="3" fill={stroke} />
          <rect x="20" y="36" width="44" height="6" rx="3" fill={stroke} />
          <circle cx="68" cy="22" r="10" fill="#B9FF66" stroke="#191A23" strokeWidth="1.5" />
          <path d="M64 22L67 25L73 19" stroke="#191A23" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {type === "split" && (
        <>
          <rect x="6" y="20" width="26" height="32" rx="6" stroke={stroke} strokeWidth="1.6" />
          <path d="M32 36H44M44 36L56 18M44 36L56 36M44 36L56 54" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <rect x="58" y="10" width="26" height="14" rx="4" fill="#B9FF66" stroke="#191A23" strokeWidth="1.4" />
          <rect x="58" y="29" width="26" height="14" rx="4" fill={muted} stroke={stroke} strokeWidth="1.4" />
          <rect x="58" y="48" width="26" height="14" rx="4" fill="#B9FF66" stroke="#191A23" strokeWidth="1.4" />
        </>
      )}
      {type === "export" && (
        <>
          <rect x="14" y="10" width="44" height="52" rx="8" stroke={stroke} strokeWidth="1.6" />
          <rect x="22" y="22" width="28" height="6" rx="3" fill={muted} />
          <rect x="22" y="34" width="22" height="6" rx="3" fill={muted} />
          <rect x="44" y="34" width="36" height="24" rx="6" fill="#B9FF66" stroke="#191A23" strokeWidth="1.5" />
          <path d="M62 40V50M62 50L58 46M62 50L66 46" stroke="#191A23" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const primaryHref = user ? "/dashboard/converter" : "/register";

  return (
    <div className="flex min-h-screen flex-col bg-[#191A23] text-white">
      <Navbar mode="public" />

      <main className="flex-1">
        {/* 1. Hero Section (2-Column) */}
        <section id="overview" className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pt-16 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div>
              <h1 className="text-4xl font-bold tracking-[-0.03em] text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                Clean, merge &amp; convert CSV files in seconds
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-[#D1D5DB]">
                Upload CSV, TSV, or TXT exports, align mismatched headers, remove duplicates,
                and split clean datasets into structured Excel (.xlsx) or CSV workbooks.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href={primaryHref}
                  className="inline-flex h-12 items-center gap-2 rounded-[12px] bg-white px-6 text-sm font-semibold text-[#191A23] no-underline transition-colors hover:bg-[#B9FF66]"
                >
                  <span>Start Converting</span>
                </Link>
                {!user && (
                  <Link
                    href="/login"
                    className="inline-flex h-12 items-center rounded-[12px] border border-white px-6 text-sm font-medium text-white no-underline transition-colors hover:border-[#B9FF66] hover:text-[#B9FF66]"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </div>

            <div>
              <HeroVectorGraphic />
            </div>
          </div>

          {/* 2. Supported Formats Strip */}
          <div className="mt-14 border-y border-[#3A3B45] py-6">
            <div className="flex flex-wrap items-center justify-between gap-6">
              {supportedFormats.map((fmt) => (
                <span
                  key={fmt}
                  className="font-mono-data text-sm font-semibold tracking-wider text-[#9CA3AF]"
                >
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Core Capabilities Section (2x2 Alternating Card Grid) */}
        <section id="capabilities" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <span className="inline-flex w-fit rounded-[6px] bg-[#B9FF66] px-3 py-1 text-xl font-bold tracking-[-0.02em] text-[#191A23]">
              Capabilities
            </span>
            <p className="max-w-lg text-sm leading-6 text-[#D1D5DB]">
              Deterministic spreadsheet processing designed to keep your source datasets intact and outputs reproducible.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {capabilityCards.map((item) => {
              const isDark = item.variant === "dark";
              return (
                <Card
                  key={item.titleLine1}
                  variant={item.variant}
                  className="flex flex-col justify-between p-7 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <span
                        className={`inline-block rounded-[6px] px-2.5 py-0.5 text-lg font-bold tracking-[-0.01em] ${
                          isDark
                            ? "bg-[#B9FF66] text-[#191A23]"
                            : "bg-[#B9FF66] text-[#191A23]"
                        }`}
                      >
                        {item.titleLine1}
                      </span>
                      <br />
                      <span
                        className={`inline-block rounded-[6px] px-2.5 py-0.5 text-lg font-bold tracking-[-0.01em] ${
                          isDark
                            ? "bg-[#B9FF66] text-[#191A23]"
                            : "bg-white text-[#191A23]"
                        }`}
                      >
                        {item.titleLine2}
                      </span>
                    </div>

                    <CardMiniIllustration type={item.diagram} dark={isDark} />
                  </div>

                  <p
                    className={`mt-5 text-sm leading-6 ${
                      isDark ? "text-[#D1D5DB]" : "text-[#374151]"
                    }`}
                  >
                    {item.description}
                  </p>

                  <div className="mt-6">
                    <Link
                      href={primaryHref}
                      className={`inline-flex items-center gap-2.5 text-sm font-medium no-underline ${
                        isDark ? "text-white hover:text-[#B9FF66]" : "text-[#191A23] hover:opacity-80"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full ${
                          isDark
                            ? "bg-[#B9FF66] text-[#191A23]"
                            : "bg-[#191A23] text-[#B9FF66]"
                        }`}
                      >
                        <ArrowUpRight size={16} />
                      </span>
                      <span>Try in Converter</span>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* 4. Full-Width Light Callout Banner */}
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <Card variant="light" className="grid items-center gap-8 p-8 sm:p-10 md:grid-cols-[1.3fr_0.7fr]">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#191A23] sm:text-3xl">
                Ready to process your datasets?
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-6 text-[#374151]">
                Upload files directly into the workspace or combine previously saved projects into clean, split Excel or CSV exports.
              </p>
              <div className="mt-6">
                <Link
                  href={user ? "/dashboard" : "/register"}
                  className="inline-flex h-11 items-center rounded-[10px] bg-[#191A23] px-6 text-sm font-semibold text-white no-underline transition-colors hover:bg-[#2a2b38]"
                >
                  Open Workspace
                </Link>
              </div>
            </div>

            <div className="flex justify-center md:justify-end">
              <svg width="160" height="120" viewBox="0 0 160 120" fill="none" aria-hidden="true">
                <circle cx="80" cy="60" r="46" stroke="#191A23" strokeWidth="1.5" strokeDasharray="5 5" />
                <path
                  d="M80 18L88 50L120 58L88 66L80 98L72 66L40 58L72 50L80 18Z"
                  fill="#B9FF66"
                  stroke="#191A23"
                  strokeWidth="2"
                />
                <circle cx="132" cy="28" r="8" fill="#191A23" />
                <circle cx="28" cy="90" r="6" fill="#B9FF66" stroke="#191A23" strokeWidth="1.5" />
              </svg>
            </div>
          </Card>
        </section>

        {/* 5. Workflow Steps Strip */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <span className="inline-flex w-fit rounded-[6px] bg-[#B9FF66] px-3 py-1 text-xl font-bold tracking-[-0.02em] text-[#191A23]">
              How it works
            </span>
            <p className="max-w-lg text-sm leading-6 text-[#D1D5DB]">
              A three-step pipeline built for speed, repeatability, and clean spreadsheet output.
            </p>
          </div>

          <Card variant="light" className="mt-8 overflow-hidden p-0">
            <div className="grid divide-y divide-[#191A23]/20 md:grid-cols-3 md:divide-x md:divide-y-0">
              {workflowSteps.map((step) => (
                <div key={step.title} className="flex flex-col justify-between p-7 sm:p-8">
                  <div>
                    <h3 className="text-lg font-bold text-[#191A23]">{step.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-[#374151]">{step.detail}</p>
                  </div>
                  <div className="mt-6">
                    <Link
                      href={primaryHref}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#B9FF66] px-3 py-1.5 text-xs font-semibold text-[#191A23] no-underline hover:bg-[#c8ff85]"
                    >
                      <span>Start step</span>
                      <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </section>
      </main>

      <Footer />
    </div>
  );
}

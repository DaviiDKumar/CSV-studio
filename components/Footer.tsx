import Link from "next/link";
import { BrandMark } from "@/components/Navbar";

export default function Footer({ compact = false }: { compact?: boolean }) {
  return (
    <footer className="border-t border-[#3A3B45] bg-[#191A23] text-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {!compact && (
          <div className="flex flex-col gap-6 border-b border-[#3A3B45] pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <BrandMark />
              <span className="text-base font-bold tracking-[-0.02em]">CSV Excel Studio</span>
            </div>

            <div className="flex flex-wrap gap-6 text-sm text-[#D1D5DB]">
              <a href="#overview" className="no-underline hover:text-[#B9FF66]">
                Overview
              </a>
              <a href="#capabilities" className="no-underline hover:text-[#B9FF66]">
                Capabilities
              </a>
              <a href="#workflow" className="no-underline hover:text-[#B9FF66]">
                Workflow
              </a>
              <Link href="/login" className="no-underline hover:text-[#B9FF66]">
                Login
              </Link>
            </div>
          </div>
        )}

        <div
          className={`flex flex-wrap items-center justify-between gap-4 text-xs text-[#D1D5DB] ${
            compact ? "" : "pt-6"
          }`}
        >
          <span>© {new Date().getFullYear()} CSV Excel Studio</span>
          <span>CSV, TSV &amp; TXT processing to Excel (.xlsx) and CSV</span>
        </div>
      </div>
    </footer>
  );
}

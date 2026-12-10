"use client";

import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Button from "@/components/Button";
import Card from "@/components/Card";

export default function DashboardPage() {
  const router = useRouter();

  return (
    <div className="mx-auto max-w-4xl space-y-8 py-4">
      <div>
        <span className="inline-block rounded-[6px] bg-[#B9FF66] px-2.5 py-0.5 text-xs font-bold text-[#191A23]">
          Dashboard
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-white">
          Workspace
        </h1>
        <p className="mt-1.5 text-sm text-[#D1D5DB]">
          Start a new spreadsheet conversion or manage your previously saved datasets.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {/* Card 1: Light #F3F3F3 Card */}
        <Card variant="light" className="flex flex-col justify-between p-7">
          <div>
            <span className="inline-block rounded-[6px] bg-[#B9FF66] px-2.5 py-1 text-lg font-bold tracking-[-0.01em] text-[#191A23]">
              New Conversion
            </span>
            <p className="mt-4 text-sm leading-6 text-[#374151]">
              Upload CSV, TSV, or TXT files, align headers, remove duplicates, shuffle rows,
              and split into Excel or CSV outputs.
            </p>
          </div>
          <div className="mt-7">
            <Button variant="secondary" size="lg" onClick={() => router.push("/dashboard/converter")}>
              <span>Start Conversion</span>
              <ArrowRight size={15} />
            </Button>
          </div>
        </Card>

        {/* Card 2: Dark #1F2029 Card with #B9FF66 highlight */}
        <Card variant="dark" className="flex flex-col justify-between border-white p-7">
          <div>
            <span className="inline-block rounded-[6px] bg-[#B9FF66] px-2.5 py-1 text-lg font-bold tracking-[-0.01em] text-[#191A23]">
              Old Projects
            </span>
            <p className="mt-4 text-sm leading-6 text-[#D1D5DB]">
              Browse saved datasets, preview rows, rename or delete files, and select
              multiple projects to send into the converter.
            </p>
          </div>
          <div className="mt-7">
            <Button variant="lime" size="lg" onClick={() => router.push("/dashboard/projects")}>
              <span>View Projects</span>
              <ArrowRight size={15} />
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

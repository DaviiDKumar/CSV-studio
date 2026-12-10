import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const sans = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: {
    default: "CSV Excel Studio",
    template: "%s | CSV Excel Studio",
  },
  description:
    "Clean, merge, deduplicate, and convert CSV, TSV, and TXT files into structured Excel or CSV workbooks.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-[#191A23] text-white">
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#1F2029",
              border: "1px solid #3A3B45",
              color: "#FFFFFF",
              fontSize: "13px",
              boxShadow: "0 5px 0 #000000",
            },
          }}
        />
      </body>
    </html>
  );
}

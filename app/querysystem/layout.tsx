import type { Metadata } from "next";
import { AuthProvider } from "@/lib/querysystem/app";
import "./querysystem.css";

export const metadata: Metadata = {
  title: {
    absolute: "QueryDesk",
  },
  description: "Order bookings and customer queries",
};

export default function QuerySystemLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="querysystem-root min-h-screen bg-gray-50 text-gray-900 antialiased">
      <AuthProvider>{children}</AuthProvider>
    </div>
  );
}

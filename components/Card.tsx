import type { ReactNode } from "react";

export type CardVariant = "dark" | "light" | "outline";

const variantClasses: Record<CardVariant, string> = {
  dark: "bg-[#1F2029] text-white border border-[#3A3B45] neo-shadow",
  light: "bg-[#F3F3F3] text-[#191A23] border border-[#191A23] neo-shadow",
  outline: "bg-[#191A23] text-white border border-white neo-shadow",
};

export default function Card({
  variant = "dark",
  children,
  className = "",
}: {
  variant?: CardVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl ${variantClasses[variant]} ${className}`}>
      {children}
    </div>
  );
}

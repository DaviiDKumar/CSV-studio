"use client";

import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant =
  | "primary"
  | "lime"
  | "secondary"
  | "outline"
  | "outline-dark"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-xs",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-6 text-sm",
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-white text-[#191A23] border border-white hover:bg-[#B9FF66] hover:border-[#B9FF66]",
  lime:
    "bg-[#B9FF66] text-[#191A23] border border-[#191A23] font-semibold hover:bg-[#c8ff85]",
  secondary:
    "bg-[#191A23] text-white border border-[#191A23] hover:bg-[#2a2b38]",
  outline:
    "bg-transparent text-white border border-white hover:bg-[#B9FF66] hover:text-[#191A23] hover:border-[#B9FF66]",
  "outline-dark":
    "bg-transparent text-[#191A23] border border-[#191A23] hover:bg-[#191A23] hover:text-white",
  ghost:
    "bg-transparent text-[#D1D5DB] border border-transparent hover:bg-[#1F2029] hover:text-white",
  danger:
    "bg-[#3B181C] text-[#FCA5A5] border border-[#EF4444]/60 hover:bg-[#4F1D22] hover:text-white",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

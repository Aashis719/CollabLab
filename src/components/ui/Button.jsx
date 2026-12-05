"use client";

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const VARIANT_CLASSES = {
  primary:
    "bg-[#7F5AF0] text-white hover:bg-[#6B46E5] border border-transparent shadow-xs",
  secondary:
    "bg-[#F8F9FC] text-[#191B23] hover:bg-[#E9E5FF] hover:text-[#6B46E5] border border-[#E8E9EF]",
  outline:
    "bg-white text-[#191B23] hover:bg-[#F8F9FC] border border-[#E8E9EF]",
  ghost:
    "bg-transparent text-[#717784] hover:text-[#191B23] hover:bg-[#F8F9FC] border border-transparent",
  danger:
    "bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-transparent shadow-xs",
};

const SIZE_CLASSES = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-lg gap-2",
  lg: "h-11 px-5 text-sm rounded-lg gap-2",
};

export default function Button({
  children,
  type = "button",
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed",
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

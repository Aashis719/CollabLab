import { cn } from "@/lib/utils/cn";

const BADGE_VARIANTS = {
  neutral: "bg-[#F8F9FC] text-[#717784] border-[#E8E9EF]",
  primary: "bg-[#E9E5FF] text-[#6B46E5] border-[#7F5AF0]/20",
  success: "bg-[#DCFCE7] text-[#15803D] border-[#16A34A]/20",
  warning: "bg-[#FEF3C7] text-[#B45309] border-[#D97706]/20",
  danger: "bg-[#FEE2E2] text-[#B91C1C] border-[#DC2626]/20",
};

export default function Badge({
  children,
  variant = "neutral",
  className = "",
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-medium",
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

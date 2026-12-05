import { cn } from "@/lib/utils/cn";

const SIZE_MAP = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
};

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Avatar({ src, name, size = "md", className = "" }) {
  const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;

  if (src) {
    return (
      <img
        src={src}
        alt={name || "User avatar"}
        className={cn(
          "rounded-full border border-[#E8E9EF] object-cover shrink-0",
          sizeClass,
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={name || "User avatar"}
      className={cn(
        "flex items-center justify-center rounded-full bg-[#E9E5FF] font-semibold text-[#6B46E5] border border-[#7F5AF0]/20 shrink-0",
        sizeClass,
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}

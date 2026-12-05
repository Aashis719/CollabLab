import { cn } from "@/lib/utils/cn";

export default function Card({ children, className = "", padding = true }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[#E8E9EF] bg-white shadow-2xs",
        padding && "p-6",
        className
      )}
    >
      {children}
    </div>
  );
}

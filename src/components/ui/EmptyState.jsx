import { cn } from "@/lib/utils/cn";

export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E8E9EF] bg-[#F8F9FC] px-6 py-12 text-center",
        className
      )}
    >
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-[#E9E5FF] text-[#7F5AF0]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#191B23]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-[#717784]">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

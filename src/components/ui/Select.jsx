import { useId } from "react";
import { cn } from "@/lib/utils/cn";

export default function Select({
  label,
  error,
  hint,
  id,
  options = [],
  children,
  className = "",
  selectClassName = "",
  required = false,
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const errorId = `${selectId}-error`;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-sm font-medium text-[#191B23]"
        >
          {label}
          {required && <span className="text-[#DC2626] ml-0.5">*</span>}
        </label>
      )}
      <select
        id={selectId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          "h-10 w-full rounded-lg border bg-white px-3 text-sm text-[#191B23] transition-colors",
          error
            ? "border-[#DC2626] focus:border-[#DC2626]"
            : "border-[#E8E9EF] hover:border-[#717784]/50 focus:border-[#7F5AF0]",
          "disabled:bg-[#F8F9FC] disabled:text-[#717784] disabled:cursor-not-allowed",
          selectClassName
        )}
        {...props}
      >
        {children ||
          options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
      </select>
      {error ? (
        <p id={errorId} className="text-xs text-[#DC2626]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[#717784]">{hint}</p>
      ) : null}
    </div>
  );
}

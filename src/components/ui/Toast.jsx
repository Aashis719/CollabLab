"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const ToastContext = createContext(null);

const TYPE_STYLES = {
  success: "border-[#16A34A]/30 bg-white text-[#191B23]",
  error: "border-[#DC2626]/30 bg-white text-[#191B23]",
  info: "border-[#7F5AF0]/30 bg-white text-[#191B23]",
};

const TYPE_ICONS = {
  success: { Icon: CheckCircle2, color: "text-[#16A34A]" },
  error: { Icon: AlertCircle, color: "text-[#DC2626]" },
  info: { Icon: Info, color: "text-[#7F5AF0]" },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, type = "info", duration = 4000 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { id, title, description, type }]);

      if (duration > 0) {
        setTimeout(() => {
          dismiss(id);
        }, duration);
      }

      return id;
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      showToast,
      dismiss,
      success: (title, description) =>
        showToast({ title, description, type: "success" }),
      error: (title, description) =>
        showToast({ title, description, type: "error" }),
      info: (title, description) =>
        showToast({ title, description, type: "info" }),
    }),
    [showToast, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => {
          const { Icon, color } = TYPE_ICONS[toast.type] || TYPE_ICONS.info;
          return (
            <div
              key={toast.id}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-md",
                TYPE_STYLES[toast.type] || TYPE_STYLES.info
              )}
            >
              <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", color)} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#191B23]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#717784]">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return ctx;
}

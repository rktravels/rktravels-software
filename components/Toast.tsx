"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export interface ToastFeedback {
  type: "success" | "error" | "info" | string;
  message: string;
}

interface ToastProps {
  feedback: ToastFeedback | null | undefined;
  onClose: () => void;
  autoHideMs?: number;
}

const emptySubscribe = () => () => {};

export function Toast({ feedback, onClose, autoHideMs = 4500 }: ToastProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!feedback || !autoHideMs) return;
    const timer = setTimeout(() => {
      onCloseRef.current();
    }, autoHideMs);
    return () => clearTimeout(timer);
  }, [feedback, autoHideMs]);

  if (!isClient || !feedback) return null;

  const isSuccess = feedback.type === "success";
  const isInfo = feedback.type === "info";

  const content = (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 left-4 sm:left-auto z-[9999] sm:max-w-md pointer-events-none flex justify-end print:hidden"
    >
      <div
        className={`pointer-events-auto w-full sm:w-auto min-w-[260px] max-w-md flex items-start gap-2.5 px-3.5 py-2.5 rounded-[6px] border shadow-lg backdrop-blur-xs text-xs animate-in fade-in slide-in-from-top-2 duration-150 ${
          isSuccess
            ? "bg-emerald-50/95 border-emerald-300 text-emerald-900"
            : isInfo
            ? "bg-amber-50/95 border-amber-300 text-amber-900"
            : "bg-rose-50/95 border-rose-300 text-rose-900"
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        ) : isInfo ? (
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        )}

        <span className="flex-1 leading-snug text-xs">{feedback.message}</span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close notification"
          className="p-0.5 rounded hover:bg-black/5 text-current opacity-60 hover:opacity-100 transition cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

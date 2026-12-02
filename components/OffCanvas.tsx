"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

interface OffCanvasProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  contentClassName?: string;
  size?: "md" | "lg" | "xl" | "2xl" | "3xl";
  widthClassName?: string;
  zIndexClassName?: string;
}

export function OffCanvas({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  contentClassName,
  size = "md",
  widthClassName,
  zIndexClassName = "z-50",
}: OffCanvasProps) {
  // Prevent body scroll when open; restore only when no other OffCanvas remains open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      const remaining = document.querySelectorAll('[data-offcanvas-open="true"]');
      if (remaining.length === 0) {
        document.body.style.overflow = "";
      }
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      data-offcanvas-open="true"
      className={`fixed inset-0 ${zIndexClassName} overflow-hidden`}
    >
      {/* Dimmed backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over panel on the right side */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div
          className={`w-screen ${
            widthClassName ||
            (size === "3xl"
              ? "max-w-4xl sm:max-w-5xl"
              : size === "2xl"
              ? "max-w-3xl sm:max-w-4xl lg:max-w-[56rem]"
              : size === "xl"
              ? "max-w-xl sm:max-w-2xl"
              : size === "lg"
              ? "max-w-lg"
              : "max-w-md")
          } bg-white border-l border-slate-200 shadow-2xl flex flex-col transform transition-transform duration-200 ease-in-out`}
        >
          {/* Header */}
          <div className="pt-6 pb-4 px-6 border-b border-slate-100 flex items-start justify-between shrink-0 bg-slate-50/70 gap-3">
            <div className="flex-1 pr-2">
              <h3 className="text-xs sm:text-sm font-medium text-slate-900 leading-snug">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-slate-400 font-normal mt-1 leading-relaxed">
                  {subtitle}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="h-[34px] max-h-[34px] w-[34px] shrink-0 flex items-center justify-center rounded-[6px] text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer -mt-0.5"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className={`flex-1 overflow-y-auto p-6 ${contentClassName || ""}`}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

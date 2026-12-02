"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { Clock, Check, X, RotateCcw } from "lucide-react";

interface CustomTimePickerProps {
  value: string; // "HH:mm" (24-hour format, e.g., "14:30")
  onChange: (time: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  align?: "left" | "right" | "auto";
}

const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1); // 1 to 12
const MINUTES = [
  "00",
  "05",
  "10",
  "15",
  "20",
  "25",
  "30",
  "35",
  "40",
  "45",
  "50",
  "55",
];

export function CustomTimePicker({
  value,
  onChange,
  placeholder = "Select time...",
  disabled = false,
  className = "",
  id,
  align = "auto",
}: CustomTimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuCoords, setMenuCoords] = useState<{
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);

  // Parse current value into 12-hour components
  const parsedTime = useMemo(() => {
    if (!value) return { hour12: 9, minute: "00", period: "AM" as "AM" | "PM" };
    const [hStr, mStr] = value.split(":");
    let h = parseInt(hStr || "9", 10);
    const m = (mStr || "00").padStart(2, "0");
    const period: "AM" | "PM" = h >= 12 ? "PM" : "AM";
    if (h === 0) h = 12;
    else if (h > 12) h -= 12;
    return { hour12: h, minute: m, period };
  }, [value]);

  const [selectedHour, setSelectedHour] = useState(parsedTime.hour12);
  const [selectedMinute, setSelectedMinute] = useState(parsedTime.minute);
  const [selectedPeriod, setSelectedPeriod] = useState<"AM" | "PM">(
    parsedTime.period
  );

  // Sync internal state when external value changes
  useEffect(() => {
    setSelectedHour(parsedTime.hour12);
    setSelectedMinute(parsedTime.minute);
    setSelectedPeriod(parsedTime.period);
  }, [parsedTime]);

  // Click outside listener (ignore clicks inside trigger or portal menu)
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const updateMenuPosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popoverWidth = Math.min(256, vw - margin * 2);

    let preferredLeft = align === "right" ? rect.right - popoverWidth : rect.left;
    if (align === "auto" && rect.left + popoverWidth > vw - margin) {
      preferredLeft = rect.right - popoverWidth;
    }
    const left = Math.min(Math.max(margin, preferredLeft), vw - popoverWidth - margin);

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUpward = spaceBelow < 280 && spaceAbove > spaceBelow;

    if (openUpward) {
      setMenuCoords({ left, bottom: vh - rect.top + 4 });
    } else {
      setMenuCoords({ left, top: rect.bottom + 4 });
    }
  }, [align]);

  useEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
    const handleReposition = () => updateMenuPosition();
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen, updateMenuPosition]);

  // Format 12-hour values back into "HH:mm" 24-hour string
  const commitTime = (h12: number, min: string, period: "AM" | "PM") => {
    let h24 = h12;
    if (period === "AM" && h24 === 12) h24 = 0;
    else if (period === "PM" && h24 < 12) h24 += 12;
    const timeStr = `${String(h24).padStart(2, "0")}:${min}`;
    onChange(timeStr);
  };

  // Formatted display for trigger button
  const displayLabel = useMemo(() => {
    if (!value) return "";
    const hStr = String(parsedTime.hour12).padStart(2, "0");
    return `${hStr}:${parsedTime.minute} ${parsedTime.period}`;
  }, [value, parsedTime]);

  const handleSelectHour = (h: number) => {
    setSelectedHour(h);
    commitTime(h, selectedMinute, selectedPeriod);
  };

  const handleSelectMinute = (m: string) => {
    setSelectedMinute(m);
    commitTime(selectedHour, m, selectedPeriod);
  };

  const handleSelectPeriod = (period: "AM" | "PM") => {
    setSelectedPeriod(period);
    commitTime(selectedHour, selectedMinute, period);
  };

  const handleSetNow = () => {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    onChange(`${h}:${m}`);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full text-xs font-normal ${className}`}
      id={id}
    >
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border rounded-[6px] flex items-center justify-between gap-1.5 transition text-left cursor-pointer focus:outline-none ${
          disabled
            ? "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed"
            : isOpen
            ? "border-[#f16623] ring-1 ring-[#f16623]/20 text-slate-900"
            : "border-slate-200 text-slate-800 hover:border-slate-300"
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <Clock
            className={`w-3.5 h-3.5 shrink-0 ${
              isOpen ? "text-[#f16623]" : "text-slate-400"
            }`}
          />
          {value ? (
            <span className="font-mono font-medium text-slate-900">
              {displayLabel}
            </span>
          ) : (
            <span className="text-slate-400 font-normal">{placeholder}</span>
          )}
        </div>

        {value && !disabled && (
          <span
            onClick={handleClear}
            title="Clear time"
            className="p-0.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-3 h-3" />
          </span>
        )}
      </button>

      {/* Popover Card (Portaled on top of everything) */}
      {typeof document !== "undefined" &&
        isOpen &&
        menuCoords &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              left: `${menuCoords.left}px`,
              ...(menuCoords.top !== undefined
                ? { top: `${menuCoords.top}px` }
                : { bottom: `${menuCoords.bottom}px` }),
              zIndex: 999999,
            }}
            className="w-64 max-w-[calc(100vw-16px)] bg-white border border-slate-200 rounded-[8px] shadow-2xl p-3 text-xs font-normal"
          >
          {/* AM / PM Toggle Banner */}
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              SELECT TIME
            </span>

            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-[5px]">
              {(["AM", "PM"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSelectPeriod(p)}
                  className={`px-2 py-0.5 text-[10px] font-medium rounded-[4px] transition ${
                    selectedPeriod === p
                      ? "bg-[#f16623] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Time Columns: Hours & Minutes */}
          <div className="grid grid-cols-2 gap-2 text-center">
            {/* Hours Column */}
            <div>
              <div className="text-[10px] font-medium text-slate-400 mb-1">
                HOUR
              </div>
              <div className="grid grid-cols-3 gap-1 max-h-36 overflow-y-auto pr-0.5">
                {HOURS_12.map((h) => {
                  const isSel = selectedHour === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleSelectHour(h)}
                      className={`h-7 rounded-[4px] text-xs font-mono transition flex items-center justify-center ${
                        isSel
                          ? "bg-[#f16623] text-white font-medium"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minutes Column */}
            <div>
              <div className="text-[10px] font-medium text-slate-400 mb-1">
                MINUTE
              </div>
              <div className="grid grid-cols-3 gap-1 max-h-36 overflow-y-auto pr-0.5">
                {MINUTES.map((m) => {
                  const isSel = selectedMinute === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSelectMinute(m)}
                      className={`h-7 rounded-[4px] text-xs font-mono transition flex items-center justify-center ${
                        isSel
                          ? "bg-[#f16623] text-white font-medium"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer Shortcuts */}
          <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={handleSetNow}
              className="text-[#f16623] hover:text-[#d9551a] font-medium flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Current Time</span>
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="h-6 px-2 text-[10px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-[4px] transition"
            >
              Done
            </button>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}

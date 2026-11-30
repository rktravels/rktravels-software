"use client";

import { Calendar, Check, ChevronDown } from "lucide-react";
import { CustomDatePicker } from "@/components/CustomDatePicker";
import { DateFilterPreset, DateRangeResult } from "@/lib/report-utils";

interface ReportDateFilterProps {
  currentPreset: DateFilterPreset;
  onPresetChange: (preset: DateFilterPreset) => void;
  customStartDate: string;
  customEndDate: string;
  onCustomStartChange: (val: string) => void;
  onCustomEndChange: (val: string) => void;
  dateRange: DateRangeResult;
}

const PRESET_OPTIONS: { id: DateFilterPreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "custom", label: "Custom Range" },
  { id: "all", label: "All Time" },
];

export function ReportDateFilter({
  currentPreset,
  onPresetChange,
  customStartDate,
  customEndDate,
  onCustomStartChange,
  onCustomEndChange,
  dateRange,
}: ReportDateFilterProps) {
  return (
    <div className="bg-white border border-slate-200/90 rounded-[6px] p-3 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <div className="flex items-center gap-1.5 px-2.5 h-[34px] max-h-[34px] rounded-[6px] bg-slate-100 text-slate-700 text-xs font-medium shrink-0">
            <Calendar className="w-3.5 h-3.5 text-[#f16623]" />
            <span>Date Filter:</span>
          </div>

          <div className="relative inline-block w-full sm:w-52">
            <select
              value={currentPreset}
              onChange={(e) => onPresetChange(e.target.value as DateFilterPreset)}
              className="w-full h-[34px] max-h-[34px] pl-3 pr-8 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#f16623] cursor-pointer appearance-none shadow-2xs transition"
            >
              {PRESET_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Current Active Range Badge */}
        <div className="flex items-center gap-2">
          <div className="h-[34px] max-h-[34px] px-3 rounded-[6px] bg-orange-50/70 border border-orange-200/80 text-[11px] font-medium text-orange-900 flex items-center gap-2">
            <span className="text-[#f16623] font-semibold">{dateRange.label}:</span>
            {dateRange.startDate ? (
              <span>
                {dateRange.startDate} {dateRange.endDate && dateRange.endDate !== dateRange.startDate ? `to ${dateRange.endDate}` : ""}
              </span>
            ) : (
              <span>Complete Records</span>
            )}
            <span className="bg-[#f16623] text-white px-1.5 py-0.5 rounded-[4px] text-[10px]">
              {dateRange.totalDays} {dateRange.totalDays === 1 ? "day" : "days"}
            </span>
          </div>
        </div>
      </div>

      {/* Custom Date Pickers Drawer (when custom is selected) */}
      {currentPreset === "custom" && (
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 shrink-0">From Date:</label>
            <div className="w-44">
              <CustomDatePicker
                value={customStartDate}
                onChange={onCustomStartChange}
                placeholder="Start Date"
                className="h-[34px] max-h-[34px] text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 shrink-0">To Date:</label>
            <div className="w-44">
              <CustomDatePicker
                value={customEndDate}
                onChange={onCustomEndChange}
                placeholder="End Date"
                className="h-[34px] max-h-[34px] text-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

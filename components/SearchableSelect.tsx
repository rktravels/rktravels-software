"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, X, Check, Plus } from "lucide-react";

export interface SearchableSelectOption {
  value: string;
  label: string;
  subLabel?: string;
  badge?: string;
  badgeColor?: "green" | "amber" | "red" | "blue" | "slate";
  disabled?: boolean;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  allowClear?: boolean;
  creatable?: boolean;
  creatableLabel?: string;
  onCreateClick?: (searchTerm: string) => void;
  icon?: React.ReactNode;
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  listMaxHeight: number;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Select an option...",
  disabled = false,
  className = "",
  id,
  allowClear = false,
  creatable = false,
  creatableLabel,
  onCreateClick,
  icon,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuCoords, setMenuCoords] = useState<MenuCoords | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Selected option
  const selectedOption = useMemo(() => {
    return options.find((opt) => opt.value === value) || null;
  }, [options, value]);

  // Filtered options based on search query
  const filteredOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subLabel && opt.subLabel.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  }, [options, searchTerm]);

  // Compute fixed viewport coordinates for the portal popover so it always sits
  // above every modal/drawer/icon and never clips or pushes page layout horizontally.
  const updateMenuPosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const menuWidth = Math.min(Math.max(rect.width, 220), vw - margin * 2);
    const left = Math.min(Math.max(margin, rect.left), vw - menuWidth - margin);

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const availableSpace = Math.max(140, openUpward ? spaceAbove : spaceBelow);
    // Reserve ~44px for search input header inside dropdown
    const listMaxHeight = Math.min(224, Math.max(100, availableSpace - 48));

    if (openUpward) {
      setMenuCoords({
        left,
        width: menuWidth,
        bottom: vh - rect.top + 4,
        listMaxHeight,
      });
    } else {
      setMenuCoords({
        left,
        width: menuWidth,
        top: rect.bottom + 4,
        listMaxHeight,
      });
    }
  }, []);

  // Recompute position on open, scroll, and resize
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

  // Handle click outside (ignoring clicks inside trigger or portal menu) and Escape
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const inTrigger = containerRef.current?.contains(target);
      const inMenu = menuRef.current?.contains(target);
      if (!inTrigger && !inMenu) {
        setIsOpen(false);
        setSearchTerm("");
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setSearchTerm("");
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearchTerm("");
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    setSearchTerm("");
  };

  const handleCreateOption = (typed: string) => {
    if (onCreateClick) {
      setIsOpen(false);
      setSearchTerm("");
      onCreateClick(typed);
    } else {
      handleSelect(typed);
    }
  };

  const getBadgeClass = (color?: string) => {
    switch (color) {
      case "green":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "amber":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "red":
        return "bg-red-50 text-red-700 border-red-200";
      case "blue":
        return "bg-blue-50 text-blue-700 border-blue-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full min-w-0 text-xs font-normal ${className}`}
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
        <div className="flex-1 truncate flex items-center gap-1.5 min-w-0">
          {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
          {selectedOption ? (
            <>
              <span className="truncate font-medium text-slate-800">
                {selectedOption.label}
              </span>
              {selectedOption.badge && (
                <span
                  className={`px-1.5 py-0.2 rounded-[4px] text-[10px] font-medium border shrink-0 ${getBadgeClass(
                    selectedOption.badgeColor
                  )}`}
                >
                  {selectedOption.badge}
                </span>
              )}
            </>
          ) : value ? (
            <span className="truncate font-medium text-slate-800">
              {value}
            </span>
          ) : (
            <span className="text-slate-400 font-normal truncate">
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 text-slate-400">
          {allowClear && (selectedOption || value) && !disabled && (
            <span
              onClick={handleClear}
              className="p-0.5 rounded-full hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              isOpen ? "rotate-180 text-[#f16623]" : "text-slate-400"
            }`}
          />
        </div>
      </button>

      {/* Portaled Dropdown Menu (Always on top of everything, clamped to viewport) */}
      {typeof document !== "undefined" &&
        isOpen &&
        menuCoords &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              left: `${menuCoords.left}px`,
              width: `${menuCoords.width}px`,
              ...(menuCoords.top !== undefined
                ? { top: `${menuCoords.top}px` }
                : { bottom: `${menuCoords.bottom}px` }),
              zIndex: 999999,
            }}
            className="bg-white border border-slate-200 rounded-[6px] shadow-2xl overflow-hidden text-xs font-normal"
          >
            {/* Real-time Search Box */}
            <div className="p-1.5 border-b border-slate-100 bg-slate-50/70">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (filteredOptions.length > 0) {
                        handleSelect(filteredOptions[0].value);
                      } else if (creatable && searchTerm.trim()) {
                        handleCreateOption(searchTerm.trim());
                      }
                    }
                  }}
                  placeholder="Search..."
                  className="w-full h-[28px] max-h-[28px] pl-7 pr-6 text-xs bg-white border border-slate-200 rounded-[4px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623]"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="absolute right-1.5 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Options List (Uses role="option" divs so global button max-height doesn't clip multi-line items) */}
            <div
              role="listbox"
              style={{ maxHeight: `${menuCoords.listMaxHeight}px` }}
              className="overflow-y-auto p-1 space-y-0.5 divide-y divide-slate-50"
            >
              {/* Creatable custom option if query not in list */}
              {creatable &&
                searchTerm.trim() &&
                !options.some(
                  (o) =>
                    o.value.toLowerCase() === searchTerm.trim().toLowerCase() ||
                    o.label.toLowerCase() === searchTerm.trim().toLowerCase()
                ) && (
                  <div
                    role="option"
                    aria-selected={false}
                    tabIndex={0}
                    onClick={() => handleCreateOption(searchTerm.trim())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleCreateOption(searchTerm.trim());
                      }
                    }}
                    className="w-full px-2 py-1.5 mb-1 rounded-[4px] text-xs text-left flex items-center gap-1.5 text-[#f16623] bg-orange-50/70 hover:bg-orange-100/70 font-medium transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                    <span className="truncate">
                      {creatableLabel
                        ? `${creatableLabel} "${searchTerm.trim()}"`
                        : `Use "${searchTerm.trim()}"`}
                    </span>
                  </div>
                )}

              {filteredOptions.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">
                  No matching options found
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;

                  return (
                    <div
                      key={opt.value}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={opt.disabled}
                      tabIndex={opt.disabled ? -1 : 0}
                      onClick={() => !opt.disabled && handleSelect(opt.value)}
                      onKeyDown={(e) => {
                        if (!opt.disabled && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          handleSelect(opt.value);
                        }
                      }}
                      className={`w-full px-2 py-1.5 rounded-[4px] text-xs text-left flex items-center justify-between gap-2 transition ${
                        opt.disabled
                          ? "opacity-40 cursor-not-allowed bg-slate-50"
                          : isSelected
                          ? "bg-orange-50 text-[#f16623] font-medium cursor-pointer"
                          : "text-slate-700 hover:bg-slate-50 hover:text-[#f16623] cursor-pointer"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{opt.label}</span>
                          {opt.badge && (
                            <span
                              className={`px-1.5 py-0.2 rounded-[4px] text-[10px] font-medium border shrink-0 ${getBadgeClass(
                                opt.badgeColor
                              )}`}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.subLabel && (
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {opt.subLabel}
                          </div>
                        )}
                      </div>

                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {onCreateClick && (
              <div className="p-1.5 border-t border-slate-100 bg-slate-50/80">
                <div
                  role="option"
                  aria-selected={false}
                  tabIndex={0}
                  onClick={() => handleCreateOption(searchTerm.trim())}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleCreateOption(searchTerm.trim());
                    }
                  }}
                  className="w-full px-2 py-1.5 rounded-[4px] text-xs text-left flex items-center gap-1.5 text-[#f16623] bg-orange-50/80 hover:bg-orange-100/80 font-medium transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                  <span className="truncate">
                    {creatableLabel || "Add New"}
                    {searchTerm.trim() ? ` "${searchTerm.trim()}"` : ""}
                  </span>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

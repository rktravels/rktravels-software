"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Menu,
  ChevronDown,
  Printer,
  LogOut,
  ShieldCheck,
  UserCheck,
  RotateCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { IosSpinner } from "@/components/IosSpinner";

interface HeaderProps {
  onOpenMobile?: () => void;
}

export function Header({ onOpenMobile }: HeaderProps) {
  const { user, logout } = useAuth();
  const [isReloading, setIsReloading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleHardReload = () => {
    setIsReloading(true);
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const userInitial = mounted && user?.name
    ? user.name.slice(0, 2).toUpperCase()
    : mounted && user?.role === "admin"
    ? "AD"
    : "ST";

  const userRoleLabel =
    mounted && user?.role === "admin" ? "Administrator" : "Staff Member";

  const userNameDisplay =
    (mounted && (user?.name || user?.email)) ||
    (mounted && user?.role === "admin" ? "Admin" : "Staff");

  return (
    <header
      suppressHydrationWarning
      className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between"
    >
      {/* Mobile Menu Toggle & Brand Logo */}
      <div className="flex items-center gap-2.5 sm:gap-3" suppressHydrationWarning>
        <button
          onClick={onOpenMobile}
          type="button"
          className="lg:hidden h-[34px] max-h-[34px] w-[34px] rounded-[6px] text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition shrink-0 cursor-pointer"
          aria-label="Open sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Mobile Header Logo (Visible on mobile/tablet, hidden on desktop where sidebar already displays logo) */}
        <Link
          href="/dashboard"
          className="flex lg:hidden items-center gap-2 transition hover:opacity-90 shrink-0"
          title="RK Travels Dashboard"
        >
          <img
            src="/logo.png"
            alt="RK Travels"
            className="h-7 sm:h-8 max-h-[34px] w-auto object-contain"
          />
        </Link>

        {/* System Online Status Indicator */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-normal">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-emerald-500 animate-pulse"></span>
          <span>System Online</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Hard Reload Button */}
        <button
          type="button"
          onClick={handleHardReload}
          title="Hard reload page"
          className="h-[34px] max-h-[34px] px-2.5 sm:px-3 rounded-[6px] border border-slate-200 bg-slate-50/70 hover:bg-slate-100 hover:border-slate-300 text-xs font-medium text-slate-700 hover:text-[#f16623] inline-flex items-center gap-1.5 transition cursor-pointer active:scale-95"
          aria-label="Reload page"
        >
          {isReloading ? (
            <IosSpinner className="w-3.5 h-3.5 text-[#f16623]" />
          ) : (
            <RotateCw className="w-3.5 h-3.5 text-slate-500" />
          )}
          <span className="hidden sm:inline">Reload</span>
        </button>

        {/* Store / Hub Switcher */}
        {/* <button
          type="button"
          className="hidden sm:inline-flex items-center gap-2 h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 text-xs font-normal text-slate-700 transition"
        >
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#f16623]"></span>
          <span>Store 1</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
        </button> */}

        {/* Connect Printer Button */}
        {/* <button
          type="button"
          className="hidden md:inline-flex items-center gap-2 h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 text-xs font-normal text-slate-700 transition"
        >
          <span className="w-1.5 h-1.5 rounded-[2px] bg-slate-400"></span>
          <Printer className="w-3.5 h-3.5 text-slate-500" />
          <span>Connect Printer</span>
        </button> */}

        {/* User Profile Component */}
        <div
          className="flex items-center gap-2.5 pl-2 sm:border-l border-slate-200"
          suppressHydrationWarning
        >
          <div
            suppressHydrationWarning
            className={`w-[34px] h-[34px] max-h-[34px] rounded-[6px] flex items-center justify-center text-white text-xs font-semibold shadow-xs ${
              mounted && user?.role === "admin" ? "bg-[#f16623]" : "bg-blue-600"
            }`}
          >
            {userInitial}
          </div>

          <div className="hidden xl:flex flex-col text-left">
            <span
              suppressHydrationWarning
              className="text-xs font-medium text-slate-800 leading-tight truncate max-w-[140px]"
            >
              {userNameDisplay}
            </span>
            <span
              suppressHydrationWarning
              className="text-[10px] text-slate-400 font-normal leading-none"
            >
              {userRoleLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="h-[34px] max-h-[34px] w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-[6px] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}

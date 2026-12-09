"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { usePwa } from "@/context/PwaContext";
import {
  ShieldCheck,
  Mail,
  Lock,
  Phone,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  Building2,
  UserCheck,
  ArrowRight,
  Shield,
  Download,
  CheckCircle2,
  Share,
  PlusSquare,
  X,
  Smartphone,
  Info,
} from "lucide-react";
import { IosSpinner } from "@/components/IosSpinner";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";

function LoginForm() {
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirect") || "/dashboard";
  const redirectPath =
    rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
      ? rawRedirect
      : "/dashboard";

  const { user, loginAdmin, loginStaff } = useAuth();
  const { isInstallable, isInstalled, isIos, promptInstall } = usePwa();

  // PWA Install UI states
  const [showIosModal, setShowIosModal] = useState(false);

  // Active Login Tab: "admin" | "staff"
  const [activeTab, setActiveTab] = useState<"admin" | "staff">("admin");

  // Admin form state
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Staff form state
  const [staffMobile, setStaffMobile] = useState("");
  const [staffMpin, setStaffMpin] = useState("");
  const [showStaffMpin, setShowStaffMpin] = useState(false);

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Handle PWA Install Click - Direct native install prompt in Chrome & Android
  const handleInstallClick = async () => {
    if (isInstalled) return;

    // For iOS Safari (lacks native beforeinstallprompt API), display iOS guide
    if (isIos) {
      setShowIosModal(true);
      return;
    }

    // Directly prompt native installation in Chrome, Edge, and Android
    await promptInstall();
  };

  // If already logged in and auth cookie is present, redirect once cleanly (avoiding proxy <-> client loops)
  useEffect(() => {
    if (!user || typeof window === "undefined") return;
    const hasCookie = document.cookie
      .split(";")
      .some((c) => c.trim().startsWith(`${AUTH_COOKIE_NAME}=`));
    if (!hasCookie) return;

    const loopKey = "rk_login_redirect_guard";
    try {
      const lastAttempt = Number(sessionStorage.getItem(loopKey) || "0");
      if (Date.now() - lastAttempt < 4000) {
        // Avoid rapid reload loops if server middleware rejects cookie
        return;
      }
      sessionStorage.setItem(loopKey, String(Date.now()));
    } catch {
      // ignore storage restrictions
    }
    window.location.replace(redirectPath);
  }, [user, redirectPath]);

  // Handle Admin Login Submit
  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!adminEmail.trim()) {
      setErrorMsg("Please enter your administrator email address.");
      return;
    }
    if (!adminPassword) {
      setErrorMsg("Please enter your administrator password.");
      return;
    }

    setSubmitting(true);
    try {
      await loginAdmin(adminEmail, adminPassword);
      try {
        sessionStorage.removeItem("rk_login_redirect_guard");
      } catch {
        // ignore
      }
      window.location.replace(redirectPath);
    } catch (err: any) {
      console.error("Admin login error:", err);
      let msg = "Invalid email address or password.";
      if (err.code === "auth/user-not-found" || err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        msg = "Invalid email or password. Please verify your credentials.";
      } else if (err.code === "auth/too-many-requests") {
        msg = "Access temporarily disabled due to multiple failed attempts. Please try again later.";
      } else if (err.message) {
        msg = err.message;
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Staff Login Submit
  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanMobile = staffMobile.replace(/\D/g, "").slice(-10);
    if (cleanMobile.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!staffMpin || staffMpin.trim().length < 4) {
      setErrorMsg("Please enter your 4-6 digit MPIN.");
      return;
    }

    setSubmitting(true);
    try {
      await loginStaff(cleanMobile, staffMpin);
      try {
        sessionStorage.removeItem("rk_login_redirect_guard");
      } catch {
        // ignore
      }
      window.location.replace(redirectPath);
    } catch (err: any) {
      console.error("Staff login error:", err);
      setErrorMsg(err.message || "Login failed. Please check your mobile number and MPIN.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans">
      {/* Subtle soft background accents */}
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-orange-100/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-slate-100/60 rounded-full blur-3xl pointer-events-none" />

      {/* Top Bar Quick Install Button */}
      {!isInstalled && (
        <div className="absolute top-4 right-4 z-20">
          <button
            type="button"
            onClick={handleInstallClick}
            className="h-[34px] px-3 rounded-[6px] bg-white hover:bg-orange-50 border border-slate-200 hover:border-[#f16623]/40 text-slate-700 hover:text-[#f16623] text-xs font-medium shadow-xs transition flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <Download className="w-3.5 h-3.5 text-[#f16623]" />
            <span>Install App</span>
          </button>
        </div>
      )}

      <div className="w-full max-w-[440px] z-10 space-y-4">
        {/* Company Header with Official App Icon */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white border border-slate-200/90 shadow-md shadow-orange-500/10 mb-1 p-2 overflow-hidden">
            <img
              src="/app-icon.png"
              alt="RK Travels"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            RK TRAVELS
          </h1>
          <p className="text-xs text-slate-500 font-normal">
            Fleet, Bookings &amp; Operations Management Portal
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-xl shadow-xl border border-slate-200/80 p-6 sm:p-7 space-y-5">
          {/* Tabs: Admin Login vs Staff Login */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100/90 rounded-[8px] text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setActiveTab("admin");
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-[6px] transition flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === "admin"
                  ? "bg-white text-slate-900 font-semibold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-[#f16623]" />
              <span>Admin Login</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("staff");
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-[6px] transition flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === "staff"
                  ? "bg-white text-slate-900 font-semibold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-[#f16623]" />
              <span>Staff Login</span>
            </button>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-[6px] bg-rose-50 border border-rose-200 text-rose-800 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="leading-tight">{errorMsg}</span>
            </div>
          )}

          {/* TAB 1: ADMIN LOGIN FORM */}
          {activeTab === "admin" && (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 block">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    placeholder="admin@rktravels.com"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 text-xs bg-slate-50/70 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 block">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showAdminPassword ? "text" : "password"}
                    required
                    placeholder="Enter your password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full h-10 pl-9 pr-10 text-xs bg-slate-50/70 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword(!showAdminPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showAdminPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-semibold shadow-md shadow-[#f16623]/25 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <IosSpinner className="w-4 h-4 text-white" />
                    <span>Signing in as Admin...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Admin Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <span className="text-[11px] text-slate-500">
                  Are you a staff member?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("staff");
                      setErrorMsg(null);
                    }}
                    className="text-[#f16623] font-semibold hover:underline cursor-pointer"
                  >
                    Login with Mobile &amp; MPIN
                  </button>
                </span>
              </div>
            </form>
          )}

          {/* TAB 2: STAFF LOGIN FORM */}
          {activeTab === "staff" && (
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 block">
                  Registered Mobile Number
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-3 flex items-center gap-1 text-slate-500 text-xs font-mono font-medium border-r border-slate-200 pr-2 pointer-events-none">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>+91</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={10}
                    placeholder="9876543210"
                    value={staffMobile}
                    onChange={(e) => setStaffMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className="w-full h-10 pl-18 pr-3 text-xs bg-slate-50/70 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono transition"
                  />
                </div>
                <span className="text-[10px] text-slate-400">
                  Enter the 10-digit mobile number registered with management
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 block">
                  Security MPIN
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showStaffMpin ? "text" : "password"}
                    inputMode="numeric"
                    required
                    maxLength={6}
                    placeholder="••••"
                    value={staffMpin}
                    onChange={(e) => setStaffMpin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="w-full h-10 pl-9 pr-10 text-xs bg-slate-50/70 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono tracking-widest transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStaffMpin(!showStaffMpin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showStaffMpin ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <span className="text-[10px] text-slate-400">
                  4 to 6 digit security MPIN assigned by company admin
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-semibold shadow-md shadow-[#f16623]/25 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <IosSpinner className="w-4 h-4 text-white" />
                    <span>Verifying MPIN...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In with MPIN</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <span className="text-[11px] text-slate-500">
                  Are you an administrator?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("admin");
                      setErrorMsg(null);
                    }}
                    className="text-[#f16623] font-semibold hover:underline cursor-pointer"
                  >
                    Login with Email &amp; Password
                  </button>
                </span>
              </div>
            </form>
          )}
        </div>

        {/* PWA Install Button Card */}
        <div className="bg-gradient-to-r from-orange-50/90 via-white to-orange-50/40 rounded-xl border border-[#f16623]/25 shadow-sm p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[8px] overflow-hidden border border-slate-200/90 bg-white shadow-2xs shrink-0 flex items-center justify-center p-1">
              <img
                src="/app-icon.png"
                alt="RK Travels"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-900 text-xs truncate">
                  RK Travels
                </span>
                <span className="px-1.5 py-0.2 rounded-full bg-[#f16623]/10 text-[#f16623] border border-[#f16623]/20 text-[9px] font-semibold tracking-wide shrink-0">
                  App
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {isInstalled
                  ? "App is installed on this device"
                  : "Install for instant access & seamless updates"}
              </p>
            </div>
          </div>

          {isInstalled ? (
            <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Installed</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleInstallClick}
              className="h-[36px] px-3.5 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 shrink-0 transition active:scale-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install</span>
            </button>
          )}
        </div>

        {/* Security badge at bottom */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <Shield className="w-3.5 h-3.5 text-slate-400" />
          <span>Protected by RK Travels Security Layer</span>
        </div>
      </div>

      {/* iOS Installation Instructions Modal */}
      {showIosModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 backdrop-blur-2xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-[6px] overflow-hidden border border-slate-200 p-0.5">
                  <img src="/app-icon.png" alt="RK Travels" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">Install RK Travels</h3>
                  <p className="text-[10px] text-slate-400">iOS Safari Setup</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <div className="flex items-start gap-3 p-2.5 rounded-[8px] bg-slate-50 border border-slate-100">
                <div className="w-6 h-6 rounded-full bg-orange-100 text-[#f16623] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                  1
                </div>
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-800 flex items-center gap-1">
                    Tap the Share button <Share className="w-3.5 h-3.5 text-blue-500 inline" />
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Located in Safari's bottom toolbar.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 rounded-[8px] bg-slate-50 border border-slate-100">
                <div className="w-6 h-6 rounded-full bg-orange-100 text-[#f16623] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                  2
                </div>
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-800 flex items-center gap-1">
                    Select "Add to Home Screen" <PlusSquare className="w-3.5 h-3.5 text-slate-600 inline" />
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Scroll down in the options and tap Add to Home Screen.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 rounded-[8px] bg-slate-50 border border-slate-100">
                <div className="w-6 h-6 rounded-full bg-orange-100 text-[#f16623] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                  3
                </div>
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-800">Tap "Add" in top right</p>
                  <p className="text-[11px] text-slate-500">
                    RK Travels will be added to your home screen like a native app.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIosModal(false)}
              className="w-full py-2.5 rounded-[6px] bg-[#f16623] text-white text-xs font-semibold hover:bg-[#d95318] transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center">
          <IosSpinner className="w-8 h-8 text-[#f16623]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

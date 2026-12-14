"use client";

import React, { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Printer,
  Sparkles,
  CheckCircle2,
  FileText,
} from "lucide-react";
import { TaxInvoiceSheet, computeTaxInvoiceMetrics } from "@/components/TaxInvoiceSheet";
import { useAuth } from "@/context/AuthContext";
import { IosSpinner } from "@/components/IosSpinner";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  type InvoiceDisplaySettings,
  DEFAULT_INVOICE_DISPLAY_SETTINGS,
  mergeInvoiceDisplaySettings,
} from "@/lib/invoice-settings";

function WhatsAppIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 00-3.48-8.413z" />
    </svg>
  );
}

export interface InvoiceBookingData {
  id: string;
  bookingNumber: string;
  invoiceNumber?: string;
  invoiceDate?: string;

  // Customer / Client
  clientType?: "Company" | "Individual Customer";
  customerType?: "Company" | "Individual Customer";
  customerId?: string;
  customerName: string;
  travelerName: string;
  travelerMobile?: string;

  // Duty particulars
  tariffType?: "Local" | "Pickup & Drop" | "Day Rent" | "Outstation" | string;
  tariffPackageName?: string;
  startDate: string;
  startTime?: string;
  endDate: string;
  endTime?: string;
  fromLocation: string;
  toLocation: string;
  travelledPlaces?: string[];

  // Assignment
  vehicleCategory?: string;
  vehicleRegNumber?: string;
  driverName?: string;
  startingKm?: number;
  endingKm?: number;
  totalKm?: number;
  totalHours?: number;
  totalDays?: number;
  durationText?: string;

  // Charges
  baseFare?: number;
  extraHoursRate?: number;
  extraHoursCost?: number;
  extraKmRate?: number;
  extraKmCost?: number;
  driverBataCost?: number;
  nightHaltCost?: number;

  // Fuel configuration / cost
  fuelChargesCost?: number;
  fuelRatePerKm?: number;
  vehicleMileageKmpl?: number;
  fuelPricePerLitre?: number;
  showFuelInInvoice?: boolean;

  // Pass-through
  tolls?: number;
  parking?: number;
  statePermit?: number;
  meals?: number;
  interstateEntryTax?: number;
  totalPassThrough?: number;

  // Advance & Net
  customerAdvance?: number;
  discount?: number;
  grossAmount?: number;
  netAmount?: number;
  balanceAmount?: number;
  receivedAmount?: number;

  // Operating entity
  entityId?: string;
  entityName?: string;
  paymentQrUrl?: string;
  qrCodeUrl?: string;

  // Finalized / Closed Status
  isClosed?: boolean;
  closedAt?: any;
  closedBy?: string;

  // WhatsApp dispatch tracking
  whatsappSent?: {
    confirmed?: boolean;
    confirmedAt?: string;
    driver?: boolean;
    driverAt?: string;
    invoice?: boolean;
    invoiceAt?: string;
  };
}

interface TaxInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: InvoiceBookingData | null;
  entityData?: any; // Operating entity from Firestore
  companyData?: any; // Customer company from Firestore
  invoiceSettings?: Partial<InvoiceDisplaySettings> | null;
  onGenerateInvoice?: (bookingId: string) => Promise<string | void>;
  isGenerating?: boolean;
  onInvoicePdfUploaded?: (bookingId: string, url: string) => void;
  onWhatsAppInvoiceSent?: (bookingId: string) => void;
  onCloseBooking?: (bookingId: string) => Promise<void>;
  isClosingBooking?: boolean;
}

export function TaxInvoiceModal({
  isOpen,
  onClose,
  booking,
  entityData,
  companyData,
  invoiceSettings: invoiceSettingsProp,
  onGenerateInvoice,
  isGenerating = false,
  onInvoicePdfUploaded,
  onWhatsAppInvoiceSent,
  onCloseBooking,
  isClosingBooking = false,
}: TaxInvoiceModalProps) {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "admin";
  const [mounted, setMounted] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [whatsAppPromptOpen, setWhatsAppPromptOpen] = useState(false);
  const [whatsAppRecipient, setWhatsAppRecipient] = useState("");
  const [whatsAppFeedback, setWhatsAppFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
    waMeUrl?: string;
  } | null>(null);
  const invoiceContainerRef = useRef<HTMLDivElement>(null);
  const [loadedSettings, setLoadedSettings] = useState<InvoiceDisplaySettings>(
    DEFAULT_INVOICE_DISPLAY_SETTINGS
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen || invoiceSettingsProp) return;
    let active = true;
    getDoc(doc(db, "settings", "invoiceConfig"))
      .then((snap) => {
        if (active && snap.exists()) {
          setLoadedSettings(mergeInvoiceDisplaySettings(snap.data()));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, invoiceSettingsProp]);

  const activeSettings = invoiceSettingsProp
    ? mergeInvoiceDisplaySettings(invoiceSettingsProp)
    : loadedSettings;

  useEffect(() => {
    if (booking) {
      const defaultPhone =
        booking.travelerMobile ||
        (booking as any).customerMobile ||
        companyData?.phone ||
        companyData?.mobileNumber ||
        (booking as any).contactNumber ||
        "";
      setWhatsAppRecipient(defaultPhone);
    }
  }, [booking, companyData]);

  if (!isOpen || !booking || !mounted) return null;

  const { isAllocated, billNo, totalInvoiceAmount } = computeTaxInvoiceMetrics(
    booking,
    entityData,
    companyData,
    activeSettings
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDispatchWhatsAppInvoice = async (targetPhone: string) => {
    if (!targetPhone) {
      alert("Please provide a valid WhatsApp mobile number.");
      return;
    }
    setIsSendingWhatsApp(true);
    setWhatsAppFeedback(null);
    try {
      const res = await fetch("/api/whatsapp/send-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking,
          entityData,
          companyData,
          recipientPhone: targetPhone,
          includeSignature: Boolean(booking.isClosed),
        }),
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch {
        data = {
          success: false,
          error:
            resText.slice(0, 150) ||
            "Server returned an invalid non-JSON response.",
        };
      }
      const resolvedUrl = data.clientInvoiceUrl || data.imageKitUrl;
      if (resolvedUrl && onInvoicePdfUploaded) {
        onInvoicePdfUploaded(booking.id, resolvedUrl);
      }

      if (data.success) {
        if (booking.id) {
          try {
            await updateDoc(doc(db, "bookings", booking.id), {
              "whatsappSent.invoice": true,
              "whatsappSent.invoiceAt": new Date().toISOString(),
            });
          } catch (trackErr) {
            console.warn("Notice updating whatsappSent.invoice:", trackErr);
          }
          onWhatsAppInvoiceSent?.(booking.id);
        }
        setWhatsAppFeedback({
          type: "success",
          message: `WhatsApp invoice notification sent to ${data.targetPhone || targetPhone}!`,
        });
        setTimeout(() => {
          setWhatsAppPromptOpen(false);
        }, 2500);
      } else {
        setWhatsAppFeedback({
          type: "info",
          message: data.error || "WhatsApp Cloud API dispatch returned an issue.",
          waMeUrl: data.waMeUrl,
        });
      }
    } catch (err: any) {
      setWhatsAppFeedback({
        type: "error",
        message: err.message || "Failed to process WhatsApp invoice dispatch.",
      });
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  return createPortal(
    <div id="tax-invoice-portal-root">
      <div className="tax-invoice-modal-backdrop fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
        {/* Container Dialog with fixed 92vh height to enforce inner scrolling */}
        <div className="tax-invoice-dialog-card relative w-full max-w-4xl bg-white rounded-lg shadow-2xl border border-slate-200 flex flex-col h-[92vh] max-h-[92vh] overflow-hidden">
          {/* Top Floating App Bar (Hidden on print) */}
          <div className="tax-invoice-appbar flex items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0 print:hidden">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-[#f16623] flex items-center justify-center text-white font-bold text-xs">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-semibold text-xs tracking-wide">
                  INVOICE — {billNo}
                </span>
                <span className="text-[10px] text-slate-400 ml-2">
                  Booking: {booking.bookingNumber}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isAllocated && onGenerateInvoice && (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => onGenerateInvoice(booking.id)}
                  className="h-[30px] max-h-[34px] px-3 rounded-[4px] bg-[#f16623] hover:bg-[#d95318] disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isGenerating ? "Allocating..." : "Allocate Invoice Number"}
                  </span>
                </button>
              )}

              {/* Close Booking Button - STRICTLY Super Admin ONLY */}
              {isSuperAdmin && !booking.isClosed && onCloseBooking && (
                <button
                  type="button"
                  disabled={isClosingBooking}
                  onClick={() => onCloseBooking(booking.id)}
                  className="h-[30px] max-h-[34px] px-3.5 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                  title="Close booking, attach authorized signature, and deliver invoice via WhatsApp"
                >
                  {isClosingBooking ? (
                    <>
                      <IosSpinner className="w-3.5 h-3.5 text-white" />
                      <span>Closing Booking...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Close Booking</span>
                    </>
                  )}
                </button>
              )}

              {/* Closed & Signed Status Badge */}
              {booking.isClosed && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Closed &amp; Signed</span>
                </span>
              )}

              {/* Send on WhatsApp Button (Available when booking is closed or for Super Admin) */}
              {(booking.isClosed || isSuperAdmin) && (
                <button
                  type="button"
                  disabled={isSendingWhatsApp}
                  onClick={() => {
                    const defaultPhone =
                      booking.travelerMobile ||
                      (booking as any).customerMobile ||
                      companyData?.phone ||
                      companyData?.mobileNumber ||
                      (booking as any).contactNumber ||
                      "";
                    setWhatsAppRecipient(defaultPhone);
                    setWhatsAppPromptOpen(true);
                    setWhatsAppFeedback(null);
                  }}
                  className="h-[30px] max-h-[34px] px-3 rounded-[4px] bg-emerald-700/80 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer shadow-xs border border-emerald-600/50"
                  title="Send invoice via WhatsApp Cloud API & ImageKit"
                >
                  {isSendingWhatsApp ? (
                    <>
                      <IosSpinner className="w-3.5 h-3.5 text-white" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <WhatsAppIcon className="w-3.5 h-3.5" />
                      <span>{booking.isClosed ? "Send on WhatsApp" : "Send WhatsApp Draft"}</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handlePrint}
                className="h-[30px] max-h-[34px] px-3 rounded-[4px] bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium flex items-center gap-1.5 border border-slate-700 transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Download PDF</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 flex items-center justify-center rounded-[4px] text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ================================================================= */}
          {/* SCROLLABLE INVOICE CANVAS (Paper preview with active scrollbar) */}
          {/* ================================================================= */}
          <div
            ref={invoiceContainerRef}
            className="tax-invoice-canvas flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-slate-100/70 custom-invoice-scrollbar"
          >
            <TaxInvoiceSheet
              booking={booking}
              entityData={entityData}
              companyData={companyData}
              invoiceSettings={activeSettings}
            />
          </div>

        {/* Global styles for custom scrollbar & native print styling */}
        <style dangerouslySetInnerHTML={{
          __html: `
            .custom-invoice-scrollbar {
              scrollbar-width: thin;
              scrollbar-color: #94a3b8 #f1f5f9;
            }
            .custom-invoice-scrollbar::-webkit-scrollbar {
              width: 8px;
            }
            .custom-invoice-scrollbar::-webkit-scrollbar-track {
              background: #f1f5f9;
            }
            .custom-invoice-scrollbar::-webkit-scrollbar-thumb {
              background: #94a3b8;
              border-radius: 4px;
            }
            .custom-invoice-scrollbar::-webkit-scrollbar-thumb:hover {
              background: #64748b;
            }

            @media print {
              @page {
                size: A4 portrait;
                margin: 0mm; /* Eliminates browser default headers (date/title) and footers (URL/page numbers) */
              }

              /* Hide the entire background web application */
              body > *:not(#tax-invoice-portal-root) {
                display: none !important;
              }

              html, body {
                background: #ffffff !important;
                margin: 0 !important;
                padding: 0 !important;
                height: auto !important;
                overflow: visible !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }

              #tax-invoice-portal-root {
                display: block !important;
                position: static !important;
                width: 100% !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                overflow: visible !important;
              }

              .tax-invoice-modal-backdrop {
                position: static !important;
                background: transparent !important;
                padding: 0 !important;
                margin: 0 !important;
                display: block !important;
                overflow: visible !important;
              }

              .tax-invoice-dialog-card {
                position: static !important;
                width: 100% !important;
                max-width: 100% !important;
                height: auto !important;
                max-height: none !important;
                border: none !important;
                box-shadow: none !important;
                border-radius: 0 !important;
                overflow: visible !important;
                background: transparent !important;
              }

              .tax-invoice-appbar {
                display: none !important;
              }

              .tax-invoice-canvas {
                background: transparent !important;
                padding: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
                height: auto !important;
              }

              #tax-invoice-printable-sheet {
                border: none !important;
                box-shadow: none !important;
                border-radius: 0 !important;
                padding: 16mm 12mm 12mm 12mm !important;
                margin: 0 auto !important;
                width: 100% !important;
                max-width: 100% !important;
                background: #ffffff !important;
                box-sizing: border-box !important;
              }

              * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
            }
          `
        }} />

        {/* WhatsApp Send Confirmation Dialog */}
        {whatsAppPromptOpen && (
          <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 print:hidden">
            <div className="relative w-full max-w-md bg-white rounded-lg shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              {/* Header */}
              <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-emerald-600 flex items-center justify-center text-white">
                    <WhatsAppIcon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-white">
                      Send Invoice on WhatsApp
                    </h3>
                    <p className="text-[10px] text-slate-400">
                      WhatsApp Cloud API &amp; Client Invoice Link
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWhatsAppPromptOpen(false)}
                  className="w-6 h-6 flex items-center justify-center rounded text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-4 space-y-3.5 text-xs text-slate-700">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Recipient:</span>
                    <span className="font-semibold text-slate-800">
                      {booking.travelerName || booking.customerName || "Customer"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Invoice Number:</span>
                    <span className="font-semibold text-slate-800">{billNo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Amount:</span>
                    <span className="font-bold text-[#f16623]">
                      ₹{totalInvoiceAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    WhatsApp Mobile Number (10 digits / with country code)
                  </label>
                  <input
                    type="tel"
                    value={whatsAppRecipient}
                    onChange={(e) => setWhatsAppRecipient(e.target.value)}
                    placeholder="e.g. 9856985698 or 919856985698"
                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-mono"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Delivers the invoice WhatsApp template with the View Invoice link to /clientinvoices.
                  </p>
                </div>

                {booking.whatsappSent?.invoice && !whatsAppFeedback && (
                  <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Invoice WhatsApp message was already sent for this booking. Click Send to resend manually.</span>
                  </div>
                )}

                {whatsAppFeedback && (
                  <div
                    className={`p-2.5 rounded text-xs border ${
                      whatsAppFeedback.type === "success"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : whatsAppFeedback.type === "error"
                        ? "bg-red-50 text-red-800 border-red-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    <p className="leading-snug">{whatsAppFeedback.message}</p>
                    {whatsAppFeedback.waMeUrl && (
                      <div className="mt-2 pt-2 border-t border-amber-200/60">
                        <a
                          href={whatsAppFeedback.waMeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-medium transition cursor-pointer"
                        >
                          <WhatsAppIcon className="w-3 h-3" />
                          <span>Open in WhatsApp Web (wa.me)</span>
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWhatsAppPromptOpen(false)}
                  className="px-3 py-1.5 text-xs rounded border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium transition cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={isSendingWhatsApp || !whatsAppRecipient}
                  onClick={() => handleDispatchWhatsAppInvoice(whatsAppRecipient)}
                  className="px-3.5 py-1.5 text-xs rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {isSendingWhatsApp ? (
                    <>
                      <IosSpinner className="w-3.5 h-3.5 text-white" />
                      <span>Sending WhatsApp...</span>
                    </>
                  ) : (
                    <>
                      <WhatsAppIcon className="w-3.5 h-3.5" />
                      <span>Send WhatsApp Invoice</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  </div>,
  document.body
);
}

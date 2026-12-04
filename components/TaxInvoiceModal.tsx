"use client";

import React, { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Printer,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileText,
  Building2,
  Calendar,
  Clock,
  Car,
  Download,
} from "lucide-react";
import {
  formatInvoiceDate,
  numberToWordsINR,
  getStateCode,
} from "@/lib/invoice-utils";
import { useAuth } from "@/context/AuthContext";
import { IosSpinner } from "@/components/IosSpinner";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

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

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const isAllocated = !!booking.invoiceNumber;
  const billNo = booking.invoiceNumber || "Not yet allocated";
  const invoiceDateStr = formatInvoiceDate(
    booking.invoiceDate || booking.startDate || new Date()
  );

  // --- Entity / Supplier Profile (Matching screenshot ARUNA CABS fallback) ---
  const supplierName =
    entityData?.legalName ||
    entityData?.entityName ||
    booking.entityName ||
    "ARUNA CABS";

  const supplierAddress =
    entityData?.addressLine1 ||
    entityData?.address ||
    "# 29-13-56, NEAR INDIAN BANK,KALESWARAO ROAD,, SURYARAOPET, VIJAYAWADA - 520002";

  const supplierEmail =
    entityData?.emailForPrint || entityData?.email || "arunacabs9@gmail.com";
  const supplierPhone =
    entityData?.phoneForPrint ||
    entityData?.mobileNumber ||
    entityData?.phone ||
    "9542224422";
  const supplierGstin =
    entityData?.gstin ||
    entityData?.panGstin ||
    "37CTTPN7411C1ZG";
  const supplierState = entityData?.supplierState || "Andhra Pradesh";
  const supplierStateCode = getStateCode(supplierState);

  // Bank details
  const defaultBank =
    entityData?.bankAccounts?.find((b: any) => b.isDefault) ||
    entityData?.bankAccounts?.[0] || {
      bankName: "HDFC",
      accountHolderName: supplierName,
      accountNumber: "99992745274527",
      ifscCode: "HDFC0000568",
    };

  // Determine UPI ID with fallback
  const effectiveUpiId =
    defaultBank?.upiId ||
    defaultBank?.upi ||
    entityData?.upiId ||
    entityData?.upi ||
    (entityData?.phoneForPrint || entityData?.mobileNumber || supplierPhone
      ? `${(entityData?.phoneForPrint || entityData?.mobileNumber || supplierPhone).replace(/[^0-9]/g, "")}@upi`
      : "9948228877@upi");

  // Find any bank account that has a QR code
  const bankWithQr = entityData?.bankAccounts?.find(
    (b: any) => b.qrCodeUrl || b.paymentQrUrl || b.qrUrl || b.qrImage || b.qr
  );

  // Check all possible places where the user's uploaded QR code image could be
  const customQrUrl =
    entityData?.paymentQrUrl ||
    entityData?.qrCodeUrl ||
    entityData?.qrUrl ||
    entityData?.paymentQr ||
    entityData?.qrImage ||
    entityData?.qr ||
    entityData?.upiQrUrl ||
    defaultBank?.qrCodeUrl ||
    defaultBank?.paymentQrUrl ||
    defaultBank?.qrUrl ||
    defaultBank?.qrImage ||
    defaultBank?.qr ||
    bankWithQr?.qrCodeUrl ||
    bankWithQr?.paymentQrUrl ||
    bankWithQr?.qrUrl ||
    bankWithQr?.qrImage ||
    bankWithQr?.qr ||
    booking?.paymentQrUrl ||
    booking?.qrCodeUrl ||
    "https://ik.imagekit.io/rktravels/entities/bank-qr/rk-payment-qr_mFqjzn9_W.PNG";

  const effectiveQrUrl =
    customQrUrl ||
    `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
      `upi://pay?pa=${effectiveUpiId}&pn=${encodeURIComponent(supplierName)}&cu=INR`
    )}`;

  // --- Customer / Bill To Profile ---
  const billToName =
    companyData?.legalName ||
    companyData?.name ||
    booking.customerName ||
    "HIMEROS PHARMA";

  const billToAddress =
    companyData?.address ||
    (companyData?.addressLine1
      ? `${companyData.addressLine1}, ${companyData.city || ""}, ${
          companyData.pinCode || ""
        }`
      : "FLAT NO.102,UMMED CASA BLANCA APPARTMENT,DEVI NAGAR MODE, METRO PILLAR 73,NEW SANGANER ROAD, JAIPUR, 302019");

  const placeOfSupplyState =
    companyData?.billingState || "Rajasthan";
  const placeOfSupplyCode = getStateCode(placeOfSupplyState);
  const billToGstin =
    companyData?.gstin ||
    (companyData?.customerType === "Individual" ||
    booking.clientType === "Individual Customer"
      ? "Unregistered"
      : "08AAMFH6950L1ZR");

  // --- Clean Location Helper (no state code, no state name) ---
  const cleanLocationName = (loc?: string): string => {
    if (!loc) return "";
    let s = loc.split(" — ")[0].split(" - ")[0].split(",")[0].trim();
    return s || loc.trim();
  };

  // --- Travelled Places List (From location -> travelled places -> To location) ---
  const travelledPoints: string[] = [];
  if (booking.fromLocation) {
    const fromClean = cleanLocationName(booking.fromLocation);
    if (fromClean) travelledPoints.push(fromClean);
  }
  if (booking.travelledPlaces && booking.travelledPlaces.length > 0) {
    booking.travelledPlaces.forEach((p) => {
      const cleanP = cleanLocationName(p);
      if (cleanP && !travelledPoints.includes(cleanP)) {
        travelledPoints.push(cleanP);
      }
    });
  }
  if (booking.toLocation) {
    const toClean = cleanLocationName(booking.toLocation);
    if (toClean && !travelledPoints.includes(toClean)) {
      travelledPoints.push(toClean);
    }
  }

  // Duty period string
  const dutyPeriodStr = `${formatInvoiceDate(booking.startDate)} · ${
    booking.startTime || "08:00"
  } → ${booking.endTime || "21:00"}`;

  // Vehicle info
  const vehicleDisplay =
    booking.vehicleRegNumber || booking.vehicleCategory || "AP31TJ0203";

  // Total km & odometer
  const startKm = booking.startingKm ?? 470977;
  const totalKm = booking.totalKm || (booking.endingKm ? Math.max(0, booking.endingKm - startKm) : 159);
  const endKm = booking.endingKm ?? (startKm + totalKm);

  // Duration metrics
  const totalHours = booking.totalHours || 13;
  const totalDays = booking.totalDays || 1;

  // --- Particulars Line Items Calculation (No Taxes) ---
  interface ParticularItem {
    num: number;
    description: string;
    qty: number;
    rate: number;
    amount: number;
  }

  const items: ParticularItem[] = [];
  let itemCounter = 1;

  // 1. Base Fare
  const baseFare = booking.baseFare || 4000;
  let baseDesc = `${booking.tariffType}`;
  if (booking.tariffPackageName) {
    baseDesc += ` (${booking.tariffPackageName})`;
  } else if (booking.tariffType === "Local") {
    baseDesc += " (8 HOURS 80 KM base)";
  }
  items.push({
    num: itemCounter++,
    description: baseDesc,
    qty: 1,
    rate: baseFare,
    amount: baseFare,
  });

  // 2. Extra Hours
  if (booking.extraHoursCost && booking.extraHoursCost > 0) {
    const rate = booking.extraHoursRate || 250;
    const hours = Math.round(booking.extraHoursCost / rate);
    items.push({
      num: itemCounter++,
      description: `Extra Hours (${hours}h × ₹${rate})`,
      qty: 1,
      rate: booking.extraHoursCost,
      amount: booking.extraHoursCost,
    });
  }

  // 3. Extra KM
  if (booking.extraKmCost && booking.extraKmCost > 0) {
    const rate = booking.extraKmRate || 20;
    const km = Math.round(booking.extraKmCost / rate);
    items.push({
      num: itemCounter++,
      description: `Extra KM (${km}km × ₹${rate})`,
      qty: 1,
      rate: booking.extraKmCost,
      amount: booking.extraKmCost,
    });
  }

  // 4. Driver Bata
  if (booking.driverBataCost && booking.driverBataCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Driver Bata",
      qty: 1,
      rate: booking.driverBataCost,
      amount: booking.driverBataCost,
    });
  }

  // 5. Night Halt
  if (booking.nightHaltCost && booking.nightHaltCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Night Halt",
      qty: 1,
      rate: booking.nightHaltCost,
      amount: booking.nightHaltCost,
    });
  }

  // 6. Fuel / Petrol charges if exclusive and showFuelInInvoice is true
  if (
    booking.showFuelInInvoice &&
    (booking.fuelChargesCost || booking.fuelRatePerKm || booking.fuelPricePerLitre)
  ) {
    let fuelAmount = booking.fuelChargesCost || 0;
    let desc = `Petrol / Fuel Charges`;

    if (booking.vehicleMileageKmpl && booking.fuelPricePerLitre) {
      const litres = (totalKm / booking.vehicleMileageKmpl).toFixed(1);
      desc = `Petrol / Fuel Charges (${totalKm}km ÷ ${booking.vehicleMileageKmpl}km/l = ${litres}L × ₹${booking.fuelPricePerLitre}/L)`;
      if (!fuelAmount) {
        fuelAmount = Math.round((totalKm / booking.vehicleMileageKmpl) * booking.fuelPricePerLitre);
      }
    } else if (booking.fuelRatePerKm) {
      desc = `Petrol / Fuel Charges (${totalKm}km × ₹${booking.fuelRatePerKm}/km)`;
      if (!fuelAmount) fuelAmount = totalKm * booking.fuelRatePerKm;
    } else {
      desc = `Petrol / Fuel Charges (${totalKm}km)`;
    }

    items.push({
      num: itemCounter++,
      description: desc,
      qty: 1,
      rate: fuelAmount,
      amount: fuelAmount,
    });
  }

  // 7. Tolls (Pass-through)
  if (booking.tolls && booking.tolls > 0) {
    items.push({
      num: itemCounter++,
      description: "Tolls",
      qty: 1,
      rate: booking.tolls,
      amount: booking.tolls,
    });
  }

  // 8. Parking (Pass-through)
  if (booking.parking && booking.parking > 0) {
    items.push({
      num: itemCounter++,
      description: "Parking",
      qty: 1,
      rate: booking.parking,
      amount: booking.parking,
    });
  }

  // 9. State Permits / Entry / Meals
  const otherPassThrough =
    (booking.statePermit || 0) +
    (booking.interstateEntryTax || 0) +
    (booking.meals || 0);
  if (otherPassThrough > 0) {
    items.push({
      num: itemCounter++,
      description: "State Permit & Entry Charges",
      qty: 1,
      rate: otherPassThrough,
      amount: otherPassThrough,
    });
  }

  // --- Subtotal & Charges Calculation (No Taxes) ---
  const isPassThroughItem = (desc: string) =>
    desc === "Tolls" || desc === "Parking" || desc === "State Permit & Border Taxes";

  const tripSubtotal = items
    .filter((i) => !isPassThroughItem(i.description))
    .reduce((sum, i) => sum + i.amount, 0);

  const passThroughSubtotal = items
    .filter((i) => isPassThroughItem(i.description))
    .reduce((sum, i) => sum + i.amount, 0);

  const subtotalAmount = tripSubtotal + passThroughSubtotal;
  const discountAmount = Math.max(0, Number(booking.discount) || 0);
  const totalInvoiceAmount = Math.max(0, subtotalAmount - discountAmount);

  const advancePaid = booking.customerAdvance || 0;
  const balancePayable = Math.max(0, totalInvoiceAmount - advancePaid);

  const amountInWords = numberToWordsINR(totalInvoiceAmount);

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
      if (data.imageKitUrl && onInvoicePdfUploaded) {
        onInvoicePdfUploaded(booking.id, data.imageKitUrl);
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
          message: `Invoice PDF uploaded to ImageKit and WhatsApp notification sent to ${data.targetPhone || targetPhone}!`,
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
            {/* Paper Sheet (Exact Layout from reference invoice) */}
            <div
              id="tax-invoice-printable-sheet"
              className="max-w-[780px] mx-auto bg-white px-6 sm:px-10 pt-16 sm:pt-24 pb-8 sm:pb-10 shadow-sm border border-slate-200/90 rounded-[2px] space-y-4 text-slate-900 font-sans print:px-8 print:pt-20 print:pb-8 print:shadow-none print:border-none print:max-w-none"
            >
              {/* 1. Header: Left Company Branding, Right Tax Invoice Meta */}
              <div className="flex items-start justify-between gap-4 pt-4">
                {/* Left Company Details */}
                <div className="space-y-0.5">
                  {/* Entity Logo */}
                  {entityData?.logoUrl && (
                    <img
                      src={entityData.logoUrl}
                      alt={supplierName}
                      className="h-12 max-w-[180px] object-contain mb-1 print:h-10"
                    />
                  )}
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                    {supplierName}
                  </h1>
                <p className="text-[11px] text-slate-600 max-w-md leading-tight">
                  {supplierAddress}
                </p>
                <p className="text-[11px] text-slate-600">
                  {supplierEmail} · {supplierPhone}
                </p>
              </div>

                {/* Right Invoice Meta */}
                <div className="text-right shrink-0 space-y-0.5">
                  <h2 className="text-xl sm:text-2xl font-black text-[#f16623] tracking-tight uppercase">
                    INVOICE
                  </h2>
                <div className="text-xs pt-1">
                  <span className="text-slate-500 font-normal mr-2">Bill No</span>
                  <span
                    className={`font-bold font-mono ${
                      isAllocated
                        ? "text-slate-900"
                        : "text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded"
                    }`}
                  >
                    {billNo}
                  </span>
                </div>
                <div className="text-xs">
                  <span className="text-slate-500 font-normal mr-2">Date</span>
                  <span className="font-semibold text-slate-900">
                    {invoiceDateStr}
                  </span>
                </div>
                <div className="text-xs">
                  <span className="text-slate-500 font-normal mr-2">Booking</span>
                  <span className="font-bold font-mono text-slate-900">
                    {booking.bookingNumber}
                  </span>
                </div>
              </div>
            </div>

            {/* Thick Horizontal Rule */}
            <hr className="border-t-[2.5px] border-slate-900 my-2" />

            {/* 2. Side-by-Side Cards: BILL TO and TRIP DETAILS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 invoice-two-col gap-3 text-xs">
              {/* Card 1: BILL TO */}
              <div className="border border-slate-300 rounded-[4px] p-3 space-y-2 flex flex-col justify-between bg-white">
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    BILL TO
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 uppercase mt-0.5">
                    {billToName}
                  </h3>
                  <p className="text-[11px] text-slate-600 leading-snug mt-1">
                    {billToAddress}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 text-[11px] space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Traveler Name</span>
                    <span className="font-bold text-slate-900">
                      {booking.travelerName || booking.customerName}
                    </span>
                  </div>
                  {booking.travelerMobile && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Contact No</span>
                      <span className="font-bold text-slate-900 font-mono">
                        {booking.travelerMobile}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: TRIP DETAILS */}
              <div className="border border-slate-300 rounded-[4px] p-3 space-y-2 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    TRIP DETAILS
                  </span>
                </div>

                {/* Vehicle & Duty Period */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">
                      VEHICLE
                    </span>
                    <span className="font-black text-sm text-slate-900 font-mono tracking-tight block">
                      {vehicleDisplay}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">
                      DUTY PERIOD
                    </span>
                    <span className="font-bold text-[11px] text-slate-900 block leading-tight">
                      {dutyPeriodStr}
                    </span>
                  </div>
                </div>

                {/* Metric Badges: Total KM, Hours, Day */}
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <div className="border border-slate-200 rounded p-1.5 text-center bg-slate-50">
                    <span className="font-black text-sm text-slate-900 font-mono block">
                      {totalKm}
                    </span>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">
                      TOTAL KM
                    </span>
                  </div>
                  <div className="border border-slate-200 rounded p-1.5 text-center bg-slate-50">
                    <span className="font-black text-sm text-slate-900 font-mono block">
                      {totalHours}
                    </span>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">
                      HOURS
                    </span>
                  </div>
                  <div className="border border-slate-200 rounded p-1.5 text-center bg-slate-50">
                    <span className="font-black text-sm text-slate-900 font-mono block">
                      {totalDays}
                    </span>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">
                      DAY
                    </span>
                  </div>
                </div>

                {/* Odometer */}
                <div className="text-[10px] text-slate-500 font-mono text-center pt-0.5">
                  Odometer <strong className="text-slate-800">{startKm}</strong> →{" "}
                  <strong className="text-slate-800">{endKm}</strong>
                </div>
              </div>
            </div>

            {/* 2b. Card 3: TRAVELLED PLACES (Full-width box below BILL TO and TRIP DETAILS) */}
            <div className="border border-slate-300 rounded-[4px] p-2.5 bg-white space-y-1">
              <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                TRAVELLED PLACES
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-900 font-medium leading-relaxed">
                {travelledPoints.length > 0 ? (
                  travelledPoints.map((pt, idx) => (
                    <React.Fragment key={idx}>
                      {idx > 0 && (
                        <span className="text-[#f16623] font-bold px-0.5 select-none">
                          →
                        </span>
                      )}
                      <span className="bg-slate-50 border border-slate-200 px-2 py-0.5 rounded text-[11px] font-medium text-slate-800">
                        {pt}
                      </span>
                    </React.Fragment>
                  ))
                ) : (
                  <span className="text-slate-400 text-xs italic">
                    {cleanLocationName(booking.fromLocation)} → {cleanLocationName(booking.toLocation)}
                  </span>
                )}
              </div>
            </div>

            {/* 3. Table of Particulars (Matching Exact Table in Screenshot) */}
            <div className="relative border-t-2 border-b-2 border-slate-900 mt-2">
              {/* Draft Watermark if not finalized */}
              {!isAllocated && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10">
                  <span className="text-slate-200/80 text-7xl sm:text-8xl font-black -rotate-12 tracking-widest">
                    DRAFT
                  </span>
                </div>
              )}

              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-[10px] uppercase font-bold text-slate-700">
                    <th className="py-2 px-2 w-8 text-center">#</th>
                    <th className="py-2 px-3">PARTICULARS</th>
                    <th className="py-2 px-2 w-14 text-center">QTY</th>
                    <th className="py-2 px-3 w-32 text-right">RATE (₹)</th>
                    <th className="py-2 px-3 w-32 text-right">AMOUNT (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-normal">
                  {items.map((row) => (
                    <tr key={row.num} className="hover:bg-slate-50/40">
                      <td className="py-1.5 px-2 text-center text-slate-500 font-mono">
                        {row.num}
                      </td>
                      <td className="py-1.5 px-3 text-slate-900 font-medium">
                        {row.description}
                      </td>
                      <td className="py-1.5 px-2 text-center text-slate-700 font-mono">
                        {row.qty}
                      </td>
                      <td className="py-1.5 px-3 text-right text-slate-800 font-mono">
                        {row.rate.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-slate-900 font-mono">
                        {row.amount.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 4. Amount in Words and Total Breakdown (Zero Tax) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 invoice-split-cols gap-4 pt-1 items-start">
              {/* Left Column: Amount in Words */}
              <div className="sm:col-span-7 print:col-span-7 space-y-1.5 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    AMOUNT IN WORDS
                  </span>
                  <p className="font-bold text-slate-900 leading-snug pt-0.5">
                    {amountInWords}
                  </p>
                </div>
              </div>

              {/* Right Column: Subtotal, Discount (if any), Total, and Advance */}
              <div className="sm:col-span-5 print:col-span-5 text-xs space-y-1">
                {discountAmount > 0 && (
                  <div className="pb-1 text-[11px] space-y-0.5">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span className="font-mono">
                        ₹{subtotalAmount.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                    <div className="flex justify-between text-rose-600 font-medium">
                      <span>Less: Discount</span>
                      <span className="font-mono">
                        − ₹{discountAmount.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  </div>
                )}

                {/* Grand Total */}
                <div className="border-t-2 border-b-2 border-slate-900 py-1.5 flex justify-between items-baseline">
                  <span className="font-black text-sm uppercase text-slate-900">
                    Total
                  </span>
                  <span className="font-black text-lg text-slate-900 font-mono">
                    ₹{" "}
                    {totalInvoiceAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                {/* Advance Deductions if any */}
                {advancePaid > 0 && (
                  <div className="pt-1 text-[11px] text-emerald-700 space-y-0.5">
                    <div className="flex justify-between">
                      <span>Less: Advance Received</span>
                      <span className="font-mono">
                        − ₹{advancePaid.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 pt-0.5 border-t border-slate-200">
                      <span>Net Balance Payable</span>
                      <span className="font-mono text-[#f16623]">
                        ₹{balancePayable.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 5. Footer: Bank Details & Authorised Signatory */}
            <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 invoice-split-cols gap-4 pt-3 items-end">
              {/* Left: Bank Details Box */}
              <div className="sm:col-span-7 print:col-span-7 border border-slate-300 rounded-[4px] p-3 text-xs bg-white">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      BANK ACCOUNT DETAILS
                    </span>
                    <div className="grid grid-cols-12 gap-1 text-[11px] pt-0.5">
                      <span className="col-span-3 text-slate-500 font-medium">Bank</span>
                      <span className="col-span-9 font-bold text-slate-900">
                        {defaultBank.bankName}
                      </span>

                      <span className="col-span-3 text-slate-500 font-medium">Name</span>
                      <span className="col-span-9 font-bold text-slate-900">
                        {defaultBank.accountHolderName || supplierName}
                      </span>

                      <span className="col-span-3 text-slate-500 font-medium">A/C No</span>
                      <span className="col-span-9 font-black text-slate-900 font-mono tracking-wider">
                        {defaultBank.accountNumber}
                      </span>

                      <span className="col-span-3 text-slate-500 font-medium">IFSC</span>
                      <span className="col-span-9 font-bold text-slate-900 font-mono">
                        {defaultBank.ifscCode}
                      </span>

                      <span className="col-span-3 text-slate-500 font-medium">UPI ID</span>
                      <span className="col-span-9 font-bold text-[#f16623] font-mono">
                        {effectiveUpiId}
                      </span>
                    </div>
                  </div>

                  {/* Payment QR Code */}
                  <div className="shrink-0 flex flex-col items-center justify-center p-2 bg-slate-50 border border-slate-200 rounded-[6px] text-center shadow-2xs">
                    <img
                      src={effectiveQrUrl}
                      alt="Payment QR"
                      className="w-[116px] h-[116px] sm:w-[128px] sm:h-[128px] object-contain bg-white rounded-[4px] p-1 print:w-[112px] print:h-[112px]"
                    />
                    <span className="text-[10px] font-bold text-slate-800 mt-1 uppercase tracking-wider block">
                      Scan &amp; Pay
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Signature & Stamp */}
              <div className="sm:col-span-5 print:col-span-5 flex flex-col items-end justify-end">
                <div className="w-[200px] flex flex-col items-center text-center">
                  <p className="text-xs font-bold text-slate-900 mb-1 w-full text-center">
                    For {supplierName}
                  </p>

                  {/* Stamp / Signature Image - Included ONLY when booking is closed by Super Admin */}
                  {booking?.isClosed ? (
                    entityData?.signatureUrl ? (
                      <div className="h-28 w-full flex items-center justify-center my-0.5">
                        <img
                          src={entityData.signatureUrl}
                          alt="Authorised Stamp / Signature"
                          className="max-h-28 max-w-[170px] w-auto h-auto object-contain print:max-h-24"
                        />
                      </div>
                    ) : (
                      <div className="h-24 w-full flex items-center justify-center my-0.5">
                        <svg width="76" height="76" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="46" fill="none" stroke="#1d4ed8" strokeWidth="2.5" />
                          <circle cx="50" cy="50" r="41" fill="none" stroke="#1d4ed8" strokeWidth="1.2" />
                          <path id="curveTop" d="M 18,50 A 32,32 0 0,1 82,50" fill="none" />
                          <path id="curveBottom" d="M 82,50 A 32,32 0 0,1 18,50" fill="none" />
                          <text fill="#1d4ed8" fontSize="8.5" fontWeight="900" letterSpacing="1.2">
                            <textPath href="#curveTop" startOffset="50%" textAnchor="middle">RK TRAVELS</textPath>
                          </text>
                          <text fill="#1d4ed8" fontSize="7.5" fontWeight="900" letterSpacing="1.2">
                            <textPath href="#curveBottom" startOffset="50%" textAnchor="middle">VIJAYAWADA</textPath>
                          </text>
                          <path d="M 28 54 Q 38 42, 52 46 T 72 48 M 42 38 Q 48 58, 54 62 Q 60 52, 68 56" fill="none" stroke="#1d4ed8" strokeWidth="1.8" strokeLinecap="round" />
                          <circle cx="20" cy="50" r="1.5" fill="#1d4ed8" />
                          <circle cx="80" cy="50" r="1.5" fill="#1d4ed8" />
                        </svg>
                      </div>
                    )
                  ) : (
                    <div className="h-24 w-full flex items-center justify-center">
                      <span className="text-[10px] text-slate-400 italic font-normal print:hidden">
                        (Signature pending Admin closure)
                      </span>
                    </div>
                  )}

                  {/* Signatory Line & Text */}
                  <div className="border-t border-slate-400 pt-1.5 w-full text-center">
                    <span className="text-[11px] font-semibold text-slate-700 block">
                      Authorised Signatory
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 6. Computer Generated Invoice Disclaimer */}
            <div className="pt-4 border-t border-slate-200 text-center">
              <p className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                Note : This is a system generated report and does not require any signature.
              </p>
            </div>
          </div>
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
                      Cloud API &amp; ImageKit PDF Delivery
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
                    Generates invoice PDF, uploads to ImageKit storage, and delivers template with View Invoice button.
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

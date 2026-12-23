"use client";

import React from "react";
import {
  formatInvoiceDate,
  numberToWordsINR,
  getStateCode,
} from "@/lib/invoice-utils";
import {
  type InvoiceDisplaySettings,
  mergeInvoiceDisplaySettings,
} from "@/lib/invoice-settings";
import type { InvoiceBookingData } from "@/components/TaxInvoiceModal";

interface ParticularItem {
  num: number;
  description: string;
  qty: number;
  rate: number;
  amount: number;
}

interface BankAccountItem {
  isDefault?: boolean;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
  upiId?: string;
  upi?: string;
  qrCodeUrl?: string;
  paymentQrUrl?: string;
  qrUrl?: string;
  qrImage?: string;
  qr?: string;
}

export interface TaxInvoiceSheetProps {
  booking: InvoiceBookingData | Record<string, unknown>;
  entityData?: Record<string, unknown> | null;
  companyData?: Record<string, unknown> | null;
  invoiceSettings?: Partial<InvoiceDisplaySettings> | null;
  sheetId?: string;
  className?: string;
  showDraftWatermark?: boolean;
  hideSignaturePendingNote?: boolean;
}

function str(val: unknown): string {
  return typeof val === "string" ? val : val != null ? String(val) : "";
}

export function computeTaxInvoiceMetrics(
  bookingInput: InvoiceBookingData | Record<string, unknown>,
  entityInput?: Record<string, unknown> | null,
  companyInput?: Record<string, unknown> | null,
  settingsInput?: Partial<InvoiceDisplaySettings> | null
) {
  const settings = mergeInvoiceDisplaySettings(settingsInput);
  const booking = (bookingInput || {}) as InvoiceBookingData & Record<string, unknown>;
  const entityData = (entityInput || {}) as Record<string, unknown>;
  const companyData = (companyInput || {}) as Record<string, unknown>;

  const isAllocated = Boolean(booking.invoiceNumber);
  const billNo = str(booking.invoiceNumber) || "Not yet allocated";
  const invoiceDateStr = formatInvoiceDate(
    str(booking.invoiceDate || booking.startDate) || new Date()
  );

  // --- Entity / Supplier Profile ---
  const supplierName =
    str(entityData.legalName) ||
    str(entityData.entityName) ||
    str(entityData.name) ||
    str(booking.entityName) ||
    "ARUNA CABS";

  const supplierAddress =
    str(entityData.addressLine1) ||
    str(entityData.address) ||
    "# 29-13-56, NEAR INDIAN BANK,KALESWARAO ROAD,, SURYARAOPET, VIJAYAWADA - 520002";

  const supplierEmail =
    str(entityData.emailForPrint) || str(entityData.email) || "arunacabs9@gmail.com";
  const supplierPhone =
    str(entityData.phoneForPrint) ||
    str(entityData.mobileNumber) ||
    str(entityData.phone) ||
    "9542224422";
  const supplierGstin =
    str(entityData.gstin) || str(entityData.panGstin) || "37CTTPN7411C1ZG";
  const supplierState = str(entityData.supplierState) || "Andhra Pradesh";
  const supplierStateCode = getStateCode(supplierState);

  // Bank details
  const bankAccounts = Array.isArray(entityData.bankAccounts)
    ? (entityData.bankAccounts as BankAccountItem[])
    : [];
  const defaultBank: BankAccountItem =
    bankAccounts.find((b) => b.isDefault) ||
    bankAccounts[0] || {
      bankName: "HDFC",
      accountHolderName: supplierName,
      accountNumber: "99992745274527",
      ifscCode: "HDFC0000568",
    };

  const effectiveUpiId =
    defaultBank.upiId ||
    defaultBank.upi ||
    str(entityData.upiId) ||
    str(entityData.upi) ||
    (str(entityData.phoneForPrint) || str(entityData.mobileNumber) || supplierPhone
      ? `${(
          str(entityData.phoneForPrint) ||
          str(entityData.mobileNumber) ||
          supplierPhone
        ).replace(/[^0-9]/g, "")}@upi`
      : "9948228877@upi");

  const bankWithQr = bankAccounts.find(
    (b) => b.qrCodeUrl || b.paymentQrUrl || b.qrUrl || b.qrImage || b.qr
  );

  const customQrUrl =
    str(entityData.paymentQrUrl) ||
    str(entityData.qrCodeUrl) ||
    str(entityData.qrUrl) ||
    str(entityData.paymentQr) ||
    str(entityData.qrImage) ||
    str(entityData.qr) ||
    str(entityData.upiQrUrl) ||
    defaultBank.qrCodeUrl ||
    defaultBank.paymentQrUrl ||
    defaultBank.qrUrl ||
    defaultBank.qrImage ||
    defaultBank.qr ||
    bankWithQr?.qrCodeUrl ||
    bankWithQr?.paymentQrUrl ||
    bankWithQr?.qrUrl ||
    bankWithQr?.qrImage ||
    bankWithQr?.qr ||
    str(booking.paymentQrUrl) ||
    str(booking.qrCodeUrl) ||
    "https://ik.imagekit.io/rktravels/entities/bank-qr/rk-payment-qr_mFqjzn9_W.PNG";

  const effectiveQrUrl =
    customQrUrl ||
    `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
      `upi://pay?pa=${effectiveUpiId}&pn=${encodeURIComponent(supplierName)}&cu=INR`
    )}`;

  // --- Customer / Bill To Profile ---
  const billToName =
    str(companyData.legalName) ||
    str(companyData.name) ||
    str(booking.customerName) ||
    str(booking.travelerName) ||
    "Customer";

  const billToAddressParts = [
    str(companyData.addressLine1).trim(),
    str(companyData.addressLine2).trim(),
    str(companyData.city).trim(),
    str(companyData.pinCode).trim(),
  ].filter(Boolean);

  const billToAddress = (
    str(companyData.address).trim() ||
    billToAddressParts.join(", ") ||
    str(booking.customerAddress).trim() ||
    str(booking.billingAddress).trim()
  ).trim();

  const placeOfSupplyState = str(companyData.billingState) || "Rajasthan";
  const placeOfSupplyCode = getStateCode(placeOfSupplyState);
  const billToGstin =
    str(companyData.gstin) ||
    (str(companyData.customerType) === "Individual" ||
    booking.clientType === "Individual Customer"
      ? "Unregistered"
      : "08AAMFH6950L1ZR");

  const cleanLocationName = (loc?: string): string => {
    if (!loc) return "";
    const s = loc.split(" — ")[0].split(" - ")[0].split(",")[0].trim();
    return s || loc.trim();
  };

  const travelledPoints: string[] = [];
  if (booking.fromLocation) {
    const fromClean = cleanLocationName(booking.fromLocation);
    if (fromClean) travelledPoints.push(fromClean);
  }
  if (Array.isArray(booking.travelledPlaces) && booking.travelledPlaces.length > 0) {
    booking.travelledPlaces.forEach((p: string) => {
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

  const dutyPeriodStr = `${formatInvoiceDate(booking.startDate)} · ${
    booking.startTime || "08:00"
  } → ${booking.endTime || "21:00"}`;

  const vehicleDisplay =
    booking.vehicleRegNumber || booking.vehicleCategory || "AP31TJ0203";

  const startKm = booking.startingKm ?? 470977;
  const totalKm =
    booking.totalKm ||
    (booking.endingKm ? Math.max(0, Number(booking.endingKm) - Number(startKm)) : 159);
  const endKm = booking.endingKm ?? Number(startKm) + Number(totalKm);
  const totalHours = booking.totalHours || 13;
  const totalDays = booking.totalDays || 1;

  // --- Particulars Line Items Calculation ---
  const items: ParticularItem[] = [];
  let itemCounter = 1;

  const baseFare = Number(booking.baseFare) || 4000;
  if (settings.showBaseFare) {
    let baseDesc = `${booking.tariffType || "Local"}`;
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
  }

  if (settings.showExtraHours && Number(booking.extraHoursCost) > 0) {
    const cost = Number(booking.extraHoursCost);
    const rate = Number(booking.extraHoursRate) || 250;
    const hours = Math.round(cost / rate);
    items.push({
      num: itemCounter++,
      description: `Extra Hours (${hours}h × ₹${rate})`,
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  if (settings.showExtraKm && Number(booking.extraKmCost) > 0) {
    const cost = Number(booking.extraKmCost);
    const rate = Number(booking.extraKmRate) || 20;
    const km = Math.round(cost / rate);
    items.push({
      num: itemCounter++,
      description: `Extra KM (${km}km × ₹${rate})`,
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  if (settings.showDriverBata && Number(booking.driverBataCost) > 0) {
    const cost = Number(booking.driverBataCost);
    items.push({
      num: itemCounter++,
      description: "Driver Bata",
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  const nightHaltCombined =
    Number(booking.nightHaltCost) ||
    Number((booking as Record<string, unknown>).nightHalt) ||
    0;
  if (settings.showNightHalt && nightHaltCombined > 0) {
    items.push({
      num: itemCounter++,
      description: "Night Halt",
      qty: 1,
      rate: nightHaltCombined,
      amount: nightHaltCombined,
    });
  }

  if (
    settings.showFuelCharges &&
    booking.showFuelInInvoice &&
    (booking.fuelChargesCost || booking.fuelRatePerKm || booking.fuelPricePerLitre)
  ) {
    let fuelAmount = Number(booking.fuelChargesCost) || 0;
    let desc = "Petrol / Fuel Charges";

    if (booking.vehicleMileageKmpl && booking.fuelPricePerLitre) {
      const litres = (Number(totalKm) / Number(booking.vehicleMileageKmpl)).toFixed(1);
      desc = `Petrol / Fuel Charges (${totalKm}km ÷ ${booking.vehicleMileageKmpl}km/l = ${litres}L × ₹${booking.fuelPricePerLitre}/L)`;
      if (!fuelAmount) {
        fuelAmount = Math.round(
          (Number(totalKm) / Number(booking.vehicleMileageKmpl)) *
            Number(booking.fuelPricePerLitre)
        );
      }
    } else if (booking.fuelRatePerKm) {
      desc = `Petrol / Fuel Charges (${totalKm}km × ₹${booking.fuelRatePerKm}/km)`;
      if (!fuelAmount) fuelAmount = Number(totalKm) * Number(booking.fuelRatePerKm);
    } else {
      desc = `Petrol / Fuel Charges (${totalKm}km)`;
    }

    if (fuelAmount > 0) {
      items.push({
        num: itemCounter++,
        description: desc,
        qty: 1,
        rate: fuelAmount,
        amount: fuelAmount,
      });
    }
  }

  if (settings.showTolls && Number(booking.tolls) > 0) {
    const cost = Number(booking.tolls);
    items.push({
      num: itemCounter++,
      description: "Tolls",
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  if (settings.showParking && Number(booking.parking) > 0) {
    const cost = Number(booking.parking);
    items.push({
      num: itemCounter++,
      description: "Parking",
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  if (settings.showStatePermit && Number(booking.statePermit) > 0) {
    const cost = Number(booking.statePermit);
    items.push({
      num: itemCounter++,
      description: "State Permit",
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  if (settings.showMeals && Number(booking.meals) > 0) {
    const cost = Number(booking.meals);
    items.push({
      num: itemCounter++,
      description: "Meals",
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  if (settings.showInterstateEntryTax && Number(booking.interstateEntryTax) > 0) {
    const cost = Number(booking.interstateEntryTax);
    items.push({
      num: itemCounter++,
      description: "Interstate Entry Tax",
      qty: 1,
      rate: cost,
      amount: cost,
    });
  }

  const subtotalAmount = items.reduce((sum, i) => sum + i.amount, 0);
  const discountAmount = settings.showDiscount
    ? Math.max(0, Number(booking.discount) || 0)
    : 0;
  const totalInvoiceAmount = Math.max(0, subtotalAmount - discountAmount);
  const advancePaid = settings.showAdvancePaid
    ? Number(booking.customerAdvance) || 0
    : 0;
  const balancePayable = Math.max(0, totalInvoiceAmount - advancePaid);
  const amountInWords = numberToWordsINR(totalInvoiceAmount);

  return {
    settings,
    booking,
    isAllocated,
    billNo,
    invoiceDateStr,
    supplierName,
    supplierAddress,
    supplierEmail,
    supplierPhone,
    supplierGstin,
    supplierState,
    supplierStateCode,
    defaultBank,
    effectiveUpiId,
    effectiveQrUrl,
    billToName,
    billToAddress,
    placeOfSupplyState,
    placeOfSupplyCode,
    billToGstin,
    cleanLocationName,
    travelledPoints,
    dutyPeriodStr,
    vehicleDisplay,
    startKm,
    totalKm,
    endKm,
    totalHours,
    totalDays,
    items,
    subtotalAmount,
    discountAmount,
    totalInvoiceAmount,
    advancePaid,
    balancePayable,
    amountInWords,
  };
}

export function TaxInvoiceSheet({
  booking: bookingProp,
  entityData,
  companyData,
  invoiceSettings,
  sheetId = "tax-invoice-printable-sheet",
  className = "",
  showDraftWatermark = true,
  hideSignaturePendingNote = false,
}: TaxInvoiceSheetProps) {
  const {
    settings,
    booking,
    isAllocated,
    billNo,
    invoiceDateStr,
    supplierName,
    supplierAddress,
    supplierEmail,
    supplierPhone,
    defaultBank,
    effectiveUpiId,
    effectiveQrUrl,
    billToName,
    billToAddress,
    cleanLocationName,
    travelledPoints,
    dutyPeriodStr,
    vehicleDisplay,
    startKm,
    totalKm,
    endKm,
    totalHours,
    totalDays,
    items,
    subtotalAmount,
    discountAmount,
    totalInvoiceAmount,
    advancePaid,
    balancePayable,
    amountInWords,
  } = computeTaxInvoiceMetrics(bookingProp, entityData, companyData, invoiceSettings);

  const entityLogoUrl = typeof entityData?.logoUrl === "string" ? entityData.logoUrl : "";
  const entitySignatureUrl =
    typeof entityData?.signatureUrl === "string" ? entityData.signatureUrl : "";

  return (
    <div
      id={sheetId}
      className={`max-w-[780px] mx-auto bg-white px-5 sm:px-10 pt-10 sm:pt-20 pb-8 sm:pb-10 shadow-sm border border-slate-200/90 rounded-[2px] space-y-4 text-slate-900 font-sans print:px-8 print:pt-20 print:pb-8 print:shadow-none print:border-none print:max-w-none ${className}`}
    >
      {/* 1. Header: Left Company Branding, Right Tax Invoice Meta */}
      <div className="flex items-start justify-between gap-4 pt-2 sm:pt-4">
        <div className="space-y-0.5">
          {settings.showEntityLogo && entityLogoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={entityLogoUrl}
              alt={supplierName}
              className="h-12 max-w-[180px] object-contain mb-1 print:h-10"
            />
          )}
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
            {supplierName}
          </h1>
          {settings.showEntityAddress && (
            <>
              <p className="text-[11px] text-slate-600 max-w-md leading-tight">
                {supplierAddress}
              </p>
              <p className="text-[11px] text-slate-600">
                {supplierEmail} · {supplierPhone}
              </p>
            </>
          )}
        </div>

        <div className="text-right shrink-0 space-y-0.5">
          <h2 className="text-xl sm:text-2xl font-black text-[#f16623] tracking-tight uppercase">
            INVOICE
          </h2>
          <div className="text-xs pt-1">
            <span className="text-slate-500 font-normal mr-2">Bill No</span>
            <span
              className={`font-bold font-mono ${
                isAllocated || !showDraftWatermark
                  ? "text-slate-900"
                  : "text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded"
              }`}
            >
              {isAllocated
                ? billNo
                : showDraftWatermark
                ? billNo
                : str(booking.bookingNumber) || "INV-PENDING"}
            </span>
          </div>
          <div className="text-xs">
            <span className="text-slate-500 font-normal mr-2">Date</span>
            <span className="font-semibold text-slate-900">{invoiceDateStr}</span>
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
      <div
        className={`grid grid-cols-1 ${
          settings.showTripDetailsCard ? "sm:grid-cols-2 print:grid-cols-2" : ""
        } invoice-two-col gap-3 text-xs`}
      >
        <div className="border border-slate-300 rounded-[4px] p-3 space-y-2 flex flex-col justify-between bg-white">
          <div>
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              BILL TO
            </span>
            <h3 className="font-bold text-sm text-slate-900 uppercase mt-0.5">
              {billToName}
            </h3>
            {settings.showBillToAddress && billToAddress && (
              <p className="text-[11px] text-slate-600 leading-snug mt-1">
                {billToAddress}
              </p>
            )}
          </div>

          {settings.showTravelerDetails && (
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
          )}
        </div>

        {settings.showTripDetailsCard && (
          <div className="border border-slate-300 rounded-[4px] p-3 space-y-2 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                TRIP DETAILS
              </span>
            </div>

            {(settings.showVehicle || settings.showDutyPeriod) && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {settings.showVehicle && (
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">
                      VEHICLE
                    </span>
                    <span className="font-black text-sm text-slate-900 font-mono tracking-tight block">
                      {vehicleDisplay}
                    </span>
                  </div>
                )}
                {settings.showDutyPeriod && (
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">
                      DUTY PERIOD
                    </span>
                    <span className="font-bold text-[11px] text-slate-900 block leading-tight">
                      {dutyPeriodStr}
                    </span>
                  </div>
                )}
              </div>
            )}

            {settings.showTripMetrics && (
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
            )}

            {settings.showOdometer && (
              <div className="text-[10px] text-slate-500 font-mono text-center pt-0.5">
                Odometer <strong className="text-slate-800">{startKm}</strong> →{" "}
                <strong className="text-slate-800">{endKm}</strong>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2b. TRAVELLED PLACES */}
      {settings.showTravelledPlaces && (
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
              {cleanLocationName(booking.fromLocation)} →{" "}
              {cleanLocationName(booking.toLocation)}
            </span>
          )}
        </div>
        </div>
      )}

      {/* 3. Table of Particulars */}
      <div className="relative border-t-2 border-b-2 border-slate-900 mt-2 overflow-x-auto">
        {showDraftWatermark && !isAllocated && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10">
            <span className="text-slate-200/80 text-7xl sm:text-8xl font-black -rotate-12 tracking-widest">
              DRAFT
            </span>
          </div>
        )}

        <table className="w-full min-w-[520px] text-left text-xs border-collapse">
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

      {/* 4. Amount in Words and Total Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 invoice-split-cols gap-4 pt-1 items-start">
        <div className="sm:col-span-7 print:col-span-7 space-y-1.5 text-xs">
          {settings.showAmountInWords && (
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                AMOUNT IN WORDS
              </span>
              <p className="font-bold text-slate-900 leading-snug pt-0.5">
                {amountInWords}
              </p>
            </div>
          )}
        </div>

        <div className="sm:col-span-5 print:col-span-5 text-xs space-y-1">
          {discountAmount > 0 && (
            <div className="pb-1 text-[11px] space-y-0.5">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono">
                  ₹
                  {subtotalAmount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between text-rose-600 font-medium">
                <span>Less: Discount</span>
                <span className="font-mono">
                  − ₹
                  {discountAmount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          )}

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
      {(settings.showBankDetails || settings.showSignature) && (
        <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 invoice-split-cols gap-4 pt-3 items-end">
          {settings.showBankDetails ? (
            <div className="sm:col-span-7 print:col-span-7 border border-slate-300 rounded-[4px] p-3 text-xs bg-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                    <span className="col-span-9 font-bold text-[#f16623] font-mono break-all">
                      {effectiveUpiId}
                    </span>
                  </div>
                </div>

                {settings.showPaymentQr && (
                  <div className="shrink-0 flex flex-col items-center justify-center p-2 bg-slate-50 border border-slate-200 rounded-[6px] text-center shadow-2xs self-center sm:self-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={effectiveQrUrl}
                      alt="Payment QR"
                      className="w-[116px] h-[116px] sm:w-[128px] sm:h-[128px] object-contain bg-white rounded-[4px] p-1 print:w-[112px] print:h-[112px]"
                    />
                    <span className="text-[10px] font-bold text-slate-800 mt-1 uppercase tracking-wider block">
                      Scan &amp; Pay
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="sm:col-span-7 print:col-span-7" />
          )}

          {settings.showSignature && (
            <div className="sm:col-span-5 print:col-span-5 flex flex-col items-center sm:items-end justify-end">
              <div className="w-[200px] flex flex-col items-center text-center">
                <p className="text-xs font-bold text-slate-900 mb-1 w-full text-center">
                  For {supplierName}
                </p>

                {booking?.isClosed ? (
                  entitySignatureUrl ? (
                    <div className="h-28 w-full flex items-center justify-center my-0.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={entitySignatureUrl}
                        alt="Authorised Stamp / Signature"
                        className="max-h-28 max-w-[170px] w-auto h-auto object-contain print:max-h-24"
                      />
                    </div>
                  ) : (
                    <div className="h-24 w-full flex items-center justify-center my-0.5">
                      <svg width="76" height="76" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="46"
                          fill="none"
                          stroke="#1d4ed8"
                          strokeWidth="2.5"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="41"
                          fill="none"
                          stroke="#1d4ed8"
                          strokeWidth="1.2"
                        />
                        <path id="curveTop" d="M 18,50 A 32,32 0 0,1 82,50" fill="none" />
                        <path id="curveBottom" d="M 82,50 A 32,32 0 0,1 18,50" fill="none" />
                        <text
                          fill="#1d4ed8"
                          fontSize="8.5"
                          fontWeight="900"
                          letterSpacing="1.2"
                        >
                          <textPath
                            href="#curveTop"
                            startOffset="50%"
                            textAnchor="middle"
                          >
                            RK TRAVELS
                          </textPath>
                        </text>
                        <text
                          fill="#1d4ed8"
                          fontSize="7.5"
                          fontWeight="900"
                          letterSpacing="1.2"
                        >
                          <textPath
                            href="#curveBottom"
                            startOffset="50%"
                            textAnchor="middle"
                          >
                            VIJAYAWADA
                          </textPath>
                        </text>
                        <path
                          d="M 28 54 Q 38 42, 52 46 T 72 48 M 42 38 Q 48 58, 54 62 Q 60 52, 68 56"
                          fill="none"
                          stroke="#1d4ed8"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <circle cx="20" cy="50" r="1.5" fill="#1d4ed8" />
                        <circle cx="80" cy="50" r="1.5" fill="#1d4ed8" />
                      </svg>
                    </div>
                  )
                ) : (
                  <div className="h-24 w-full flex items-center justify-center">
                    {!hideSignaturePendingNote && (
                      <span className="text-[10px] text-slate-400 italic font-normal print:hidden">
                        (Signature pending Admin closure)
                      </span>
                    )}
                  </div>
                )}

                <div className="border-t border-slate-400 pt-1.5 w-full text-center">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    Authorised Signatory
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Disclaimer */}
      {settings.showDisclaimer && (
        <div className="pt-4 border-t border-slate-200 text-center">
          <p className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
            Note : This is a system generated report and does not require any signature.
          </p>
        </div>
      )}
    </div>
  );
}

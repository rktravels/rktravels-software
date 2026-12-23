import puppeteer from "puppeteer-core";
import { jsPDF } from "jspdf";
import fs from "fs";
import path from "path";
import {
  type InvoiceDisplaySettings,
  mergeInvoiceDisplaySettings,
} from "./invoice-settings";

export interface InvoicePdfParams {
  booking: any;
  entityData?: any;
  companyData?: any;
  invoiceSettings?: Partial<InvoiceDisplaySettings> | null;
  includeSignature?: boolean;
  qrImageUrl?: string;
}

interface ParticularItem {
  num: number;
  description: string;
  qty: number;
  rate: number;
  amount: number;
}

function formatInvoiceDate(d?: any): string {
  if (!d) return "17 Nov 2026";
  try {
    let dateObj: Date;
    if (typeof d === "string") {
      dateObj = new Date(d.includes("T") ? d : d + "T00:00:00");
    } else if (d.toDate && typeof d.toDate === "function") {
      dateObj = d.toDate();
    } else {
      dateObj = new Date(d);
    }
    if (isNaN(dateObj.getTime())) return String(d);
    const day = String(dateObj.getDate()).padStart(2, "0");
    const month = dateObj.toLocaleString("en-IN", { month: "short" });
    const year = dateObj.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return String(d);
  }
}

function cleanLocationName(loc?: string): string {
  if (!loc) return "";
  let s = loc.split(" — ")[0].split(" - ")[0].split(",")[0].trim();
  return s || loc.trim();
}

function numberToWordsINR(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded <= 0) return "INR Zero rupees only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  function convertTwoDigits(n: number): string {
    if (n === 0) return "";
    if (n < 20) return ones[n] + " ";
    return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + ones[n % 10] : "") + " ";
  }

  function convertGroup(n: number): string {
    let str = "";
    if (n >= 100) {
      str += ones[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }
    str += convertTwoDigits(n);
    return str;
  }

  let crore = Math.floor(rounded / 10000000);
  let remainder = rounded % 10000000;
  let lakh = Math.floor(remainder / 100000);
  remainder %= 100000;
  let thousand = Math.floor(remainder / 1000);
  let rest = remainder % 1000;

  let result = "";
  if (crore > 0) result += convertGroup(crore) + "Crore ";
  if (lakh > 0) result += convertGroup(lakh) + "Lakh ";
  if (thousand > 0) result += convertGroup(thousand) + "Thousand ";
  if (rest > 0) result += convertGroup(rest);

  return "INR " + result.trim() + " rupees only";
}

function computeInvoiceData({
  booking,
  entityData = {},
  companyData = {},
  invoiceSettings: settingsInput,
  includeSignature,
  qrImageUrl: customQrImageUrl,
}: InvoicePdfParams) {
  const settings = mergeInvoiceDisplaySettings(settingsInput);
  const shouldShowSignature = Boolean(
    includeSignature !== undefined ? includeSignature : booking?.isClosed
  );
  const supplierName =
    entityData?.legalName ||
    entityData?.entityName ||
    entityData?.name ||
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
  const supplierLogoUrl =
    typeof entityData?.logoUrl === "string" ? entityData.logoUrl : "";

  const billToName =
    companyData?.legalName ||
    companyData?.name ||
    booking.customerName ||
    booking.travelerName ||
    "Customer";

  const billToAddressParts = [
    companyData?.addressLine1,
    companyData?.addressLine2,
    companyData?.city,
    companyData?.pinCode,
  ]
    .map((v) => (typeof v === "string" ? v.trim() : v != null ? String(v).trim() : ""))
    .filter(Boolean);

  const billToAddress = (
    (typeof companyData?.address === "string" ? companyData.address.trim() : "") ||
    billToAddressParts.join(", ") ||
    (typeof booking?.customerAddress === "string" ? booking.customerAddress.trim() : "") ||
    (typeof booking?.billingAddress === "string" ? booking.billingAddress.trim() : "")
  ).trim();

  const travelerName = booking.travelerName || booking.customerName || "Customer";
  const travelerMobile = booking.travelerMobile || "";

  const billNo = booking.invoiceNumber || booking.bookingNumber || "INV20261102";
  const invoiceDateStr = formatInvoiceDate(booking.invoiceDate || booking.startDate || new Date());
  const bookingNumber = booking.bookingNumber || "BK202600001";

  const vehicleDisplay = booking.vehicleRegNumber || booking.vehicleCategory || "AP31TJ0203";
  const dutyPeriodStr = `${formatInvoiceDate(booking.startDate)} · ${
    booking.startTime || "08:00"
  } → ${booking.endTime || "21:00"}`;

  const startKm = booking.startingKm ?? 470977;
  const totalKm = booking.totalKm || (booking.endingKm ? Math.max(0, Number(booking.endingKm) - Number(startKm)) : 159);
  const endKm = booking.endingKm ?? (Number(startKm) + Number(totalKm));
  const totalHours = booking.totalHours || 13;
  const totalDays = booking.totalDays || 1;

  // Travelled points
  const travelledPoints: string[] = [];
  if (booking.fromLocation) {
    const f = cleanLocationName(booking.fromLocation);
    if (f) travelledPoints.push(f);
  }
  if (booking.travelledPlaces && booking.travelledPlaces.length > 0) {
    booking.travelledPlaces.forEach((p: string) => {
      const cp = cleanLocationName(p);
      if (cp && !travelledPoints.includes(cp)) travelledPoints.push(cp);
    });
  }
  if (booking.toLocation) {
    const t = cleanLocationName(booking.toLocation);
    if (t && !travelledPoints.includes(t)) travelledPoints.push(t);
  }

  const defaultBank =
    entityData?.bankAccounts?.find((b: any) => b.isDefault) ||
    entityData?.bankAccounts?.[0] || {
      bankName: "HDFC",
      accountHolderName: supplierName,
      accountNumber: "99992745274527",
      ifscCode: "HDFC0000568",
    };

  const effectiveUpiId =
    defaultBank?.upiId ||
    defaultBank?.upi ||
    entityData?.upiId ||
    entityData?.upi ||
    (entityData?.phoneForPrint || entityData?.mobileNumber || supplierPhone
      ? `${String(entityData?.phoneForPrint || entityData?.mobileNumber || supplierPhone).replace(/[^0-9]/g, "")}@upi`
      : "9948228877@upi");

  const bankWithQr = entityData?.bankAccounts?.find(
    (b: any) => b?.qrCodeUrl || b?.paymentQrUrl || b?.qrUrl || b?.qrImage || b?.qr
  );

  const RK_TRAVELS_DEFAULT_QR =
    "https://ik.imagekit.io/rktravels/entities/bank-qr/rk-payment-qr_mFqjzn9_W.PNG";

  const customQrUrl =
    customQrImageUrl ||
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
    RK_TRAVELS_DEFAULT_QR;

  const qrImageUrl =
    customQrUrl ||
    `https://api.qrserver.com/v1/create-qr-code/?size=150x150&margin=0&data=${encodeURIComponent(
      `upi://pay?pa=${effectiveUpiId}&pn=${encodeURIComponent(supplierName)}&cu=INR`
    )}`;

  const num = (v: unknown, fallback = 0): number => {
    const parsed = Number(v);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  // Particulars items calculation
  const items: ParticularItem[] = [];
  let itemCounter = 1;

  const baseFare = num(booking.baseFare) || 4000;
  if (settings.showBaseFare) {
    let baseDesc = `${booking.tariffType || "Local"}`;
    if (booking.tariffPackageName) {
      baseDesc += ` (${booking.tariffPackageName})`;
    } else if (booking.tariffType === "Local" || !booking.tariffType) {
      baseDesc += " (8 HOURS 80 KM)";
    }
    items.push({
      num: itemCounter++,
      description: baseDesc,
      qty: 1,
      rate: baseFare,
      amount: baseFare,
    });
  }

  const extraHoursCost = num(booking.extraHoursCost);
  if (settings.showExtraHours && extraHoursCost > 0) {
    const rate = num(booking.extraHoursRate) || 250;
    const hours = Math.round(extraHoursCost / rate);
    items.push({
      num: itemCounter++,
      description: `Extra Hours (${hours}h × ₹${rate})`,
      qty: 1,
      rate: extraHoursCost,
      amount: extraHoursCost,
    });
  }

  const extraKmCost = num(booking.extraKmCost);
  if (settings.showExtraKm && extraKmCost > 0) {
    const rate = num(booking.extraKmRate) || 20;
    const km = Math.round(extraKmCost / rate);
    items.push({
      num: itemCounter++,
      description: `Extra KM (${km}km × ₹${rate})`,
      qty: 1,
      rate: extraKmCost,
      amount: extraKmCost,
    });
  }

  const driverBataCost = num(booking.driverBataCost);
  if (settings.showDriverBata && driverBataCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Driver Bata",
      qty: 1,
      rate: driverBataCost,
      amount: driverBataCost,
    });
  }

  const nightHaltCost = num(booking.nightHaltCost) || num(booking.nightHalt);
  if (settings.showNightHalt && nightHaltCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Night Halt",
      qty: 1,
      rate: nightHaltCost,
      amount: nightHaltCost,
    });
  }

  if (
    settings.showFuelCharges &&
    booking.showFuelInInvoice &&
    (booking.fuelChargesCost || booking.fuelRatePerKm || booking.fuelPricePerLitre)
  ) {
    let fuelAmount = num(booking.fuelChargesCost);
    let desc = "Petrol / Fuel Charges";

    if (booking.vehicleMileageKmpl && booking.fuelPricePerLitre) {
      const mileage = num(booking.vehicleMileageKmpl);
      const pricePerL = num(booking.fuelPricePerLitre);
      const litres = mileage > 0 ? (Number(totalKm) / mileage).toFixed(1) : "0";
      desc = `Petrol / Fuel Charges (${totalKm}km ÷ ${mileage}km/l = ${litres}L × ₹${pricePerL}/L)`;
      if (!fuelAmount && mileage > 0) {
        fuelAmount = Math.round((Number(totalKm) / mileage) * pricePerL);
      }
    } else if (booking.fuelRatePerKm) {
      const fuelRate = num(booking.fuelRatePerKm);
      desc = `Petrol / Fuel Charges (${totalKm}km × ₹${fuelRate}/km)`;
      if (!fuelAmount) fuelAmount = Number(totalKm) * fuelRate;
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

  const tollsCost = num(booking.tolls);
  if (settings.showTolls && tollsCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Tolls",
      qty: 1,
      rate: tollsCost,
      amount: tollsCost,
    });
  }

  const parkingCost = num(booking.parking);
  if (settings.showParking && parkingCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Parking",
      qty: 1,
      rate: parkingCost,
      amount: parkingCost,
    });
  }

  const statePermitCost = num(booking.statePermit);
  if (settings.showStatePermit && statePermitCost > 0) {
    items.push({
      num: itemCounter++,
      description: "State Permit",
      qty: 1,
      rate: statePermitCost,
      amount: statePermitCost,
    });
  }

  const mealsCost = num(booking.meals);
  if (settings.showMeals && mealsCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Meals",
      qty: 1,
      rate: mealsCost,
      amount: mealsCost,
    });
  }

  const entryTaxCost = num(booking.interstateEntryTax);
  if (settings.showInterstateEntryTax && entryTaxCost > 0) {
    items.push({
      num: itemCounter++,
      description: "Interstate Entry Tax",
      qty: 1,
      rate: entryTaxCost,
      amount: entryTaxCost,
    });
  }

  const subtotalAmount = items.reduce((sum, i) => sum + num(i.amount), 0);
  const discountAmount = settings.showDiscount ? Math.max(0, num(booking.discount)) : 0;
  const totalInvoiceAmount = Math.max(0, subtotalAmount - discountAmount);
  const advancePaid = settings.showAdvancePaid ? num(booking.customerAdvance) : 0;
  const balancePayable = Math.max(0, totalInvoiceAmount - advancePaid);
  const amountInWords = numberToWordsINR(totalInvoiceAmount);

  return {
    settings,
    shouldShowSignature,
    supplierName,
    supplierAddress,
    supplierEmail,
    supplierPhone,
    supplierLogoUrl,
    billToName,
    billToAddress,
    travelerName,
    travelerMobile,
    billNo,
    invoiceDateStr,
    bookingNumber,
    vehicleDisplay,
    dutyPeriodStr,
    startKm,
    totalKm,
    endKm,
    totalHours,
    totalDays,
    travelledPoints,
    defaultBank,
    effectiveUpiId,
    qrImageUrl,
    items,
    subtotalAmount,
    discountAmount,
    totalInvoiceAmount,
    advancePaid,
    balancePayable,
    amountInWords,
  };
}

export function buildInvoiceHtml(params: InvoicePdfParams): string {
  const { entityData = {} } = params;
  const {
    settings,
    shouldShowSignature,
    supplierName,
    supplierAddress,
    supplierEmail,
    supplierPhone,
    supplierLogoUrl,
    billToName,
    billToAddress,
    travelerName,
    travelerMobile,
    billNo,
    invoiceDateStr,
    bookingNumber,
    vehicleDisplay,
    dutyPeriodStr,
    startKm,
    totalKm,
    endKm,
    totalHours,
    totalDays,
    travelledPoints,
    defaultBank,
    effectiveUpiId,
    qrImageUrl,
    items,
    subtotalAmount,
    discountAmount,
    totalInvoiceAmount,
    advancePaid,
    balancePayable,
    amountInWords,
  } = computeInvoiceData(params);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Invoice - ${billNo}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500&display=swap');
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: 'Sora', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    body {
      font-family: 'Sora', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      padding: 24px 30px;
      font-size: 12px;
      font-weight: 400;
      line-height: 1.45;
      -webkit-font-smoothing: antialiased;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
    }
    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .supplier-name {
      font-size: 24px;
      font-weight: 500;
      letter-spacing: -0.025em;
      color: #0f172a;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .supplier-address {
      font-size: 11px;
      color: #475569;
      margin-top: 4px;
      line-height: 1.35;
      max-width: 430px;
    }
    .supplier-contact {
      font-size: 11px;
      color: #475569;
      margin-top: 2px;
    }
    .invoice-title {
      font-size: 24px;
      font-weight: 500;
      color: #f16623;
      text-transform: uppercase;
      text-align: right;
      letter-spacing: -0.025em;
      line-height: 1.1;
    }
    .meta-row {
      text-align: right;
      font-size: 12px;
      margin-top: 3px;
    }
    .meta-label {
      color: #64748b;
      font-weight: 400;
      margin-right: 8px;
    }
    .meta-val {
      font-weight: 500;
      color: #0f172a;
    }
    /* Divider */
    .hr-main {
      border: none;
      border-top: 2.5px solid #0f172a;
      border-radius: 6px;
      margin: 12px 0 14px 0;
    }
    /* Two Cards Side by Side */
    .cards-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 12px;
    }
    .card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 12px;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .card-title {
      font-size: 10px;
      font-weight: 500;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .bill-name {
      font-size: 14px;
      font-weight: 500;
      color: #0f172a;
      text-transform: uppercase;
      margin-top: 3px;
    }
    .bill-address {
      font-size: 11px;
      color: #475569;
      margin-top: 4px;
      line-height: 1.4;
      min-height: 32px;
    }
    .bill-meta {
      border-top: 1px solid #f1f5f9;
      margin-top: 10px;
      padding-top: 8px;
      font-size: 11px;
    }
    .flex-between {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2px;
    }
    .trip-header {
      font-size: 10px;
      font-weight: 500;
      color: #334155;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .veh-duty {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 8px;
    }
    .sub-lbl {
      font-size: 9px;
      font-weight: 500;
      color: #94a3b8;
      text-transform: uppercase;
    }
    .veh-val {
      font-size: 14px;
      font-weight: 500;
      color: #0f172a;
      letter-spacing: -0.02em;
    }
    .duty-val {
      font-size: 11px;
      font-weight: 500;
      color: #0f172a;
      line-height: 1.3;
    }
    .badges-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin-bottom: 6px;
    }
    .badge {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px 4px;
      text-align: center;
    }
    .badge-num {
      font-size: 14px;
      font-weight: 500;
      color: #0f172a;
    }
    .badge-lbl {
      font-size: 9px;
      font-weight: 500;
      color: #94a3b8;
      text-transform: uppercase;
    }
    .odometer {
      font-size: 10px;
      color: #64748b;
      text-align: center;
    }
    /* Travelled Places */
    .travelled-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      margin-bottom: 12px;
    }
    .pill {
      display: inline-block;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 500;
      color: #1e293b;
      margin-right: 4px;
      margin-bottom: 2px;
    }
    .arrow {
      color: #f16623;
      font-weight: 500;
      margin: 0 4px 0 1px;
    }
    /* Table of Particulars */
    .table-box {
      border-top: 2px solid #0f172a;
      border-bottom: 2px solid #0f172a;
      border-radius: 6px;
      margin-bottom: 14px;
    }
    table.particulars {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    table.particulars th {
      border-bottom: 1px solid #cbd5e1;
      padding: 8px 10px;
      font-size: 10px;
      font-weight: 500;
      color: #334155;
      text-transform: uppercase;
    }
    table.particulars td {
      padding: 7px 10px;
      border-bottom: 1px solid #e2e8f0;
      font-weight: 400;
    }
    table.particulars tbody tr:last-child td {
      border-bottom: none;
    }
    /* Amount & Total */
    .totals-row {
      display: grid;
      grid-template-columns: 7fr 5fr;
      align-items: flex-start;
      margin-bottom: 14px;
      gap: 16px;
    }
    .words-val {
      font-size: 12px;
      font-weight: 500;
      color: #0f172a;
      margin-top: 3px;
      line-height: 1.4;
    }
    .total-bar {
      border-top: 2px solid #0f172a;
      border-bottom: 2px solid #0f172a;
      border-radius: 6px;
      padding: 6px 4px;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    .total-lbl {
      font-size: 14px;
      font-weight: 500;
      text-transform: uppercase;
      color: #0f172a;
    }
    .total-amt {
      font-size: 18px;
      font-weight: 500;
      color: #0f172a;
    }
    /* Bank & Signature */
    .footer-row {
      display: grid;
      grid-template-columns: 7fr 5fr;
      align-items: end;
      margin-top: 10px;
      gap: 16px;
    }
    .bank-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .bank-info {
      flex: 1;
    }
    .bank-info table {
      border-collapse: collapse;
      font-size: 11px;
      width: 100%;
    }
    .bank-info td {
      padding: 2px 0;
    }
    .bank-info td:first-child {
      color: #64748b;
      font-weight: 500;
      width: 54px;
    }
    .bank-info td:last-child {
      font-weight: 500;
      color: #0f172a;
    }
    .qr-container {
      text-align: center;
      padding: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      flex-shrink: 0;
    }
    .qr-img {
      width: 116px;
      height: 116px;
      object-fit: contain;
      background: #ffffff;
      border-radius: 6px;
      padding: 4px;
      display: block;
      margin: 0 auto;
    }
    .qr-lbl {
      font-size: 10px;
      font-weight: 500;
      color: #1e293b;
      margin-top: 4px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .sig-wrap {
      display: flex;
      justify-content: flex-end;
    }
    .sig-col {
      width: 200px;
      text-align: center;
    }
    .for-supplier {
      font-size: 12px;
      font-weight: 500;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .stamp-container {
      height: 96px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sig-line {
      border-top: 1px solid #94a3b8;
      border-radius: 6px;
      padding-top: 6px;
      font-size: 11px;
      font-weight: 500;
      color: #334155;
    }
    .disclaimer {
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 11px;
      font-weight: 500;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
  </style>
</head>
<body>
  <div class="sheet">
    
    <!-- 1. Header -->
    <div class="header" style="padding-top: 16px;">
      <div>
        ${
          settings.showEntityLogo && supplierLogoUrl
            ? `<img src="${supplierLogoUrl}" alt="${supplierName}" style="height: 44px; max-width: 170px; object-fit: contain; margin-bottom: 4px; display: block;" />`
            : ""
        }
        <div class="supplier-name">${supplierName}</div>
        ${
          settings.showEntityAddress
            ? `<div class="supplier-address">${supplierAddress}</div>
        <div class="supplier-contact">${supplierEmail}&nbsp;&middot;&nbsp;${supplierPhone}</div>`
            : ""
        }
      </div>
      <div>
        <div class="invoice-title">INVOICE</div>
        <div class="meta-row"><span class="meta-label">Bill No</span><span class="meta-val">${billNo}</span></div>
        <div class="meta-row"><span class="meta-label">Date</span><span class="meta-val">${invoiceDateStr}</span></div>
        <div class="meta-row"><span class="meta-label">Booking</span><span class="meta-val">${bookingNumber}</span></div>
      </div>
    </div>

    <hr class="hr-main" />

    <!-- 2. Side-by-Side Cards -->
    <div class="cards-row" style="${settings.showTripDetailsCard ? "" : "grid-template-columns: 1fr;"}">
      <!-- BILL TO -->
      <div class="card">
        <div>
          <div class="card-title">BILL TO</div>
          <div class="bill-name">${billToName}</div>
          ${settings.showBillToAddress && billToAddress ? `<div class="bill-address">${billToAddress}</div>` : ""}
        </div>
        ${
          settings.showTravelerDetails
            ? `<div class="bill-meta">
          <div class="flex-between">
            <span style="color:#64748b;">Traveler Name</span>
            <span style="color:#0f172a; font-weight:500;">${travelerName}</span>
          </div>
          ${
            travelerMobile
              ? `<div class="flex-between" style="margin-top:2px;">
                  <span style="color:#64748b;">Contact No</span>
                  <span style="color:#0f172a; font-weight:500;">${travelerMobile}</span>
                </div>`
              : ""
          }
        </div>`
            : ""
        }
      </div>

      ${
        settings.showTripDetailsCard
          ? `<!-- TRIP DETAILS -->
      <div class="card">
        <div class="trip-header">TRIP DETAILS</div>
        ${
          settings.showVehicle || settings.showDutyPeriod
            ? `<div class="veh-duty">
          ${
            settings.showVehicle
              ? `<div>
            <div class="sub-lbl">VEHICLE</div>
            <div class="veh-val">${vehicleDisplay}</div>
          </div>`
              : ""
          }
          ${
            settings.showDutyPeriod
              ? `<div>
            <div class="sub-lbl">DUTY PERIOD</div>
            <div class="duty-val">${dutyPeriodStr}</div>
          </div>`
              : ""
          }
        </div>`
            : ""
        }

        ${
          settings.showTripMetrics
            ? `<div class="badges-row">
          <div class="badge">
            <div class="badge-num">${totalKm}</div>
            <div class="badge-lbl">TOTAL KM</div>
          </div>
          <div class="badge">
            <div class="badge-num">${totalHours}</div>
            <div class="badge-lbl">HOURS</div>
          </div>
          <div class="badge">
            <div class="badge-num">${totalDays}</div>
            <div class="badge-lbl">DAY</div>
          </div>
        </div>`
            : ""
        }

        ${
          settings.showOdometer
            ? `<div class="odometer">Odometer <span style="color:#1e293b; font-weight:500;">${startKm}</span> → <span style="color:#1e293b; font-weight:500;">${endKm}</span></div>`
            : ""
        }
      </div>`
          : ""
      }
    </div>

    ${
      settings.showTravelledPlaces
        ? `<!-- 2b. Travelled Places -->
    <div class="travelled-box">
      <div class="card-title" style="color:#334155; margin-bottom: 5px;">TRAVELLED PLACES</div>
      <div>
        ${travelledPoints
          .map(
            (pt, idx) =>
              `${idx > 0 ? '<span class="arrow">&rarr;</span>' : ""}<span class="pill">${pt}</span>`
          )
          .join("")}
      </div>
    </div>`
        : ""
    }

    <!-- 3. Particulars Table -->
    <div class="table-box">
      <table class="particulars">
        <thead>
          <tr>
            <th style="width: 32px; text-align: center;">#</th>
            <th style="text-align: left;">PARTICULARS</th>
            <th style="width: 56px; text-align: center;">QTY</th>
            <th style="width: 115px; text-align: right;">RATE (₹)</th>
            <th style="width: 125px; text-align: right;">AMOUNT (₹)</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (it) => `
          <tr>
            <td style="text-align: center; color: #64748b;">${it.num}</td>
            <td style="font-weight: 500; color: #0f172a;">${it.description}</td>
            <td style="text-align: center; color: #334155;">${it.qty}</td>
            <td style="text-align: right; color: #1e293b;">${it.rate.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td style="text-align: right; font-weight: 500; color: #0f172a;">${it.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>

    <!-- 4. Amount in Words & Total -->
    <div class="totals-row">
      <div class="words-box">
        ${
          settings.showAmountInWords
            ? `<div class="card-title">AMOUNT IN WORDS</div>
        <div class="words-val">${amountInWords}</div>`
            : ""
        }
      </div>
      <div class="total-box">
        ${
          discountAmount > 0
            ? `<div style="font-size: 11px; margin-bottom: 6px;">
                <div style="display:flex; justify-content:space-between; color:#475569;">
                  <span>Subtotal</span>
                  <span>₹${subtotalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div style="display:flex; justify-content:space-between; color:#e11d48; font-weight:500; margin-top:2px;">
                  <span>Less: Discount</span>
                  <span>&minus; ₹${discountAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>`
            : ""
        }
        <div class="total-bar">
          <span class="total-lbl">TOTAL</span>
          <span class="total-amt">₹ ${totalInvoiceAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        ${
          advancePaid > 0
            ? `<div style="font-size: 11px; margin-top: 6px;">
                <div style="display:flex; justify-content:space-between; color:#059669;">
                  <span>Less: Advance Received</span>
                  <span>&minus; ₹${advancePaid.toLocaleString("en-IN")}</span>
                </div>
                <div style="display:flex; justify-content:space-between; font-weight:500; color:#0f172a; border-top:1px solid #e2e8f0; margin-top:3px; padding-top:3px;">
                  <span>Net Balance Payable</span>
                  <span style="color:#f16623;">₹${balancePayable.toLocaleString("en-IN")}</span>
                </div>
              </div>`
            : ""
        }
      </div>
    </div>

    ${
      settings.showBankDetails || settings.showSignature
        ? `<!-- 5. Bank Details & Signature -->
    <div class="footer-row">
      ${
        settings.showBankDetails
          ? `<div class="bank-card">
        <div class="bank-info">
          <div class="card-title" style="margin-bottom: 5px;">BANK ACCOUNT DETAILS</div>
          <table>
            <tr><td>Bank</td><td>${defaultBank.bankName || "HDFC"}</td></tr>
            <tr><td>Name</td><td>${defaultBank.accountHolderName || supplierName}</td></tr>
            <tr><td>A/C No</td><td style="letter-spacing: 0.03em;">${defaultBank.accountNumber || "99992745274527"}</td></tr>
            <tr><td>IFSC</td><td>${defaultBank.ifscCode || "HDFC0000568"}</td></tr>
            <tr><td>UPI ID</td><td style="color:#f16623;">${effectiveUpiId}</td></tr>
          </table>
        </div>
        ${
          settings.showPaymentQr
            ? `<div class="qr-container">
          <img src="${qrImageUrl}" alt="Payment QR" class="qr-img" />
          <div class="qr-lbl">SCAN &amp; PAY</div>
        </div>`
            : ""
        }
      </div>`
          : `<div></div>`
      }

      ${
        settings.showSignature
          ? `<div class="sig-wrap">
        <div class="sig-col">
        <div class="for-supplier">For ${supplierName}</div>
        <div class="stamp-container">
          ${
            shouldShowSignature
              ? entityData?.signatureUrl
                ? `<img src="${entityData.signatureUrl}" alt="Authorised Stamp / Signature" style="max-height: 92px; max-width: 170px; object-fit: contain;" />`
                : `<!-- Circular Blue Stamp Seal -->
          <svg width="76" height="76" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="46" fill="none" stroke="#1d4ed8" stroke-width="2.5" />
            <circle cx="50" cy="50" r="41" fill="none" stroke="#1d4ed8" stroke-width="1.2" />
            <path id="curveTop" d="M 18,50 A 32,32 0 0,1 82,50" fill="none" />
            <path id="curveBottom" d="M 82,50 A 32,32 0 0,1 18,50" fill="none" />
            <text font-family="Arial, sans-serif" font-size="8.5" font-weight="900" fill="#1d4ed8" letter-spacing="1.2">
              <textPath href="#curveTop" startOffset="50%" text-anchor="middle">RK TRAVELS</textPath>
            </text>
            <text font-family="Arial, sans-serif" font-size="7.5" font-weight="900" fill="#1d4ed8" letter-spacing="1.2">
              <textPath href="#curveBottom" startOffset="50%" text-anchor="middle">VIJAYAWADA</textPath>
            </text>
            <path d="M 28 54 Q 38 42, 52 46 T 72 48 M 42 38 Q 48 58, 54 62 Q 60 52, 68 56" fill="none" stroke="#1d4ed8" stroke-width="1.8" stroke-linecap="round" />
            <circle cx="20" cy="50" r="1.5" fill="#1d4ed8" />
            <circle cx="80" cy="50" r="1.5" fill="#1d4ed8" />
          </svg>`
              : `<!-- Signature omitted until closed by Super Admin -->`
          }
        </div>
        <div class="sig-line">Authorised Signatory</div>
      </div>
      </div>`
          : ""
      }
    </div>`
        : ""
    }

    ${
      settings.showDisclaimer
        ? `<!-- 6. Disclaimer -->
    <div class="disclaimer">
      NOTE : THIS IS A SYSTEM GENERATED REPORT AND DOES NOT REQUIRE ANY SIGNATURE.
    </div>`
        : ""
    }

  </div>
</body>
</html>`;
}

async function resolveImageAsBase64(url?: string | null): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith("data:")) return url;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const buffer = await res.arrayBuffer();
      const contentType = res.headers.get("content-type") || "image/png";
      return `data:${contentType};base64,${Buffer.from(buffer).toString("base64")}`;
    }
  } catch (e) {
    console.warn("Could not pre-fetch image to base64, falling back to original URL:", e);
  }
  return url;
}

function toPdfSafeText(input: string): string {
  return (input || "")
    .replace(/₹/g, "Rs. ")
    .replace(/→/g, "->")
    .replace(/·/g, "-")
    .replace(/–/g, "-")
    .replace(/−/g, "-")
    .replace(/×/g, "x");
}

function formatInrNum(n: unknown): string {
  const num = Number(n);
  const safe = Number.isFinite(num) ? num : 0;
  return safe.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function tryEmbedImage(
  doc: jsPDF,
  dataUrl: string | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return;
  try {
    const match = dataUrl.match(/^data:image\/(png|jpe?g|webp);base64,/i);
    if (!match) return;
    const fmt = match[1].toUpperCase() === "JPG" ? "JPEG" : match[1].toUpperCase();
    if (fmt === "WEBP") return; // jsPDF only natively supports PNG/JPEG
    doc.addImage(dataUrl, fmt, x, y, w, h);
  } catch (err) {
    console.warn("Could not embed image in jsPDF fallback:", err);
  }
}

function buildInvoicePdfWithJsPdf(params: InvoicePdfParams): Buffer {
  const data = computeInvoiceData(params);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  // 1. Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(toPdfSafeText(data.supplierName).toUpperCase(), margin, y);

  doc.setFontSize(16);
  doc.setTextColor(241, 102, 35);
  doc.text("INVOICE", pageWidth - margin, y, { align: "right" });

  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const addrLines = doc.splitTextToSize(toPdfSafeText(data.supplierAddress), 105);
  doc.text(addrLines, margin, y);
  const supplierContactY = y + addrLines.length * 4;
  doc.text(
    toPdfSafeText(`${data.supplierEmail} - ${data.supplierPhone}`),
    margin,
    supplierContactY
  );

  // Meta right
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Bill No: `, pageWidth - margin - 38, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(data.billNo, pageWidth - margin, y, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(`Date: `, pageWidth - margin - 38, y + 4.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(data.invoiceDateStr, pageWidth - margin, y + 4.5, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(`Booking: `, pageWidth - margin - 38, y + 9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(data.bookingNumber, pageWidth - margin, y + 9, { align: "right" });

  y = Math.max(supplierContactY + 5, y + 14);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // 2. Side-by-side Bill To & Trip Details
  const colGap = 4;
  const colW = (contentWidth - colGap) / 2;
  const boxHeight = 40;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, colW, boxHeight);
  doc.rect(margin + colW + colGap, y, colW, boxHeight);

  // Left: BILL TO
  let ly = y + 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text("BILL TO", margin + 3, ly);
  ly += 4.5;
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(toPdfSafeText(data.billToName).toUpperCase(), margin + 3, ly);
  ly += 4;
  if (data.settings.showBillToAddress && data.billToAddress) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const billAddrLines = doc.splitTextToSize(toPdfSafeText(data.billToAddress), colW - 6).slice(0, 3);
    doc.text(billAddrLines, margin + 3, ly);
  }
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    toPdfSafeText(`Traveler: ${data.travelerName}${data.travelerMobile ? ` (${data.travelerMobile})` : ""}`),
    margin + 3,
    y + boxHeight - 4
  );

  // Right: TRIP DETAILS
  const rx = margin + colW + colGap;
  let ry = y + 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text("TRIP DETAILS", rx + 3, ry);
  ry += 5;
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(toPdfSafeText(`Vehicle: ${data.vehicleDisplay}`), rx + 3, ry);
  ry += 4.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(toPdfSafeText(`Duty: ${data.dutyPeriodStr}`), rx + 3, ry);
  ry += 6;
  doc.setFont("helvetica", "bold");
  doc.text(
    `Total KM: ${data.totalKm}   |   Hours: ${data.totalHours}   |   Days: ${data.totalDays}`,
    rx + 3,
    ry
  );
  ry += 5;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(`Odometer: ${data.startKm} - ${data.endKm}`, rx + 3, ry);

  y += boxHeight + 4;

  // 2b. Travelled Places
  const travelledStr = toPdfSafeText(data.travelledPoints.join(" -> "));
  const travelledLines = doc.splitTextToSize(travelledStr, contentWidth - 6);
  const travelledBoxH = 8 + travelledLines.length * 4;
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, travelledBoxH);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text("TRAVELLED PLACES", margin + 3, y + 4.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(travelledLines, margin + 3, y + 9);
  y += travelledBoxH + 5;

  // 3. Particulars Table
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text("#", margin + 3, y);
  doc.text("PARTICULARS", margin + 12, y);
  doc.text("QTY", pageWidth - margin - 62, y, { align: "right" });
  doc.text("RATE (Rs.)", pageWidth - margin - 32, y, { align: "right" });
  doc.text("AMOUNT (Rs.)", pageWidth - margin - 2, y, { align: "right" });
  y += 2.5;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  for (const it of data.items) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(String(it.num), margin + 3, y);
    const descLines = doc.splitTextToSize(toPdfSafeText(it.description), 102);
    doc.text(descLines, margin + 12, y);
    doc.text(String(it.qty), pageWidth - margin - 62, y, { align: "right" });
    doc.text(formatInrNum(it.rate), pageWidth - margin - 32, y, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(formatInrNum(it.amount), pageWidth - margin - 2, y, { align: "right" });
    y += Math.max(6, descLines.length * 4 + 2);
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y - 2, pageWidth - margin, y - 2);
  }

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 4. Amount in Words & Totals
  const totalsStartY = y;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text("AMOUNT IN WORDS", margin, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  const wordsLines = doc.splitTextToSize(toPdfSafeText(data.amountInWords), 95);
  doc.text(wordsLines, margin, y + 4.5);

  const txLeft = pageWidth - margin - 72;
  const txRight = pageWidth - margin;
  let ty = totalsStartY;

  if (data.discountAmount > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text("Subtotal", txLeft, ty);
    doc.text(`Rs. ${formatInrNum(data.subtotalAmount)}`, txRight, ty, { align: "right" });
    ty += 4.5;
    doc.setTextColor(225, 29, 72);
    doc.text("Less: Discount", txLeft, ty);
    doc.text(`- Rs. ${formatInrNum(data.discountAmount)}`, txRight, ty, { align: "right" });
    ty += 4.5;
  }

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(txLeft, ty - 2, txRight, ty - 2);
  ty += 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text("TOTAL", txLeft, ty);
  doc.text(`Rs. ${formatInrNum(data.totalInvoiceAmount)}`, txRight, ty, { align: "right" });
  ty += 2.5;
  doc.line(txLeft, ty, txRight, ty);
  ty += 4.5;

  if (data.advancePaid > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(5, 150, 105);
    doc.text("Less: Advance Received", txLeft, ty);
    doc.text(`- Rs. ${data.advancePaid.toLocaleString("en-IN")}`, txRight, ty, { align: "right" });
    ty += 4.5;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(241, 102, 35);
    doc.text("Net Balance Payable", txLeft, ty);
    doc.text(`Rs. ${data.balancePayable.toLocaleString("en-IN")}`, txRight, ty, { align: "right" });
    ty += 4;
  }

  y = Math.max(totalsStartY + 18, ty + 6);

  // 5. Bank Details & Signature
  const bankH = 34;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, 120, bankH);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text("BANK ACCOUNT DETAILS", margin + 3, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`Bank: ${data.defaultBank.bankName || "INDIAN BANK"}`, margin + 3, y + 10);
  doc.text(`Name: ${data.defaultBank.accountHolderName || data.supplierName}`, margin + 3, y + 15);
  doc.text(`A/C No: ${data.defaultBank.accountNumber || "6755529918"}`, margin + 3, y + 20);
  doc.text(`IFSC: ${data.defaultBank.ifscCode || "IDIB000S142"}`, margin + 3, y + 25);
  doc.setTextColor(241, 102, 35);
  doc.text(`UPI: ${data.effectiveUpiId}`, margin + 3, y + 30);

  tryEmbedImage(doc, data.qrImageUrl, margin + 94, y + 4, 22, 22);
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("SCAN & PAY", margin + 105, y + 30, { align: "center" });

  // Signature block on right
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${toPdfSafeText(data.supplierName)}`, pageWidth - margin, y + 5, {
    align: "right",
  });
  if (data.shouldShowSignature) {
    if (params.entityData?.signatureUrl) {
      tryEmbedImage(doc, params.entityData.signatureUrl, pageWidth - margin - 35, y + 8, 35, 18);
    } else {
      doc.setDrawColor(29, 78, 216);
      doc.setTextColor(29, 78, 216);
      doc.circle(pageWidth - margin - 18, y + 17, 9);
      doc.setFontSize(6);
      doc.text("RK TRAVELS", pageWidth - margin - 18, y + 17.5, { align: "center" });
    }
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(pageWidth - margin - 42, y + 29, pageWidth - margin, y + 29);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Authorised Signatory", pageWidth - margin, y + 33, { align: "right" });

  y += bankH + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "NOTE : THIS IS A SYSTEM GENERATED REPORT AND DOES NOT REQUIRE ANY SIGNATURE.",
    pageWidth / 2,
    y,
    { align: "center" }
  );

  return Buffer.from(doc.output("arraybuffer"));
}

function findInstalledBrowserPath(): string | null {
  const envCandidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROME_EXECUTABLE_PATH,
    process.env.EDGE_EXECUTABLE_PATH,
  ].filter((p): p is string => Boolean(p && p.trim()));

  for (const p of envCandidates) {
    if (fs.existsSync(p)) return p;
  }

  if (process.platform === "win32") {
    const programFiles = process.env.PROGRAMFILES || "C:\\Program Files";
    const programFilesX86 = process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)";
    const localAppData = process.env.LOCALAPPDATA || "";

    const winCandidates = [
      path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
      localAppData ? path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe") : "",
      path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
      localAppData ? path.join(localAppData, "Microsoft", "Edge", "Application", "msedge.exe") : "",
      path.join(programFiles, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
      localAppData ? path.join(localAppData, "BraveSoftware", "Brave-Browser", "Application", "brave.exe") : "",
    ].filter(Boolean);

    for (const candidate of winCandidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
  } else if (process.platform === "darwin") {
    const macCandidates = [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];
    for (const candidate of macCandidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
  } else {
    const linuxCandidates = [
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/snap/bin/chromium",
      "/usr/bin/microsoft-edge",
    ];
    for (const candidate of linuxCandidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
  }

  return null;
}

async function launchHeadlessBrowser() {
  const launchArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--font-render-hinting=none",
  ];

  const execPath = findInstalledBrowserPath();
  if (execPath) {
    return puppeteer.launch({
      executablePath: execPath,
      headless: true,
      args: launchArgs,
    });
  }

  // Try OS Chrome channel if installed in a custom Windows/macOS location
  try {
    return await puppeteer.launch({
      channel: "chrome",
      headless: true,
      args: launchArgs,
    });
  } catch {
    // No Puppeteer-compatible browser channel found; caller falls back to jsPDF
  }

  return null;
}

export async function generateInvoicePdf(params: InvoicePdfParams): Promise<Buffer> {
  // Pre-resolve QR Code image as Base64 to guarantee 100% reliable rendering in headless Chrome / jsPDF
  const RK_TRAVELS_DEFAULT_QR =
    "https://ik.imagekit.io/rktravels/entities/bank-qr/rk-payment-qr_mFqjzn9_W.PNG";

  const bankWithQr = params.entityData?.bankAccounts?.find(
    (b: any) => b?.qrCodeUrl || b?.paymentQrUrl || b?.qrUrl || b?.qrImage || b?.qr
  );

  const rawQrUrl =
    params.qrImageUrl ||
    params.entityData?.paymentQrUrl ||
    params.entityData?.qrCodeUrl ||
    params.entityData?.qrUrl ||
    params.entityData?.paymentQr ||
    params.entityData?.qrImage ||
    params.entityData?.qr ||
    params.entityData?.upiQrUrl ||
    params.entityData?.bankAccounts?.[0]?.qrCodeUrl ||
    params.entityData?.bankAccounts?.[0]?.paymentQrUrl ||
    bankWithQr?.qrCodeUrl ||
    bankWithQr?.paymentQrUrl ||
    params.booking?.paymentQrUrl ||
    params.booking?.qrCodeUrl ||
    RK_TRAVELS_DEFAULT_QR;

  const base64Qr = await resolveImageAsBase64(rawQrUrl);

  let base64Signature = params.entityData?.signatureUrl;
  if (base64Signature && !base64Signature.startsWith("data:")) {
    base64Signature = await resolveImageAsBase64(base64Signature);
  }

  let base64Logo = params.entityData?.logoUrl;
  if (base64Logo && !base64Logo.startsWith("data:")) {
    base64Logo = await resolveImageAsBase64(base64Logo);
  }

  const enrichedEntity = {
    ...params.entityData,
    ...(base64Signature ? { signatureUrl: base64Signature } : {}),
    ...(base64Logo ? { logoUrl: base64Logo } : {}),
  };

  const resolvedParams: InvoicePdfParams = {
    ...params,
    entityData: enrichedEntity,
    qrImageUrl: base64Qr || rawQrUrl,
  };

  const html = buildInvoiceHtml(resolvedParams);

  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  try {
    browser = await launchHeadlessBrowser();
  } catch (launchErr) {
    console.warn("Puppeteer browser launch failed, falling back to jsPDF:", launchErr);
    browser = null;
  }

  if (!browser) {
    return buildInvoicePdfWithJsPdf(resolvedParams);
  }

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 15000 });

    // Ensure all images & Google Font (Sora) are loaded or time out cleanly
    await page.evaluate(async () => {
      const images = Array.from(document.querySelectorAll("img"));
      await Promise.race([
        Promise.all([
          ...images.map((img) => {
            if (img.complete) return;
            return new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            });
          }),
          document.fonts ? document.fonts.ready : Promise.resolve(),
        ]),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    });

    const pdfUint8Array = await page.pdf({
      format: "A4",
      printBackground: true,
      timeout: 20000,
      margin: {
        top: "8mm",
        bottom: "8mm",
        left: "8mm",
        right: "8mm",
      },
    });
    return Buffer.from(pdfUint8Array);
  } catch (pdfErr) {
    console.warn("Puppeteer PDF render failed, falling back to jsPDF:", pdfErr);
    return buildInvoicePdfWithJsPdf(resolvedParams);
  } finally {
    await browser.close().catch(() => {});
  }
}

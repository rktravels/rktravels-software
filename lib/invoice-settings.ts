export interface InvoiceDisplaySettings {
  // Header & Client
  showEntityLogo: boolean;
  showEntityAddress: boolean;
  showBillToAddress: boolean;
  showTravelerDetails: boolean;

  // Trip & Route Details
  showTripDetailsCard: boolean;
  showVehicle: boolean;
  showDutyPeriod: boolean;
  showTripMetrics: boolean;
  showOdometer: boolean;
  showTravelledPlaces: boolean;

  // Charges & Line Items
  showBaseFare: boolean;
  showExtraKm: boolean;
  showExtraHours: boolean;
  showDriverBata: boolean;
  showNightHalt: boolean;
  showFuelCharges: boolean;
  showTolls: boolean;
  showParking: boolean;
  showStatePermit: boolean;
  showMeals: boolean;
  showInterstateEntryTax: boolean;

  // Totals & Footer
  showAmountInWords: boolean;
  showDiscount: boolean;
  showAdvancePaid: boolean;
  showBankDetails: boolean;
  showPaymentQr: boolean;
  showSignature: boolean;
  showDisclaimer: boolean;
}

export const DEFAULT_INVOICE_DISPLAY_SETTINGS: InvoiceDisplaySettings = {
  showEntityLogo: true,
  showEntityAddress: true,
  showBillToAddress: true,
  showTravelerDetails: true,

  showTripDetailsCard: true,
  showVehicle: true,
  showDutyPeriod: true,
  showTripMetrics: true,
  showOdometer: true,
  showTravelledPlaces: true,

  showBaseFare: true,
  showExtraKm: true,
  showExtraHours: true,
  showDriverBata: true,
  showNightHalt: true,
  showFuelCharges: true,
  showTolls: true,
  showParking: true,
  showStatePermit: true,
  showMeals: true,
  showInterstateEntryTax: true,

  showAmountInWords: true,
  showDiscount: true,
  showAdvancePaid: true,
  showBankDetails: true,
  showPaymentQr: true,
  showSignature: true,
  showDisclaimer: true,
};

export interface InvoiceSettingOptionMeta {
  key: keyof InvoiceDisplaySettings;
  label: string;
  description: string;
}

export interface InvoiceSettingGroup {
  title: string;
  items: InvoiceSettingOptionMeta[];
}

export const INVOICE_SETTINGS_GROUPS: InvoiceSettingGroup[] = [
  {
    title: "Header & Client Details",
    items: [
      { key: "showEntityLogo", label: "Company / Entity Logo", description: "Display entity logo at top left of invoice" },
      { key: "showEntityAddress", label: "Entity Address & Contact", description: "Supplier address, email, and phone" },
      { key: "showBillToAddress", label: "Bill To Address", description: "Customer / company billing address" },
      { key: "showTravelerDetails", label: "Traveler Name & Contact", description: "Guest traveler name and mobile number" },
    ],
  },
  {
    title: "Trip & Route Details",
    items: [
      { key: "showTripDetailsCard", label: "Trip Details Card", description: "Entire Trip Details card section" },
      { key: "showVehicle", label: "Vehicle Number / Category", description: "Assigned vehicle registration or category" },
      { key: "showDutyPeriod", label: "Duty Period", description: "Trip start/end date and time" },
      { key: "showTripMetrics", label: "KM, Hours & Day Badges", description: "Total KM, Hours, and Days summary boxes" },
      { key: "showOdometer", label: "Odometer Readings", description: "Starting and ending odometer KM" },
      { key: "showTravelledPlaces", label: "Travelled Places", description: "From -> Via Cities -> To route trail" },
    ],
  },
  {
    title: "Charges & Line Items",
    items: [
      { key: "showBaseFare", label: "Base Fare", description: "Base package / tariff amount" },
      { key: "showExtraKm", label: "Extra KM Charges", description: "Extra distance rate & cost" },
      { key: "showExtraHours", label: "Extra Hours Charges", description: "Extra hours rate & cost" },
      { key: "showDriverBata", label: "Driver Bata", description: "Driver daily allowance / bata" },
      { key: "showNightHalt", label: "Night Halt", description: "Night halt charges" },
      { key: "showFuelCharges", label: "Fuel / Petrol Charges", description: "Exclusive fuel cost & mileage breakdown" },
      { key: "showTolls", label: "Toll Charges", description: "Highway & Fastag toll charges" },
      { key: "showParking", label: "Parking Charges", description: "Parking fee pass-through" },
      { key: "showStatePermit", label: "State Permit", description: "Interstate permit charges" },
      { key: "showMeals", label: "Meals", description: "Meal allowance / charges" },
      { key: "showInterstateEntryTax", label: "Interstate Entry Tax", description: "Border / state entry tax charges" },
    ],
  },
  {
    title: "Totals, Payment & Footer",
    items: [
      { key: "showAmountInWords", label: "Amount in Words", description: "INR total written in words" },
      { key: "showDiscount", label: "Discount & Subtotal", description: "Special concession / discount deduction" },
      { key: "showAdvancePaid", label: "Advance & Balance Payable", description: "Advance received & net balance payable" },
      { key: "showBankDetails", label: "Bank Account Details", description: "Bank name, A/C number, IFSC & UPI ID" },
      { key: "showPaymentQr", label: "Scan & Pay QR Code", description: "Payment QR image inside Bank Details" },
      { key: "showSignature", label: "Authorised Signatory / Stamp", description: "Signature block when booking is closed" },
      { key: "showDisclaimer", label: "System Generated Disclaimer", description: "Bottom system generated notice" },
    ],
  },
];

export function mergeInvoiceDisplaySettings(
  raw?: Partial<InvoiceDisplaySettings> | Record<string, unknown> | null
): InvoiceDisplaySettings {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_INVOICE_DISPLAY_SETTINGS };
  }
  const merged: InvoiceDisplaySettings = { ...DEFAULT_INVOICE_DISPLAY_SETTINGS };
  for (const key of Object.keys(DEFAULT_INVOICE_DISPLAY_SETTINGS) as Array<
    keyof InvoiceDisplaySettings
  >) {
    const val = (raw as Record<string, unknown>)[key];
    if (typeof val === "boolean") {
      merged[key] = val;
    }
  }
  return merged;
}

export async function fetchInvoiceDisplaySettings(): Promise<InvoiceDisplaySettings> {
  try {
    const { doc, getDoc } = await import("firebase/firestore");
    const { db } = await import("@/lib/firebase");
    const snap = await getDoc(doc(db, "settings", "invoiceConfig"));
    if (snap.exists()) {
      return mergeInvoiceDisplaySettings(snap.data());
    }
  } catch (err) {
    console.warn("Could not load invoice settings, using defaults:", err);
  }
  return { ...DEFAULT_INVOICE_DISPLAY_SETTINGS };
}

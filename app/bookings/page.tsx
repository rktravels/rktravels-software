"use client";

import { useState, useEffect, useMemo, Fragment, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  CalendarCheck,
  Plus,
  Search,
  MapPin,
  ArrowRight,
  User,
  Users,
  Building2,
  Layers,
  IndianRupee,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertCircle,
  PhoneCall,
  X,
  Clock,
  Banknote,
  QrCode,
  CreditCard,
  UserCheck,
  Calendar,
  Car,
  Navigation,
  ChevronRight,
  Eye,
  AlertTriangle,
  Check,
  History,
  Receipt,
  FileText,
  Info,
  DollarSign,
  Fuel,
  TrendingUp,
  Sparkles,
  MoreVertical,
  FileSpreadsheet,
  Coins,
  Mail,
  MessageSquare,
  Upload,
  ExternalLink,
  Settings,
} from "lucide-react";
import { IosSpinner } from "@/components/IosSpinner";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  deleteDoc,
  doc,
  setDoc,
  updateDoc,
  where,
  getDocs,
  getDoc,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { OffCanvas } from "@/components/OffCanvas";
import { AddLocationOffCanvas } from "@/components/AddLocationOffCanvas";
import { SearchableSelect, type SearchableSelectOption } from "@/components/SearchableSelect";
import { CustomDatePicker } from "@/components/CustomDatePicker";
import { CustomTimePicker } from "@/components/CustomTimePicker";
import { ALL_INDIA_STATES_DATA } from "@/lib/locations-data";
import { TaxInvoiceModal } from "@/components/TaxInvoiceModal";
import { Toast } from "@/components/Toast";
import TripSheetModal from "@/components/TripSheetModal";
import { generateNextInvoiceNumber, generateNextBookingNumber } from "@/lib/invoice-utils";
import {
  type InvoiceDisplaySettings,
  DEFAULT_INVOICE_DISPLAY_SETTINGS,
  INVOICE_SETTINGS_GROUPS,
  mergeInvoiceDisplaySettings,
} from "@/lib/invoice-settings";
import { useAuth } from "@/context/AuthContext";

// --- Types & Data Models ---

function WhatsAppIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
    </svg>
  );
}

function serializeBookingForApi(booking: any): any {
  if (!booking) return booking;
  const serialized: Record<string, any> = {};
  for (const [key, val] of Object.entries(booking)) {
    if (val === undefined) continue;
    if (
      val &&
      typeof val === "object" &&
      typeof (val as any).toDate === "function"
    ) {
      serialized[key] = (val as any).toDate().toISOString();
    } else if (
      val &&
      typeof val === "object" &&
      typeof (val as any).seconds === "number"
    ) {
      serialized[key] = new Date((val as any).seconds * 1000).toISOString();
    } else {
      serialized[key] = val;
    }
  }
  return serialized;
}

export type BookingStatus =
  | "New"
  | "Confirmed"
  | "Trip In Progress"
  | "Trip Completed"
  | "Invoice Generated"
  | "Invoice Sent";

export type PaymentStatus = "Unpaid" | "Partial" | "Paid";

export interface PaymentHistoryItem {
  id: string;
  date: string;
  time?: string;
  amount: number;
  paymentMode: "UPI" | "Cash" | "Card" | "Split" | "Advance" | string;
  referenceNumber?: string;
  notes?: string;
  splits?: {
    upi?: number;
    cash?: number;
    card?: number;
  };
  recordedAt?: string;
}

export interface PassengerItem {
  name: string;
  mobile?: string;
}

export interface TollReceiptItem {
  url: string;
  name: string;
  fileType: "pdf" | "image";
  uploadedAt?: string;
}

export interface BookingRecord {
  id: string;
  bookingNumber: string;

  // Client Type
  clientType?: "Company" | "Individual Customer";
  customerType?: "Company" | "Individual Customer";

  // Tab 1: Details
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  fromLocation: string;
  toLocation: string;
  entityId: string;
  entityName: string;
  customerId: string; // Company Id or Customer Id
  customerName: string; // Company Name or Customer Name
  vehicleCategory: string;
  tariffType?: "Local" | "Pickup & Drop" | "Day Rent" | "Outstation" | string;
  tariffPackageId?: string;
  tariffPackageName?: string;
  travelerName: string;
  travelerMobile: string;
  passengers?: PassengerItem[];

  // Tab 2: Trip Assignment
  durationText: string;
  totalDays: number;
  totalHours: number;
  totalMinutes: number;
  vehicleId?: string;
  vehicleRegNumber?: string;
  vehicleName?: string;
  driverId?: string;
  driverName?: string;
  driverMobile?: string;
  driverStatus?: string;
  startingKm: number;
  endingKm: number;
  totalKm: number;
  travelledPlaces: string[];
  notes?: string;

  // Tab 3: Charges (Pass-through + Advance + Discount)
  tolls: number;
  tollReceipts?: TollReceiptItem[];
  parking: number;
  statePermit: number;
  meals: number;
  interstateEntryTax: number;
  nightHalt: number;
  totalPassThrough: number;
  customerAdvance: number;
  discount?: number;

  // Tab 4: Invoice / Price Breakdown
  baseFare: number;
  extraKmRate: number;
  extraKmCost: number;
  extraHoursRate: number;
  extraHoursCost: number;
  driverBataCost: number;
  nightHaltCost: number;
  grossAmount: number;
  netAmount: number;
  receivedAmount: number;
  balanceAmount: number;

  // Invoice & Fuel Specifics
  invoiceNumber?: string;
  invoiceDate?: string;
  invoicePdfUrl?: string;
  invoicePdfUploadedAt?: any;
  fuelChargesCost?: number;
  fuelRatePerKm?: number;       // kept for backward compat (old bookings)
  vehicleMileageKmpl?: number;  // km per litre of assigned vehicle
  fuelPricePerLitre?: number;   // entity fuel rate (₹/litre) used at time of booking
  showFuelInInvoice?: boolean;

  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentHistory: PaymentHistoryItem[];

  // Close Booking & Signature Status
  isClosed?: boolean;
  closedAt?: any;
  closedBy?: string;

  // WhatsApp dispatch tracking (prevents duplicate automatic sends)
  whatsappSent?: {
    confirmed?: boolean;
    confirmedAt?: string;
    driver?: boolean;
    driverAt?: string;
    invoice?: boolean;
    invoiceAt?: string;
  };

  createdAt?: any;
  updatedAt?: any;
}

// Flat list of major cities for travelled places multi-select
const ALL_CITIES_LIST: string[] = Array.from(
  new Set(ALL_INDIA_STATES_DATA.flatMap((s) => s.cities))
).sort();

export default function BookingsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "admin";
  const [isClosingBooking, setIsClosingBooking] = useState(false);

  const [isOffCanvasOpen, setIsOffCanvasOpen] = useState(false);
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    "details" | "assignment" | "charges" | "invoice"
  >("details");

  // Collections data
  const [entities, setEntities] = useState<{ id: string; name: string }[]>([]);
  const [rawEntities, setRawEntities] = useState<any[]>([]);
  const [companies, setCompanies] = useState<
    { id: string; name: string; contactPerson?: string; mobile?: string }[]
  >([]);
  const [rawCompanies, setRawCompanies] = useState<any[]>([]);
  const [individualCustomers, setIndividualCustomers] = useState<
    { id: string; name: string; mobile?: string; email?: string }[]
  >([]);
  const [tariffs, setTariffs] = useState<any[]>([]);
  const [customerTariffs, setCustomerTariffs] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);

  // UI state
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [clientTypeFilter, setClientTypeFilter] = useState<string>("all");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAllocatingInvoice, setIsAllocatingInvoice] = useState(false);
  const [invoiceSettings, setInvoiceSettings] = useState<InvoiceDisplaySettings>(
    DEFAULT_INVOICE_DISPLAY_SETTINGS
  );
  const [isInvoiceSettingsOpen, setIsInvoiceSettingsOpen] = useState(false);
  const [draftInvoiceSettings, setDraftInvoiceSettings] = useState<InvoiceDisplaySettings>(
    DEFAULT_INVOICE_DISPLAY_SETTINGS
  );
  const [isSavingInvoiceSettings, setIsSavingInvoiceSettings] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // View Details Modal
  const [viewingBooking, setViewingBooking] = useState<BookingRecord | null>(null);

  // Invoice Modal
  const [invoiceBooking, setInvoiceBooking] = useState<BookingRecord | null>(null);

  // Trip Sheet Modal
  const [tripSheetBooking, setTripSheetBooking] = useState<BookingRecord | null>(null);

  // Collect Payment Modal
  const [collectingBooking, setCollectingBooking] = useState<BookingRecord | null>(
    null
  );
  const [collectDate, setCollectDate] = useState<string>(
    () => new Date().toISOString().split("T")[0]
  );
  const [collectAmount, setCollectAmount] = useState<string>("");
  const [collectMode, setCollectMode] = useState<"UPI" | "Cash" | "Card" | "Split">("UPI");
  const [splitUpi, setSplitUpi] = useState<string>("");
  const [splitCash, setSplitCash] = useState<string>("");
  const [splitCard, setSplitCard] = useState<string>("");
  const [collectRefNumber, setCollectRefNumber] = useState<string>("");
  const [collectNotes, setCollectNotes] = useState<string>("");
  const [collectError, setCollectError] = useState<string | null>(null);
  const [isCollectingPayment, setIsCollectingPayment] = useState(false);

  // Email Invoice Modal State
  const [emailBooking, setEmailBooking] = useState<BookingRecord | null>(null);
  const [emailRecipient, setEmailRecipient] = useState<string>("");
  const [emailSubject, setEmailSubject] = useState<string>("");
  const [emailCustomMessage, setEmailCustomMessage] = useState<string>("");
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  // WhatsApp Quick Dispatch Modal State
  const [whatsAppModalBooking, setWhatsAppModalBooking] = useState<BookingRecord | null>(null);
  const [whatsAppModalType, setWhatsAppModalType] = useState<"invoice" | "confirmed" | "driver">("confirmed");
  const [whatsAppModalPhone, setWhatsAppModalPhone] = useState<string>("");
  const [isSendingWhatsAppModal, setIsSendingWhatsAppModal] = useState<boolean>(false);
  const [whatsAppModalFeedback, setWhatsAppModalFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
    waMeUrl?: string;
  } | null>(null);
  const inFlightWhatsAppRef = useRef<Set<string>>(new Set());

  const markWhatsAppSent = async (
    bookingId: string,
    msgType: "confirmed" | "driver" | "invoice",
    persistToFirestore = true
  ) => {
    if (!bookingId) return;
    const sentAt = new Date().toISOString();
    const sentAtKey =
      msgType === "confirmed"
        ? "confirmedAt"
        : msgType === "driver"
        ? "driverAt"
        : "invoiceAt";

    if (persistToFirestore) {
      try {
        await updateDoc(doc(db, "bookings", bookingId), {
          [`whatsappSent.${msgType}`]: true,
          [`whatsappSent.${sentAtKey}`]: sentAt,
        });
      } catch (err) {
        console.warn(`Notice updating whatsappSent.${msgType}:`, err);
      }
    }

    const patchBooking = (b: BookingRecord): BookingRecord => ({
      ...b,
      whatsappSent: {
        ...(b.whatsappSent || {}),
        [msgType]: true,
        [sentAtKey]: sentAt,
      },
    });

    setBookings((prev) => prev.map((b) => (b.id === bookingId ? patchBooking(b) : b)));
    setViewingBooking((prev) => (prev && prev.id === bookingId ? patchBooking(prev) : prev));
    setWhatsAppModalBooking((prev) => (prev && prev.id === bookingId ? patchBooking(prev) : prev));
    setInvoiceBooking((prev) => (prev && prev.id === bookingId ? patchBooking(prev) : prev));
    setTripSheetBooking((prev) => (prev && prev.id === bookingId ? patchBooking(prev) : prev));
  };

  // =========================================================================
  // TAB 1: DETAILS STATE
  // =========================================================================
  const [clientType, setClientType] = useState<"Company" | "Individual Customer">("Company");
  const [startDate, setStartDate] = useState<string>(() =>
    new Date().toISOString().split("T")[0]
  );
  const [startTime, setStartTime] = useState<string>("09:00");
  const [endDate, setEndDate] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");
  const [fromLocation, setFromLocation] = useState("");
  const [toLocation, setToLocation] = useState("");
  const [dbLocations, setDbLocations] = useState<
    { id: string; name: string; state?: string; stateCode?: string; isActive?: boolean }[]
  >([]);
  const [addLocationTarget, setAddLocationTarget] = useState<"from" | "to" | null>(null);
  const [addLocationInitialName, setAddLocationInitialName] = useState("");

  const [selectedEntityId, setSelectedEntityId] = useState("");
  const [selectedEntityName, setSelectedEntityName] = useState("");

  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCustomerName, setSelectedCustomerName] = useState("");

  const [selectedVehicleCategory, setSelectedVehicleCategory] = useState("");
  const [selectedTariffType, setSelectedTariffType] = useState<
    "Local" | "Pickup & Drop" | "Day Rent" | "Outstation" | ""
  >("");

  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [selectedPackageName, setSelectedPackageName] = useState("");

  const [travelerName, setTravelerName] = useState("");
  const [travelerMobile, setTravelerMobile] = useState("");
  const [passengers, setPassengers] = useState<PassengerItem[]>([
    { name: "", mobile: "" },
  ]);

  const handleAddPassenger = () => {
    setPassengers((prev) => [...prev, { name: "", mobile: "" }]);
  };

  const handleRemovePassenger = (index: number) => {
    setPassengers((prev) => {
      if (prev.length <= 1) {
        setTravelerName("");
        setTravelerMobile("");
        return [{ name: "", mobile: "" }];
      }
      const updated = prev.filter((_, i) => i !== index);
      if (index === 0 && updated[0]) {
        setTravelerName(updated[0].name);
        setTravelerMobile(updated[0].mobile || "");
      }
      return updated;
    });
  };

  const handlePassengerChange = (
    index: number,
    field: "name" | "mobile",
    value: string
  ) => {
    setPassengers((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      if (index === 0) {
        if (field === "name") setTravelerName(value);
        if (field === "mobile") setTravelerMobile(value);
      }
      return updated;
    });
  };

  // =========================================================================
  // TAB 2: TRIP ASSIGNMENT STATE
  // =========================================================================
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [selectedVehicleReg, setSelectedVehicleReg] = useState("");
  const [selectedVehicleName, setSelectedVehicleName] = useState("");

  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [selectedDriverName, setSelectedDriverName] = useState("");
  const [selectedDriverMobile, setSelectedDriverMobile] = useState("");

  const [startingKm, setStartingKm] = useState<string>("");
  const [endingKm, setEndingKm] = useState<string>("");

  const [travelledPlaces, setTravelledPlaces] = useState<string[]>([]);
  const [citySearchQuery, setCitySearchQuery] = useState("");
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [cityMenuCoords, setCityMenuCoords] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    listMaxHeight: number;
  } | null>(null);
  const cityInputWrapperRef = useRef<HTMLDivElement>(null);
  const cityMenuRef = useRef<HTMLDivElement>(null);
  const [notes, setNotes] = useState("");

  // =========================================================================
  // TAB 3: CHARGES STATE (IMAGE REQUIREMENTS)
  // =========================================================================
  const [tolls, setTolls] = useState<string>("");
  const [tollReceipts, setTollReceipts] = useState<TollReceiptItem[]>([]);
  const [isUploadingToll, setIsUploadingToll] = useState(false);
  const [tollUploadError, setTollUploadError] = useState<string | null>(null);

  const handleUploadTollReceipts = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setTollUploadError(null);
    setIsUploadingToll(true);

    try {
      const uploadedItems: TollReceiptItem[] = [];
      for (const file of Array.from(files)) {
        const isPdf =
          file.type === "application/pdf" ||
          file.name.toLowerCase().endsWith(".pdf");
        const isImage =
          file.type.startsWith("image/") ||
          /\.(png|jpe?g|webp|gif|bmp|heic)$/i.test(file.name);

        if (!isPdf && !isImage) {
          throw new Error(
            `Unsupported file "${file.name}". Please upload PDF or Image files only.`
          );
        }

        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", "/tolls/rktravels");

        const res = await fetch("/api/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.url) {
          throw new Error(data.error || `Failed to upload ${file.name}`);
        }

        uploadedItems.push({
          url: data.url,
          name: file.name || data.name || "Toll Receipt",
          fileType: isPdf ? "pdf" : "image",
          uploadedAt: new Date().toISOString(),
        });
      }

      if (uploadedItems.length > 0) {
        setTollReceipts((prev) => [...prev, ...uploadedItems]);
      }
    } catch (err: any) {
      console.error("Toll receipt upload error:", err);
      setTollUploadError(err.message || "Failed to upload toll receipt.");
    } finally {
      setIsUploadingToll(false);
    }
  };
  const [parking, setParking] = useState<string>("");
  const [statePermit, setStatePermit] = useState<string>("");
  const [meals, setMeals] = useState<string>("");
  const [interstateEntryTax, setInterstateEntryTax] = useState<string>("");
  const [nightHalt, setNightHalt] = useState<string>("");
  const [customerAdvance, setCustomerAdvance] = useState<string>("");
  const [discount, setDiscount] = useState<string>("");

  // =========================================================================
  // TAB 4: INVOICE / STATUS
  // =========================================================================
  const [bookingStatus, setBookingStatus] = useState<BookingStatus>("New");
  const [overridePaymentStatus, setOverridePaymentStatus] = useState<
    PaymentStatus | null
  >(null);

  // Action Popover Menu (3 vertical dots - rendered via Portal on top of everything)
  const [activeActionMenu, setActiveActionMenu] = useState<{
    booking: BookingRecord;
    rect: DOMRect;
    placeAbove: boolean;
  } | null>(null);
  const closeMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const openActionMenu = (booking: BookingRecord, element: HTMLElement) => {
    if (closeMenuTimeoutRef.current) {
      clearTimeout(closeMenuTimeoutRef.current);
      closeMenuTimeoutRef.current = null;
    }
    const rect = element.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < 220 && rect.top > spaceBelow;
    setActiveActionMenu({
      booking,
      rect,
      placeAbove,
    });
  };

  const closeActionMenuWithDelay = () => {
    if (closeMenuTimeoutRef.current) {
      clearTimeout(closeMenuTimeoutRef.current);
    }
    closeMenuTimeoutRef.current = setTimeout(() => {
      setActiveActionMenu(null);
    }, 180);
  };

  const cancelCloseActionMenu = () => {
    if (closeMenuTimeoutRef.current) {
      clearTimeout(closeMenuTimeoutRef.current);
      closeMenuTimeoutRef.current = null;
    }
  };

  // Portal positioning & outside-click handling for Travelled Places multi-select
  useEffect(() => {
    if (!showCityDropdown) return;

    const updateCityPos = () => {
      if (!cityInputWrapperRef.current) return;
      const rect = cityInputWrapperRef.current.getBoundingClientRect();
      const margin = 8;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(rect.width, vw - margin * 2);
      const left = Math.min(Math.max(margin, rect.left), vw - width - margin);
      const spaceBelow = vh - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow;
      const avail = Math.max(120, openUpward ? spaceAbove : spaceBelow);
      const listMaxHeight = Math.min(220, Math.max(100, avail - 36));

      if (openUpward) {
        setCityMenuCoords({ left, width, bottom: vh - rect.top + 4, listMaxHeight });
      } else {
        setCityMenuCoords({ left, width, top: rect.bottom + 4, listMaxHeight });
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !cityInputWrapperRef.current?.contains(target) &&
        !cityMenuRef.current?.contains(target)
      ) {
        setShowCityDropdown(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCityDropdown(false);
    };

    updateCityPos();
    window.addEventListener("scroll", updateCityPos, true);
    window.addEventListener("resize", updateCityPos);
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", updateCityPos, true);
      window.removeEventListener("resize", updateCityPos);
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showCityDropdown]);

  // Close popover when clicking outside, scrolling anywhere, or resizing
  useEffect(() => {
    if (!activeActionMenu) return;
    const handleClose = () => {
      if (closeMenuTimeoutRef.current) {
        clearTimeout(closeMenuTimeoutRef.current);
        closeMenuTimeoutRef.current = null;
      }
      setActiveActionMenu(null);
    };
    window.addEventListener("scroll", handleClose, true);
    window.addEventListener("resize", handleClose);
    window.addEventListener("click", handleClose);
    return () => {
      window.removeEventListener("scroll", handleClose, true);
      window.removeEventListener("resize", handleClose);
      window.removeEventListener("click", handleClose);
    };
  }, [activeActionMenu]);

  // -------------------------------------------------------------------------
  // 1. Subscribe to Entities / Travels
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubEntities: (() => void) | null = null;
    let unsubTravels: (() => void) | null = null;
    try {
      let entitiesList: any[] = [];
      let travelsList: any[] = [];

      const syncAllEntities = () => {
        const combinedMap = new Map<string, any>();
        // Add travels first so entities collection takes precedence
        travelsList.forEach((t) => combinedMap.set(t.id, t));
        entitiesList.forEach((e) => combinedMap.set(e.id, e));

        const all = Array.from(combinedMap.values());
        setRawEntities(all);

        const entMap = new Map<string, string>();
        all.forEach((item) => {
          const name =
            item.tradeName || item.legalName || item.entityName || item.travelName || "RK Travels";
          entMap.set(item.id, name);
        });
        setEntities(
          Array.from(entMap.entries()).map(([id, name]) => ({ id, name }))
        );
      };

      unsubEntities = onSnapshot(collection(db, "entities"), (snap) => {
        entitiesList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        syncAllEntities();
      });

      unsubTravels = onSnapshot(collection(db, "travels"), (snap) => {
        travelsList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        syncAllEntities();
      });
    } catch (err) {
      console.warn("Entities listener notice:", err);
    }
    return () => {
      if (unsubEntities) unsubEntities();
      if (unsubTravels) unsubTravels();
    };
  }, []);

  // -------------------------------------------------------------------------
  // 2. Subscribe to Companies (Customers)
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubComps: (() => void) | null = null;
    try {
      const q = query(collection(db, "companies"), orderBy("createdAt", "desc"));
      unsubComps = onSnapshot(
        q,
        (snap) => {
          const rawList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setRawCompanies(rawList);
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data.companyName || data.legalName || data.tradeName || "Unnamed Company",
              contactPerson: data.officeContactName || data.contactPerson || "",
              mobile: data.officeContactPhone || data.mobile || "",
            };
          });
          setCompanies(list);
        },
        (err) => {
          console.warn("Companies fallback:", err);
          getDocs(collection(db, "companies")).then((snap) => {
            const rawList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            setRawCompanies(rawList);
            const list = snap.docs.map((d) => ({
              id: d.id,
              name: d.data().companyName || d.data().legalName || "Unnamed Company",
              contactPerson: d.data().officeContactName || "",
              mobile: d.data().officeContactPhone || "",
            }));
            setCompanies(list);
          });
        }
      );
    } catch (err) {
      console.warn("Companies error:", err);
    }
    return () => {
      if (unsubComps) unsubComps();
    };
  }, []);

  // -------------------------------------------------------------------------
  // 0. Subscribe to Global Invoice Display Settings (settings/invoiceConfig)
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubSettings: (() => void) | null = null;
    try {
      unsubSettings = onSnapshot(doc(db, "settings", "invoiceConfig"), (snap) => {
        if (snap.exists()) {
          setInvoiceSettings(mergeInvoiceDisplaySettings(snap.data()));
        } else {
          setInvoiceSettings({ ...DEFAULT_INVOICE_DISPLAY_SETTINGS });
        }
      });
    } catch (err) {
      console.warn("Invoice settings listener notice:", err);
    }
    return () => {
      if (unsubSettings) unsubSettings();
    };
  }, []);

  const handleOpenInvoiceSettings = () => {
    if (!isSuperAdmin) return;
    setDraftInvoiceSettings({ ...invoiceSettings });
    setIsInvoiceSettingsOpen(true);
  };

  const handleSaveInvoiceSettings = async () => {
    if (!isSuperAdmin) return;
    setIsSavingInvoiceSettings(true);
    try {
      await setDoc(
        doc(db, "settings", "invoiceConfig"),
        {
          ...draftInvoiceSettings,
          updatedAt: serverTimestamp(),
          updatedBy: user?.name || "Super Admin",
        },
        { merge: true }
      );
      setInvoiceSettings({ ...draftInvoiceSettings });
      setIsInvoiceSettingsOpen(false);
      setFeedback({
        type: "success",
        message: "Invoice display settings saved successfully!",
      });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: unknown) {
      console.error("Failed to save invoice settings:", err);
      const msg = err instanceof Error ? err.message : "Failed to save invoice settings.";
      setFeedback({ type: "error", message: msg });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setIsSavingInvoiceSettings(false);
    }
  };

  // -------------------------------------------------------------------------
  // 3. Subscribe to Tariffs
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubTariffs: (() => void) | null = null;
    try {
      const q = query(collection(db, "tariffs"), orderBy("createdAt", "desc"));
      unsubTariffs = onSnapshot(q, (snap) => {
        setTariffs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      });
    } catch (err) {
      console.warn("Tariffs notice:", err);
    }
    return () => {
      if (unsubTariffs) unsubTariffs();
    };
  }, []);

  // -------------------------------------------------------------------------
  // 3B. Subscribe to Individual Customers & Customer Tariffs
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubCustomers: (() => void) | null = null;
    let unsubCustTariffs: (() => void) | null = null;
    try {
      unsubCustomers = onSnapshot(collection(db, "customers"), (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name || data.customerName || "Customer",
            mobile: data.mobile || data.phone || "",
            email: data.email || "",
          };
        });
        setIndividualCustomers(list);
      });

      unsubCustTariffs = onSnapshot(collection(db, "customer_tariffs"), (snap) => {
        setCustomerTariffs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      });
    } catch (err) {
      console.warn("Customer data listeners notice:", err);
    }
    return () => {
      if (unsubCustomers) unsubCustomers();
      if (unsubCustTariffs) unsubCustTariffs();
    };
  }, []);

  // -------------------------------------------------------------------------
  // 4. Subscribe to Vehicles
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubVehicles: (() => void) | null = null;
    try {
      const q = query(collection(db, "vehicles"), orderBy("createdAt", "desc"));
      unsubVehicles = onSnapshot(q, (snap) => {
        setVehicles(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      });
    } catch (err) {
      console.warn("Vehicles notice:", err);
    }
    return () => {
      if (unsubVehicles) unsubVehicles();
    };
  }, []);

  // -------------------------------------------------------------------------
  // 5. Subscribe to Drivers
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubDrivers: (() => void) | null = null;
    try {
      const q = query(collection(db, "drivers"), orderBy("createdAt", "desc"));
      unsubDrivers = onSnapshot(q, (snap) => {
        setDrivers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      });
    } catch (err) {
      console.warn("Drivers notice:", err);
    }
    return () => {
      if (unsubDrivers) unsubDrivers();
    };
  }, []);

  // -------------------------------------------------------------------------
  // 6. Subscribe to Bookings
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubBookings: (() => void) | null = null;
    try {
      const q = query(collection(db, "bookings"), orderBy("createdAt", "desc"));
      unsubBookings = onSnapshot(
        q,
        (snap) => {
          const list: BookingRecord[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BookingRecord, "id">),
          }));
          setBookings(list);
          setLoading(false);
        },
        (err) => {
          console.warn("Bookings listener fallback:", err);
          getDocs(collection(db, "bookings")).then((snap) => {
            const list: BookingRecord[] = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<BookingRecord, "id">),
            }));
            setBookings(list);
            setLoading(false);
          });
        }
      );
    } catch (err) {
      console.warn("Bookings notice:", err);
      setLoading(false);
    }
    return () => {
      if (unsubBookings) unsubBookings();
    };
  }, []);

  // -------------------------------------------------------------------------
  // 7. Subscribe to Locations
  // -------------------------------------------------------------------------
  useEffect(() => {
    let unsubLocations: (() => void) | null = null;
    try {
      const q = query(collection(db, "locations"), orderBy("name", "asc"));
      unsubLocations = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data.name || data.cityName || "",
              state: data.state || data.stateName || "",
              stateCode: data.stateCode || "",
              isActive: data.isActive !== false,
            };
          });
          setDbLocations(list);
        },
        () => {
          getDocs(collection(db, "locations"))
            .then((snap) => {
              const list = snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  name: data.name || data.cityName || "",
                  state: data.state || data.stateName || "",
                  stateCode: data.stateCode || "",
                  isActive: data.isActive !== false,
                };
              });
              setDbLocations(list);
            })
            .catch((err) => console.warn("Locations fallback notice:", err));
        }
      );
    } catch (err) {
      console.warn("Locations query error:", err);
    }
    return () => {
      if (unsubLocations) unsubLocations();
    };
  }, []);

  // -------------------------------------------------------------------------
  // Location Options for Dropdowns (From & To)
  // -------------------------------------------------------------------------
  const locationOptions = useMemo<SearchableSelectOption[]>(() => {
    const map = new Map<string, SearchableSelectOption>();

    // 1. All-India standard state cities from master data
    ALL_INDIA_STATES_DATA.forEach((st) => {
      st.cities.forEach((cityName) => {
        const key = cityName.toLowerCase().trim();
        if (!map.has(key)) {
          map.set(key, {
            value: cityName,
            label: cityName,
            subLabel: st.name,
            badge: st.code,
            badgeColor: st.code === "TS" || st.code === "AP" ? "amber" : "slate",
          });
        }
      });
    });

    // 2. Hub locations & popular local destinations (airports, stations, key hubs)
    const hubs = [
      { name: "RGIA Shamshabad Airport", sub: "Hyderabad, Telangana", code: "Airport" },
      { name: "Secunderabad Railway Station", sub: "Hyderabad, Telangana", code: "Station" },
      { name: "Hyderabad Deccan Nampally Station", sub: "Hyderabad, Telangana", code: "Station" },
      { name: "Kacheguda Railway Station", sub: "Hyderabad, Telangana", code: "Station" },
      { name: "Gachibowli Financial District", sub: "Hyderabad, Telangana", code: "IT Hub" },
      { name: "Hitec City / Madhapur", sub: "Hyderabad, Telangana", code: "IT Hub" },
      { name: "Banjara Hills", sub: "Hyderabad, Telangana", code: "City" },
      { name: "Jubilee Hills", sub: "Hyderabad, Telangana", code: "City" },
      { name: "Begumpet Airport", sub: "Hyderabad, Telangana", code: "Airport" },
      { name: "Miyapur Metro Station", sub: "Hyderabad, Telangana", code: "Metro" },
      { name: "LB Nagar Cross Roads", sub: "Hyderabad, Telangana", code: "Junction" },
    ];
    hubs.forEach((hub) => {
      map.set(hub.name.toLowerCase().trim(), {
        value: hub.name,
        label: hub.name,
        subLabel: hub.sub,
        badge: hub.code,
        badgeColor: "blue",
      });
    });

    // 3. User master locations from database
    dbLocations.forEach((loc) => {
      if (loc.name && loc.isActive !== false) {
        const key = loc.name.toLowerCase().trim();
        map.set(key, {
          value: loc.name,
          label: loc.name,
          subLabel: loc.state || undefined,
          badge: loc.stateCode || undefined,
          badgeColor: "green",
        });
      }
    });

    // 4. Preserve currently entered values if custom
    if (fromLocation && !map.has(fromLocation.toLowerCase().trim())) {
      map.set(fromLocation.toLowerCase().trim(), {
        value: fromLocation,
        label: fromLocation,
        subLabel: "Custom Location",
      });
    }
    if (toLocation && !map.has(toLocation.toLowerCase().trim())) {
      map.set(toLocation.toLowerCase().trim(), {
        value: toLocation,
        label: toLocation,
        subLabel: "Custom Location",
      });
    }

    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [dbLocations, fromLocation, toLocation]);

  // -------------------------------------------------------------------------
  // Auto-fill First Entity if None Selected
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!selectedEntityId && entities.length > 0) {
      setSelectedEntityId(entities[0].id);
      setSelectedEntityName(entities[0].name);
    }
  }, [entities, selectedEntityId]);

  // -------------------------------------------------------------------------
  // Find Active Tariff for Selected Company or Individual Customer
  // -------------------------------------------------------------------------
  const activeCompanyTariff = useMemo(() => {
    if (!selectedCustomerName) return null;

    if (clientType === "Individual Customer") {
      // Common default customer tariff for ALL individual customers!
      const defaultCust =
        customerTariffs.find(
          (t) =>
            t.id === "default_customer_tariff" ||
            t.isDefault === true ||
            t.customerName?.toLowerCase().includes("default") ||
            t.tariffName?.toLowerCase().includes("default")
        ) ||
        customerTariffs.find((t) => t.status === "Active") ||
        customerTariffs[0];
      if (defaultCust) return defaultCust;

      // Fallback to standard tariff if customer tariffs collection not yet seeded
      const stdFallback = tariffs.find(
        (t) => t.customerName?.toLowerCase().includes("standard") && t.status === "Active"
      );
      return stdFallback || tariffs[0] || null;
    }

    // 1. Look for specific company tariff
    const matched = tariffs.find(
      (t) =>
        t.customerName?.toLowerCase() === selectedCustomerName.toLowerCase() &&
        t.status === "Active"
    );
    if (matched) return matched;

    // 2. Fallback to "Standard" active tariff
    const standard = tariffs.find(
      (t) =>
        t.customerName?.toLowerCase() === "standard" && t.status === "Active"
    );
    return standard || null;
  }, [selectedCustomerName, clientType, tariffs, customerTariffs]);

  // Vehicle Categories enabled in that Tariff
  const availableTariffCategories = useMemo(() => {
    if (!activeCompanyTariff) return [];
    if (Array.isArray(activeCompanyTariff.selectedCategories)) {
      return activeCompanyTariff.selectedCategories;
    }
    return [];
  }, [activeCompanyTariff]);

  // When Company changes, select first available vehicle category
  useEffect(() => {
    if (availableTariffCategories.length > 0) {
      if (
        !selectedVehicleCategory ||
        !availableTariffCategories.includes(selectedVehicleCategory)
      ) {
        setSelectedVehicleCategory(availableTariffCategories[0]);
      }
    } else {
      setSelectedVehicleCategory("");
    }
  }, [availableTariffCategories, selectedVehicleCategory]);

  // Available Tariff Types (Duty Types) enabled for this customer
  const availableTariffTypes = useMemo(() => {
    if (!activeCompanyTariff) return [];
    const types: ("Local" | "Pickup & Drop" | "Day Rent" | "Outstation")[] = [];

    if (activeCompanyTariff.localDuty?.enabled) types.push("Local");
    if (
      activeCompanyTariff.pickupDropDuty?.offerAirport ||
      activeCompanyTariff.pickupDropDuty?.offerRailway
    ) {
      types.push("Pickup & Drop");
    }
    if (activeCompanyTariff.dayRentDuty?.enabled) types.push("Day Rent");
    if (activeCompanyTariff.outstationDuty?.enabled) types.push("Outstation");

    return types;
  }, [activeCompanyTariff]);

  // When availableTariffTypes change, reset selectedTariffType only if current selection is invalid
  useEffect(() => {
    if (selectedTariffType && !availableTariffTypes.includes(selectedTariffType)) {
      setSelectedTariffType("");
      setSelectedPackageId("");
      setSelectedPackageName("");
    }
  }, [availableTariffTypes, selectedTariffType]);

  // Packages list based on selectedTariffType
  const availablePackages = useMemo(() => {
    if (!activeCompanyTariff) return [];

    if (selectedTariffType === "Local") {
      const pkgs = activeCompanyTariff.localDuty?.packages || [];
      return pkgs.map((p: any) => ({
        id: p.id,
        name: p.packageName,
        rates: p.rates || {},
      }));
    }

    if (selectedTariffType === "Pickup & Drop") {
      const res: { id: string; name: string; rates: any }[] = [];
      if (activeCompanyTariff.pickupDropDuty?.offerAirport) {
        res.push({
          id: "airport-transfer",
          name: "Airport Transfer",
          rates: activeCompanyTariff.pickupDropDuty.airportRates || {},
        });
      }
      if (activeCompanyTariff.pickupDropDuty?.offerRailway) {
        res.push({
          id: "railway-transfer",
          name: "Railway Transfer",
          rates: activeCompanyTariff.pickupDropDuty.railwayRates || {},
        });
      }
      return res;
    }

    if (selectedTariffType === "Day Rent") {
      return [
        {
          id: "day-rent-12hrs",
          name: "12 Hours Day Rent",
          rates: activeCompanyTariff.dayRentDuty?.rates || {},
        },
        {
          id: "day-rent-24hrs",
          name: "24 Hours Day Rent",
          rates: activeCompanyTariff.dayRentDuty?.rates || {},
        },
      ];
    }

    if (selectedTariffType === "Outstation") {
      return [
        {
          id: "outstation-trip",
          name: "Outstation Trip",
          rates: activeCompanyTariff.outstationDuty?.rates || {},
        },
      ];
    }

    return [];
  }, [activeCompanyTariff, selectedTariffType]);

  // Reset package only if current selection is invalid for newly computed availablePackages
  useEffect(() => {
    if (availablePackages.length === 0) {
      if (selectedPackageId) {
        setSelectedPackageId("");
        setSelectedPackageName("");
      }
    } else if (
      selectedPackageId &&
      !availablePackages.some((p: any) => p.id === selectedPackageId)
    ) {
      setSelectedPackageId("");
      setSelectedPackageName("");
    }
  }, [availablePackages, selectedPackageId]);

  // -------------------------------------------------------------------------
  // Duration Calculation: Days, Hours, Minutes
  // -------------------------------------------------------------------------
  const calculatedDuration = useMemo(() => {
    if (!startDate || !startTime || !endDate || !endTime) {
      return { totalDays: 0, totalHours: 0, totalMinutes: 0, text: "0 Mins" };
    }
    const start = new Date(`${startDate}T${startTime}`);
    const end = new Date(`${endDate}T${endTime}`);
    const diffMs = Math.max(0, end.getTime() - start.getTime());
    const totalMinutes = Math.floor(diffMs / (1000 * 60));

    const totalDays = Math.floor(totalMinutes / (24 * 60));
    const totalHours = Math.floor((totalMinutes % (24 * 60)) / 60);
    const mins = totalMinutes % 60;

    const parts: string[] = [];
    if (totalDays > 0) parts.push(`${totalDays} Day${totalDays > 1 ? "s" : ""}`);
    if (totalHours > 0) parts.push(`${totalHours} Hr${totalHours > 1 ? "s" : ""}`);
    if (mins > 0 || parts.length === 0) parts.push(`${mins} Min${mins > 1 ? "s" : ""}`);

    return {
      totalDays,
      totalHours,
      totalMinutes,
      text: parts.join(", "),
    };
  }, [startDate, startTime, endDate, endTime]);

  // -------------------------------------------------------------------------
  // Total KM Calculation
  // -------------------------------------------------------------------------
  const startKmNum = Math.max(0, Number(startingKm) || 0);
  const endKmNum = Math.max(0, Number(endingKm) || 0);
  const calculatedTotalKm = useMemo(() => {
    if (endKmNum > 0 && endKmNum >= startKmNum) {
      return endKmNum - startKmNum;
    }
    return 0;
  }, [startKmNum, endKmNum]);

  // -------------------------------------------------------------------------
  // Vehicle & Driver Overlap / Occupancy Check
  // -------------------------------------------------------------------------
  const isTimeOverlapping = (
    bookingStart: string,
    bookingEnd: string,
    newStart: string,
    newEnd: string
  ) => {
    const bStart = new Date(bookingStart).getTime();
    const bEnd = new Date(bookingEnd).getTime();
    const nStart = new Date(newStart).getTime();
    const nEnd = new Date(newEnd).getTime();
    return nStart < bEnd && nEnd > bStart;
  };

  const newTripStartIso = `${startDate}T${startTime || "00:00"}:00`;
  const newTripEndIso = endDate
    ? `${endDate}T${endTime || "23:59"}:00`
    : newTripStartIso;

  // Occupied Vehicles & Drivers for this window
  const occupiedVehicleIds = useMemo(() => {
    const set = new Set<string>();
    if (!startDate || !endDate) return set;
    bookings.forEach((b) => {
      if (b.bookingStatus === "Trip Completed") return;
      if (b.vehicleId && b.startDate && b.endDate) {
        const bStart = `${b.startDate}T${b.startTime || "00:00"}:00`;
        const bEnd = `${b.endDate}T${b.endTime || "23:59"}:00`;
        if (isTimeOverlapping(bStart, bEnd, newTripStartIso, newTripEndIso)) {
          set.add(b.vehicleId);
        }
      }
    });
    return set;
  }, [bookings, newTripStartIso, newTripEndIso, startDate, endDate]);

  const occupiedDriverIds = useMemo(() => {
    const set = new Set<string>();
    if (!startDate || !endDate) return set;
    bookings.forEach((b) => {
      if (b.bookingStatus === "Trip Completed") return;
      if (b.driverId && b.startDate && b.endDate) {
        const bStart = `${b.startDate}T${b.startTime || "00:00"}:00`;
        const bEnd = `${b.endDate}T${b.endTime || "23:59"}:00`;
        if (isTimeOverlapping(bStart, bEnd, newTripStartIso, newTripEndIso)) {
          set.add(b.driverId);
        }
      }
    });
    return set;
  }, [bookings, newTripStartIso, newTripEndIso, startDate, endDate]);

  // Available vehicles in the selected vehicle category
  const filteredVehicles = useMemo(() => {
    if (!selectedVehicleCategory) return [];
    const catLower = selectedVehicleCategory.toLowerCase();
    return vehicles.filter((v) => {
      const vCat = String(v.category || "").toLowerCase();
      // Match category name ignoring whitespace & (A/C) suffix differences
      const match =
        catLower.includes(vCat) ||
        vCat.includes(catLower) ||
        vCat.replace(/\s+/g, "").includes(catLower.replace(/\s+/g, ""));
      return match;
    });
  }, [vehicles, selectedVehicleCategory]);

  // -------------------------------------------------------------------------
  // Pricing Calculation from Tariff
  // -------------------------------------------------------------------------
  const pricingBreakdown = useMemo(() => {
    let baseFare = 0;
    let includedHours = 0;
    let includedKm = 0;
    let extraKmRate = 0;
    let extraHoursRate = 0;
    let driverBataCost = 0;
    let nightHaltCost = 0;

    const cat = selectedVehicleCategory;

    if (activeCompanyTariff && cat) {
      if (selectedTariffType === "Local") {
        const pkg = activeCompanyTariff.localDuty?.packages?.find(
          (p: any) => p.id === selectedPackageId
        );
        if (pkg?.rates?.[cat]) {
          baseFare = Number(pkg.rates[cat].baseFare) || 0;
          driverBataCost = Number(pkg.rates[cat].driverBata) || 0;
        }
        // Parse included hours and km from package title (e.g. "4 HOURS 40 KM")
        if (selectedPackageName) {
          const hrMatch = selectedPackageName.match(/(\d+)\s*H/i);
          const kmMatch = selectedPackageName.match(/(\d+)\s*K/i);
          if (hrMatch) includedHours = parseInt(hrMatch[1], 10);
          if (kmMatch) includedKm = parseInt(kmMatch[1], 10);
        }
        extraKmRate =
          Number(activeCompanyTariff.localDuty?.extraRates?.extraPerKm?.[cat]) || 0;
        extraHoursRate =
          Number(activeCompanyTariff.localDuty?.extraRates?.extraPerHour?.[cat]) || 0;
      } else if (selectedTariffType === "Pickup & Drop") {
        const rateBlock =
          selectedPackageId === "airport-transfer"
            ? activeCompanyTariff.pickupDropDuty?.airportRates
            : activeCompanyTariff.pickupDropDuty?.railwayRates;
        if (rateBlock) {
          baseFare = Number(rateBlock.fare?.[cat]) || 0;
          includedHours = Number(rateBlock.includedHours?.[cat]) || 2;
          includedKm = Number(rateBlock.includedKm?.[cat]) || 30;
          extraKmRate = Number(rateBlock.extraPerKm?.[cat]) || 0;
          extraHoursRate = Number(rateBlock.waitingPerHour?.[cat]) || 0;
        }
      } else if (selectedTariffType === "Day Rent") {
        const drRates = activeCompanyTariff.dayRentDuty?.rates;
        if (drRates) {
          const settings = activeCompanyTariff.tariffSettings;
          const dayMode = settings?.dayRentDayMode || "24hour";
          const dayHours = Number(settings?.dayRentDayHours) || 24;
          const graceMins = Number(settings?.dayRentGraceMinutes) ?? 30;

          // Compute number of days based on settings
          let daysCount = 1;
          if (calculatedDuration.totalMinutes > 0) {
            if (dayMode === "calendar") {
              const dStart = new Date(startDate);
              const dEnd = new Date(endDate);
              const diffMs = Math.max(0, dEnd.getTime() - dStart.getTime());
              const calDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);
              daysCount = calDays;
            } else {
              // 24-hour rolling with grace
              const effectiveMinutes = Math.max(0, calculatedDuration.totalMinutes - graceMins);
              daysCount = Math.max(1, Math.ceil(effectiveMinutes / (dayHours * 60)));
            }
          }

          const dailyBaseFare =
            selectedPackageId === "day-rent-24hrs"
              ? Number(drRates.dayRent24Hrs?.[cat]) || 0
              : Number(drRates.dayRent12Hrs?.[cat]) || 0;
          const dailyBata =
            selectedPackageId === "day-rent-24hrs"
              ? Number(drRates.driverBata24Hrs?.[cat]) || 0
              : Number(drRates.driverBata12Hrs?.[cat]) || 0;

          baseFare = dailyBaseFare * daysCount;
          driverBataCost = dailyBata * daysCount;
          nightHaltCost = (Number(drRates.nightHaltPerNight?.[cat]) || 0) * Math.max(0, daysCount - 1);
        }
      } else if (selectedTariffType === "Outstation") {
        const osRates = activeCompanyTariff.outstationDuty?.rates;
        if (osRates) {
          const settings = activeCompanyTariff.tariffSettings;
          const graceMins = Number(settings?.outstationGraceMinutes) ?? 60;

          // Outstation days count with grace period
          let daysCount = 1;
          if (calculatedDuration.totalMinutes > 0) {
            const effectiveMinutes = Math.max(0, calculatedDuration.totalMinutes - graceMins);
            daysCount = Math.max(1, Math.ceil(effectiveMinutes / (24 * 60)));
          }

          const slabKm = (Number(osRates.baseKmSlab?.[cat]) || 300) * daysCount;
          const perKm = Number(osRates.perKmCharge?.[cat]) || 0;
          baseFare = slabKm * perKm;
          includedKm = slabKm;
          extraKmRate = perKm;
          driverBataCost = (Number(osRates.driverBataPerDay?.[cat]) || 0) * daysCount;
          nightHaltCost = (Number(osRates.nightHaltPerNight?.[cat]) || 0) * Math.max(0, daysCount - 1);
        }
      }
    }

    // Extra KM
    const extraKm = Math.max(0, calculatedTotalKm - includedKm);
    const extraKmCost = extraKm * extraKmRate;

    // Extra Hours
    const actualHours = calculatedDuration.totalDays * 24 + calculatedDuration.totalHours;
    const extraHours = Math.max(0, actualHours - includedHours);
    const extraHoursCost = extraHours * extraHoursRate;

    // Pass-through Charges (Matching user's Image)
    const tollVal = Math.max(0, Number(tolls) || 0);
    const parkVal = Math.max(0, Number(parking) || 0);
    const statePermitVal = Math.max(0, Number(statePermit) || 0);
    const mealsVal = Math.max(0, Number(meals) || 0);
    const interstateTaxVal = Math.max(0, Number(interstateEntryTax) || 0);
    const nightHaltVal = Math.max(0, Number(nightHalt) || 0);
    const totalPassThrough =
      tollVal + parkVal + statePermitVal + mealsVal + interstateTaxVal + nightHaltVal;

    // Fuel Charges policy calculation
    let dutyFuelConfig: any = null;
    if (activeCompanyTariff) {
      if (selectedTariffType === "Local") {
        dutyFuelConfig = activeCompanyTariff.localDuty?.fuelConfig;
      } else if (selectedTariffType === "Pickup & Drop") {
        dutyFuelConfig = activeCompanyTariff.pickupDropDuty?.fuelConfig;
      } else if (selectedTariffType === "Day Rent") {
        dutyFuelConfig = activeCompanyTariff.dayRentDuty?.fuelConfig;
      } else if (selectedTariffType === "Outstation") {
        dutyFuelConfig = activeCompanyTariff.outstationDuty?.fuelConfig;
      }
    }

    const isFuelExclusive =
      dutyFuelConfig?.fuelType === "Exclusive" ||
      (!dutyFuelConfig?.fuelType && selectedTariffType === "Day Rent");

    // --- Mileage-based fuel cost ---
    // 1. Find vehicle mileage km/l from assigned vehicle record (or first matching category vehicle for preview)
    const assignedVehicle =
      vehicles.find((v: any) => v.id === selectedVehicleId) ||
      vehicles.find(
        (v: any) =>
          v.category?.toLowerCase() === selectedVehicleCategory?.toLowerCase() &&
          Number(v.mileageKmpl) > 0
      );
    const vehicleMileageKmpl = Number(assignedVehicle?.mileageKmpl) || 0;

    // 2. Find entity's active fuel rate and pick price matching the vehicle's fuel type
    const entityRecord =
      rawEntities.find(
        (e: any) =>
          e.id === selectedEntityId ||
          e.legalName === selectedEntityName ||
          e.tradeName === selectedEntityName ||
          e.entityName === selectedEntityName
      ) || rawEntities[0];
    const activeFuelRate = entityRecord?.fuelRates?.find(
      (fr: any) => fr.isCurrentActive
    ) ?? entityRecord?.fuelRates?.[entityRecord?.fuelRates?.length - 1] ?? null;

    // Map vehicle fuelType → entity fuel rate field
    const vehicleFuelType = (assignedVehicle?.fuelType || "Diesel").toLowerCase();
    let fuelPricePerLitre = 0;
    if (activeFuelRate) {
      if (vehicleFuelType === "diesel")  fuelPricePerLitre = Number(activeFuelRate.dieselPrice)  || 0;
      else if (vehicleFuelType === "petrol") fuelPricePerLitre = Number(activeFuelRate.petrolPrice) || 0;
      else if (vehicleFuelType === "cng")    fuelPricePerLitre = Number(activeFuelRate.cngPrice)    || 0;
      else if (vehicleFuelType === "ev")     fuelPricePerLitre = Number(activeFuelRate.evRate)      || 0;
      else if (vehicleFuelType === "hybrid") fuelPricePerLitre = Number(activeFuelRate.hybridRate)  || 0;
      else fuelPricePerLitre = Number(activeFuelRate.dieselPrice) || 0;
    }

    // 3. Calculate: litres consumed = totalKm / mileage, cost = litres × price/litre
    let fuelChargesCost = 0;
    let fuelRatePerKm = 0; // derived effective per-km for display
    if (isFuelExclusive && vehicleMileageKmpl > 0 && fuelPricePerLitre > 0) {
      const litresConsumed = calculatedTotalKm / vehicleMileageKmpl;
      fuelChargesCost = Math.round(litresConsumed * fuelPricePerLitre);
      fuelRatePerKm = calculatedTotalKm > 0 ? fuelChargesCost / calculatedTotalKm : 0;
    } else if (isFuelExclusive && dutyFuelConfig?.fuelRatePerKm) {
      // Fallback: old-style fixed per-km rate if mileage/entity rate not available
      fuelRatePerKm = Number(dutyFuelConfig.fuelRatePerKm) || 0;
      fuelChargesCost = calculatedTotalKm * fuelRatePerKm;
    }
    const showFuelInInvoice = isFuelExclusive && (dutyFuelConfig?.showFuelInInvoice !== false);

    // Customer Advance & Discount
    const advanceVal = Math.max(0, Number(customerAdvance) || 0);
    const discountVal = Math.max(0, Number(discount) || 0);

    const grossAmount =
      baseFare +
      extraKmCost +
      extraHoursCost +
      driverBataCost +
      nightHaltCost +
      fuelChargesCost +
      totalPassThrough;

    const netBilled = Math.max(0, grossAmount - discountVal);
    const netAmount = Math.max(0, netBilled - advanceVal);

    return {
      baseFare,
      includedHours,
      includedKm,
      actualHours,
      extraKmRate,
      extraKm,
      extraKmCost,
      extraHoursRate,
      extraHours,
      extraHoursCost,
      driverBataCost,
      nightHaltCost,
      manualNightHaltCost: nightHaltVal,
      isFuelExclusive,
      fuelChargesCost,
      fuelRatePerKm,
      vehicleMileageKmpl,
      fuelPricePerLitre,
      showFuelInInvoice,
      tollsAmount: tollVal,
      parkingAmount: parkVal,
      statePermitAmount: statePermitVal,
      mealsAmount: mealsVal,
      interstateTaxAmount: interstateTaxVal,
      totalPassThrough,
      grossAmount,
      discount: discountVal,
      netBilled,
      customerAdvance: advanceVal,
      netAmount,
    };
  }, [
    activeCompanyTariff,
    selectedVehicleCategory,
    selectedTariffType,
    selectedPackageId,
    selectedPackageName,
    calculatedTotalKm,
    calculatedDuration,
    tolls,
    parking,
    statePermit,
    meals,
    interstateEntryTax,
    nightHalt,
    customerAdvance,
    discount,
    selectedVehicleId,
    vehicles,
    rawEntities,
    selectedEntityId,
  ]);

  // Derived Payment Status
  const autoPaymentStatus: PaymentStatus = useMemo(() => {
    if (overridePaymentStatus) return overridePaymentStatus;
    const advance = pricingBreakdown.customerAdvance;
    const billedTotal = Math.max(0, pricingBreakdown.grossAmount - (pricingBreakdown.discount || 0));
    if (billedTotal === 0 && advance === 0) return "Unpaid";
    if (advance === 0) return "Unpaid";
    if (advance >= billedTotal && billedTotal > 0) return "Paid";
    return "Partial";
  }, [overridePaymentStatus, pricingBreakdown.customerAdvance, pricingBreakdown.grossAmount, pricingBreakdown.discount]);

  // -------------------------------------------------------------------------
  // Handle Open Add Booking OffCanvas
  // -------------------------------------------------------------------------
  const handleOpenAddBooking = () => {
    setEditingBookingId(null);
    setActiveTab("details");
    const today = new Date().toISOString().split("T")[0];
    setStartDate(today);
    setStartTime("09:00");
    setEndDate("");
    setEndTime("");
    setFromLocation("");
    setToLocation("");
    setClientType("Company");
    if (companies.length > 0) {
      setSelectedCustomerId(companies[0].id);
      setSelectedCustomerName(companies[0].name);
      const pName = companies[0].contactPerson || companies[0].name || "";
      const pMob = companies[0].mobile || "";
      setTravelerName(pName);
      setTravelerMobile(pMob);
      setPassengers([{ name: pName, mobile: pMob }]);
    } else {
      setSelectedCustomerId("");
      setSelectedCustomerName("");
      setTravelerName("");
      setTravelerMobile("");
      setPassengers([{ name: "", mobile: "" }]);
    }
    setSelectedVehicleId("");
    setSelectedVehicleReg("");
    setSelectedVehicleName("");
    setSelectedDriverId("");
    setSelectedDriverName("");
    setSelectedDriverMobile("");
    setSelectedTariffType("");
    setSelectedPackageId("");
    setSelectedPackageName("");
    setStartingKm("");
    setEndingKm("");
    setTravelledPlaces([]);
    setCitySearchQuery("");
    setShowCityDropdown(false);
    setNotes("");
    setTolls("");
    setTollReceipts([]);
    setTollUploadError(null);
    setParking("");
    setStatePermit("");
    setMeals("");
    setInterstateEntryTax("");
    setNightHalt("");
    setCustomerAdvance("");
    setDiscount("");
    setBookingStatus("New");
    setOverridePaymentStatus(null);
    setIsOffCanvasOpen(true);
  };

  // -------------------------------------------------------------------------
  // Handle Open Edit Booking OffCanvas
  // -------------------------------------------------------------------------
  const handleOpenEditBooking = (booking: BookingRecord) => {
    setEditingBookingId(booking.id);
    setActiveTab("details");
    setStartDate(booking.startDate || "");
    setStartTime(booking.startTime || "09:00");
    setEndDate(booking.endDate || "");
    setEndTime(booking.endTime || "18:00");
    setFromLocation(booking.fromLocation || "");
    setToLocation(booking.toLocation || "");
    setClientType(booking.clientType || booking.customerType || "Company");
    setSelectedEntityId(booking.entityId || "");
    setSelectedEntityName(booking.entityName || "");
    setSelectedCustomerId(booking.customerId || "");
    setSelectedCustomerName(booking.customerName || "");
    setTravelerName(booking.travelerName || "");
    setTravelerMobile(booking.travelerMobile || "");
    if (booking.passengers && Array.isArray(booking.passengers) && booking.passengers.length > 0) {
      setPassengers(
        booking.passengers.map((p) => ({
          name: p.name || "",
          mobile: p.mobile || "",
        }))
      );
    } else if (booking.travelerName) {
      const parts = booking.travelerName.split(",").map((s) => s.trim()).filter(Boolean);
      if (parts.length > 1) {
        setPassengers(
          parts.map((pName, idx) => ({
            name: pName,
            mobile: idx === 0 ? booking.travelerMobile || "" : "",
          }))
        );
      } else {
        setPassengers([{ name: booking.travelerName, mobile: booking.travelerMobile || "" }]);
      }
    } else {
      setPassengers([{ name: "", mobile: "" }]);
    }
    setSelectedVehicleCategory(booking.vehicleCategory || "Sedan");
    setSelectedTariffType((booking.tariffType as any) || "");
    setSelectedPackageId(booking.tariffPackageId || "");
    setSelectedPackageName(booking.tariffPackageName || "");
    setSelectedVehicleId(booking.vehicleId || "");
    setSelectedVehicleReg(booking.vehicleRegNumber || "");
    setSelectedVehicleName(booking.vehicleName || "");
    setSelectedDriverId(booking.driverId || "");
    setSelectedDriverName(booking.driverName || "");
    setSelectedDriverMobile(booking.driverMobile || "");
    setStartingKm(
      booking.startingKm && Number(booking.startingKm) > 0
        ? String(booking.startingKm)
        : ""
    );
    setEndingKm(
      booking.endingKm && Number(booking.endingKm) > 0
        ? String(booking.endingKm)
        : ""
    );
    setTravelledPlaces(Array.isArray(booking.travelledPlaces) ? booking.travelledPlaces : []);
    setCitySearchQuery("");
    setShowCityDropdown(false);
    setNotes(booking.notes || "");
    setTolls(booking.tolls ? String(booking.tolls) : "");
    setTollReceipts(Array.isArray(booking.tollReceipts) ? booking.tollReceipts : []);
    setTollUploadError(null);
    setParking(booking.parking ? String(booking.parking) : "");
    setStatePermit(booking.statePermit ? String(booking.statePermit) : "");
    setMeals(booking.meals ? String(booking.meals) : "");
    setInterstateEntryTax(booking.interstateEntryTax ? String(booking.interstateEntryTax) : "");
    setNightHalt(booking.nightHalt ? String(booking.nightHalt) : "");
    setCustomerAdvance(booking.customerAdvance ? String(booking.customerAdvance) : "");
    setDiscount(booking.discount ? String(booking.discount) : "");
    setBookingStatus(booking.bookingStatus || "New");
    setOverridePaymentStatus(booking.paymentStatus || null);
    setIsOffCanvasOpen(true);
  };

  // -------------------------------------------------------------------------
  // Delete Booking
  // -------------------------------------------------------------------------
  const handleDeleteBooking = async (booking: BookingRecord) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete booking ${booking.bookingNumber}? This action cannot be undone.`
    );
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "bookings", booking.id));
      setFeedback({
        type: "success",
        message: `Booking ${booking.bookingNumber} deleted successfully.`,
      });
      if (viewingBooking?.id === booking.id) {
        setViewingBooking(null);
      }
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      console.error("Error deleting booking:", err);
      alert("Failed to delete booking: " + (err.message || "Unknown error"));
    }
  };

  // -------------------------------------------------------------------------
  // Step 1 Validation Helper
  // -------------------------------------------------------------------------
  const validateStep1Details = (): boolean => {
    if (!startDate) {
      setActiveTab("details");
      alert("Please select start date.");
      return false;
    }
    if (!startTime) {
      setActiveTab("details");
      alert("Please select start time.");
      return false;
    }
    if (!fromLocation.trim()) {
      setActiveTab("details");
      alert("Please enter From (pickup) location.");
      return false;
    }
    if (!selectedEntityId) {
      setActiveTab("details");
      alert("Please select an operating entity.");
      return false;
    }
    if (!clientType) {
      setActiveTab("details");
      alert("Please select a client type.");
      return false;
    }
    if (!selectedCustomerName) {
      setActiveTab("details");
      alert(`Please select a ${clientType === "Individual Customer" ? "individual customer" : "company"}.`);
      return false;
    }
    if (!selectedVehicleCategory) {
      setActiveTab("details");
      alert("Please select a vehicle category.");
      return false;
    }
    const hasPassengerName =
      passengers.some((p) => p.name.trim() !== "") || travelerName.trim() !== "";
    if (!hasPassengerName) {
      setActiveTab("details");
      alert("Please enter passenger / traveler name.");
      return false;
    }
    return true;
  };

  // -------------------------------------------------------------------------
  // Save Booking Submission
  // -------------------------------------------------------------------------
  const handleSaveBookingSubmit = async () => {
    // Step 1: Mandatory core details validation
    if (!validateStep1Details()) {
      return;
    }

    // Step 2: Validate odometer only if both starting and ending KM are provided
    if (startingKm && endingKm) {
      const sKm = Number(startingKm);
      const eKm = Number(endingKm);
      if (!isNaN(sKm) && !isNaN(eKm) && eKm < sKm) {
        setActiveTab("assignment");
        alert("Ending KM cannot be less than Starting KM.");
        return;
      }
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const now = new Date();
      let bookingNumber = "";
      if (!editingBookingId) {
        let allBookingsForSeq: { bookingNumber?: string }[] = bookings;
        try {
          const snap = await getDocs(collection(db, "bookings"));
          const fresh = snap.docs.map((d) => ({
            bookingNumber: d.data()?.bookingNumber as string | undefined,
          }));
          if (fresh.length > 0) {
            allBookingsForSeq = [...bookings, ...fresh];
          }
        } catch (seqErr) {
          console.warn("Could not fetch latest bookings for sequence, using local state:", seqErr);
        }
        bookingNumber = generateNextBookingNumber(allBookingsForSeq, now);
      }

      const initialPaymentHistory: PaymentHistoryItem[] = [];
      const advanceNum = pricingBreakdown.customerAdvance;

      const validPassengers = passengers
        .map((p) => ({ name: p.name.trim(), mobile: p.mobile ? p.mobile.trim() : "" }))
        .filter((p) => p.name !== "");

      const primaryPassenger = validPassengers[0] || {
        name: (travelerName || selectedCustomerName || "").trim(),
        mobile: (travelerMobile || "").trim(),
      };

      const finalTravelerName = validPassengers.length > 0
        ? validPassengers.map((p) => p.name).join(", ")
        : (travelerName || selectedCustomerName || "").trim();

      const finalTravelerMobile = validPassengers.length > 0
        ? primaryPassenger.mobile || ""
        : (travelerMobile || "").trim();

      const finalPassengersList = validPassengers.length > 0
        ? validPassengers
        : [{ name: finalTravelerName, mobile: finalTravelerMobile }];

      // Handle UPDATE EXISTING BOOKING
      if (editingBookingId) {
        const existingBooking = bookings.find((b) => b.id === editingBookingId);
        const extraCollected = Math.max(
          0,
          (Number(existingBooking?.receivedAmount) || 0) -
            (Number(existingBooking?.customerAdvance) || 0)
        );
        const updatedReceived = advanceNum + extraCollected;
        const updatedBalance = Math.max(0, pricingBreakdown.netAmount - extraCollected);

        const updatePayload: Record<string, any> = {
          clientType,
          customerType: clientType,
          startDate,
          startTime,
          endDate: endDate || "",
          endTime: endTime || "",
          fromLocation: fromLocation.trim(),
          toLocation: toLocation.trim(),
          entityId: selectedEntityId,
          entityName: selectedEntityName,
          customerId: selectedCustomerId,
          customerName: selectedCustomerName,
          vehicleCategory: selectedVehicleCategory,
          tariffType: selectedTariffType,
          tariffPackageId: selectedPackageId || "",
          tariffPackageName: selectedPackageName || "",
          travelerName: finalTravelerName,
          travelerMobile: finalTravelerMobile,
          passengers: finalPassengersList,

          durationText: calculatedDuration.text,
          totalDays: calculatedDuration.totalDays,
          totalHours: calculatedDuration.totalHours,
          totalMinutes: calculatedDuration.totalMinutes,

          vehicleId: selectedVehicleId || "",
          vehicleRegNumber: selectedVehicleReg || "",
          vehicleName: selectedVehicleName || "",
          driverId: selectedDriverId || "",
          driverName: selectedDriverName || "",
          driverMobile: selectedDriverMobile || "",
          driverStatus: selectedDriverId ? "Occupied for Trip" : "",
          startingKm: startKmNum,
          endingKm: endKmNum,
          totalKm: calculatedTotalKm,
          travelledPlaces,
          notes: notes.trim(),

          tolls: Math.max(0, Number(tolls) || 0),
          tollReceipts,
          parking: Math.max(0, Number(parking) || 0),
          statePermit: Math.max(0, Number(statePermit) || 0),
          meals: Math.max(0, Number(meals) || 0),
          interstateEntryTax: Math.max(0, Number(interstateEntryTax) || 0),
          nightHalt: Math.max(0, Number(nightHalt) || 0),
          totalPassThrough: pricingBreakdown.totalPassThrough,
          customerAdvance: advanceNum,
          discount: pricingBreakdown.discount,

          baseFare: pricingBreakdown.baseFare,
          extraKmRate: pricingBreakdown.extraKmRate,
          extraKmCost: pricingBreakdown.extraKmCost,
          extraHoursRate: pricingBreakdown.extraHoursRate,
          extraHoursCost: pricingBreakdown.extraHoursCost,
          driverBataCost: pricingBreakdown.driverBataCost,
          nightHaltCost: pricingBreakdown.nightHaltCost,
          fuelChargesCost: pricingBreakdown.fuelChargesCost,
          fuelRatePerKm: pricingBreakdown.fuelRatePerKm,
          vehicleMileageKmpl: pricingBreakdown.vehicleMileageKmpl,
          fuelPricePerLitre: pricingBreakdown.fuelPricePerLitre,
          showFuelInInvoice: pricingBreakdown.showFuelInInvoice,
          grossAmount: pricingBreakdown.grossAmount,
          netAmount: pricingBreakdown.netAmount,
          receivedAmount: updatedReceived,
          balanceAmount: updatedBalance,

          bookingStatus: bookingStatus,
          paymentStatus: autoPaymentStatus,
          updatedAt: serverTimestamp(),
        };

        const cleanedUpdatePayload: Record<string, any> = {};
        for (const [key, val] of Object.entries(updatePayload)) {
          if (val !== undefined) {
            cleanedUpdatePayload[key] = val;
          }
        }

        await updateDoc(doc(db, "bookings", editingBookingId), cleanedUpdatePayload);

        const updatedBookingItem = {
          ...(existingBooking || {}),
          id: editingBookingId,
          ...cleanedUpdatePayload,
        } as BookingRecord;

        // Auto-dispatch WhatsApp Driver & Vehicle Assigned notification ONLY once per booking
        // when BOTH driver AND vehicle are assigned and booking is not already closed/completed
        const hasBothDriverAndVehicle = Boolean(
          (selectedDriverName || selectedDriverId) &&
          (selectedVehicleReg || selectedVehicleName || selectedVehicleId)
        );
        const driverKey = `${editingBookingId}:driver`;
        const isFinishedTrip = Boolean(
          existingBooking?.isClosed ||
            bookingStatus === "Trip Completed" ||
            bookingStatus === "Invoice Generated" ||
            bookingStatus === "Invoice Sent"
        );
        const alreadySentDriver = Boolean(
          existingBooking?.whatsappSent?.driver ||
            inFlightWhatsAppRef.current.has(driverKey)
        );

        if (finalTravelerMobile && hasBothDriverAndVehicle && !alreadySentDriver && !isFinishedTrip) {
          inFlightWhatsAppRef.current.add(driverKey);
          (async () => {
            try {
              // Double-check latest Firestore state to prevent cross-tab duplicate sends
              const latestSnap = await getDoc(doc(db, "bookings", editingBookingId));
              if (latestSnap.exists() && latestSnap.data()?.whatsappSent?.driver) {
                await markWhatsAppSent(editingBookingId, "driver", false);
                return;
              }
              const res = await fetch("/api/whatsapp/send-driver-assigned", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  booking: serializeBookingForApi(updatedBookingItem),
                  recipientPhone: finalTravelerMobile,
                  companyName: selectedEntityName || "RK Travels",
                }),
              });
              const resText = await res.text();
              const d = JSON.parse(resText);
              if (d.success) {
                await markWhatsAppSent(editingBookingId, "driver");
                console.log("Driver & Vehicle WhatsApp auto-dispatched (once)");
              }
            } catch (err) {
              console.error(err);
            } finally {
              inFlightWhatsAppRef.current.delete(driverKey);
            }
          })();
        }

        setFeedback({
          type: "success",
          message: "Booking updated successfully! Trip sheet ready.",
        });
        setIsOffCanvasOpen(false);
        setEditingBookingId(null);
        setTripSheetBooking(updatedBookingItem);
        setTimeout(() => setFeedback(null), 4000);
        return;
      }
      if (advanceNum > 0) {
        initialPaymentHistory.push({
          id: `pay-${Date.now()}`,
          date: startDate,
          time: startTime,
          amount: advanceNum,
          paymentMode: "Advance",
          referenceNumber: "Customer Advance on Booking",
          notes: "Collected at time of booking creation",
          recordedAt: new Date().toISOString(),
        });
      }

      const bookingPayload: Record<string, any> = {
        bookingNumber,
        clientType,
        customerType: clientType,
        startDate,
        startTime,
        endDate: endDate || "",
        endTime: endTime || "",
        fromLocation: fromLocation.trim(),
        toLocation: toLocation.trim(),
        entityId: selectedEntityId,
        entityName: selectedEntityName,
        customerId: selectedCustomerId,
        customerName: selectedCustomerName,
        vehicleCategory: selectedVehicleCategory,
        tariffType: selectedTariffType,
        tariffPackageId: selectedPackageId || "",
        tariffPackageName: selectedPackageName || "",
        travelerName: finalTravelerName,
        travelerMobile: finalTravelerMobile,
        passengers: finalPassengersList,

        durationText: calculatedDuration.text,
        totalDays: calculatedDuration.totalDays,
        totalHours: calculatedDuration.totalHours,
        totalMinutes: calculatedDuration.totalMinutes,
        vehicleId: selectedVehicleId || "",
        vehicleRegNumber: selectedVehicleReg || "",
        vehicleName: selectedVehicleName || "",
        driverId: selectedDriverId || "",
        driverName: selectedDriverName || "",
        driverMobile: selectedDriverMobile || "",
        driverStatus: selectedDriverId ? "Occupied for Trip" : "",
        startingKm: startKmNum,
        endingKm: endKmNum,
        totalKm: calculatedTotalKm,
        travelledPlaces,
        notes: notes.trim(),

        tolls: Math.max(0, Number(tolls) || 0),
        tollReceipts,
        parking: Math.max(0, Number(parking) || 0),
        statePermit: Math.max(0, Number(statePermit) || 0),
        meals: Math.max(0, Number(meals) || 0),
        interstateEntryTax: Math.max(0, Number(interstateEntryTax) || 0),
        nightHalt: Math.max(0, Number(nightHalt) || 0),
        totalPassThrough: pricingBreakdown.totalPassThrough,
        customerAdvance: advanceNum,
        discount: pricingBreakdown.discount,

        baseFare: pricingBreakdown.baseFare,
        extraKmRate: pricingBreakdown.extraKmRate,
        extraKmCost: pricingBreakdown.extraKmCost,
        extraHoursRate: pricingBreakdown.extraHoursRate,
        extraHoursCost: pricingBreakdown.extraHoursCost,
        driverBataCost: pricingBreakdown.driverBataCost,
        nightHaltCost: pricingBreakdown.nightHaltCost,
        fuelChargesCost: pricingBreakdown.fuelChargesCost,
        fuelRatePerKm: pricingBreakdown.fuelRatePerKm,
        vehicleMileageKmpl: pricingBreakdown.vehicleMileageKmpl,
        fuelPricePerLitre: pricingBreakdown.fuelPricePerLitre,
        showFuelInInvoice: pricingBreakdown.showFuelInInvoice,
        grossAmount: pricingBreakdown.grossAmount,
        netAmount: pricingBreakdown.netAmount,
        receivedAmount: advanceNum,
        balanceAmount: pricingBreakdown.netAmount,

        bookingStatus: bookingStatus,
        paymentStatus: autoPaymentStatus,
        paymentHistory: initialPaymentHistory,

        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const cleanedBookingPayload: Record<string, any> = {};
      for (const [key, val] of Object.entries(bookingPayload)) {
        if (val !== undefined) {
          cleanedBookingPayload[key] = val;
        }
      }

      // 1. Add to bookings collection
      const docRef = await addDoc(collection(db, "bookings"), cleanedBookingPayload);

      // 2. If advance > 0, also log in payments collection for ledger
      if (advanceNum > 0) {
        try {
          await addDoc(collection(db, "payments"), {
            bookingId: docRef.id,
            bookingNumber,
            clientType: "customer",
            clientName: selectedCustomerName,
            clientMobile: travelerMobile.trim(),
            companyName: selectedCustomerName,
            fromLocation: fromLocation.trim(),
            toLocation: toLocation.trim(),
            amountCollected: advanceNum,
            amount: advanceNum,
            paymentMode: "cash",
            note: `Advance collected for ${bookingNumber}`,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn("Notice: payment record creation:", err);
        }
      }

      const savedBookingItem = {
        id: docRef.id,
        ...cleanedBookingPayload,
      } as BookingRecord;

      // 1. Auto-dispatch WhatsApp Booking Confirmed notification once on creation
      const confirmKey = `${docRef.id}:confirmed`;
      if (finalTravelerMobile && !inFlightWhatsAppRef.current.has(confirmKey)) {
        inFlightWhatsAppRef.current.add(confirmKey);
        fetch("/api/whatsapp/send-booking-confirmation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking: serializeBookingForApi(savedBookingItem),
            recipientPhone: finalTravelerMobile,
            companyName: selectedEntityName || "RK Travels",
          }),
        })
          .then(async (res) => {
            const resText = await res.text();
            try {
              const d = JSON.parse(resText);
              if (d.success) {
                await markWhatsAppSent(docRef.id, "confirmed");
                console.log("Booking Confirmed WhatsApp auto-dispatched");
              }
            } catch {}
          })
          .catch(console.error)
          .finally(() => {
            inFlightWhatsAppRef.current.delete(confirmKey);
          });
      }

      setFeedback({
        type: "success",
        message: `Booking ${bookingNumber} created successfully! Trip sheet generated.`,
      });
      setIsOffCanvasOpen(false);
      setTripSheetBooking(savedBookingItem);
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error("Error creating booking:", err);
      setFeedback({
        type: "error",
        message: `Failed to create booking: ${err.message || "Unknown error"}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Generate Tax Invoice with sequential numbering: INV + YYYY + NNNNN
  // -------------------------------------------------------------------------
  const handleGenerateInvoice = async (bookingItem: BookingRecord) => {
    // If invoice is already generated, simply view it
    if (bookingItem.invoiceNumber) {
      setInvoiceBooking(bookingItem);
      return bookingItem.invoiceNumber;
    }

    setIsAllocatingInvoice(true);
    try {
      let allBookingsForInv: { invoiceNumber?: string }[] = bookings;
      try {
        const snap = await getDocs(collection(db, "bookings"));
        const fresh = snap.docs.map((d) => ({
          invoiceNumber: d.data()?.invoiceNumber as string | undefined,
        }));
        if (fresh.length > 0) {
          allBookingsForInv = [...bookings, ...fresh];
        }
      } catch (seqErr) {
        console.warn("Could not fetch latest bookings for invoice sequence, using local state:", seqErr);
      }
      const nextInvNum = generateNextInvoiceNumber(allBookingsForInv, new Date());
      const nowIso = new Date().toISOString();

      await updateDoc(doc(db, "bookings", bookingItem.id), {
        invoiceNumber: nextInvNum,
        invoiceDate: nowIso,
        bookingStatus: "Invoice Generated",
        updatedAt: serverTimestamp(),
      });

      const updatedRecord: BookingRecord = {
        ...bookingItem,
        invoiceNumber: nextInvNum,
        invoiceDate: nowIso,
        bookingStatus: "Invoice Generated",
      };

      setInvoiceBooking(updatedRecord);
      if (viewingBooking && viewingBooking.id === bookingItem.id) {
        setViewingBooking(updatedRecord);
      }
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingItem.id ? updatedRecord : b))
      );

      setFeedback({
        type: "success",
        message: `Invoice #${nextInvNum} generated successfully (draft without signature).`,
      });
      setTimeout(() => setFeedback(null), 3500);

      return nextInvNum;
    } catch (err: any) {
      console.error("Error generating invoice:", err);
      setFeedback({
        type: "error",
        message: err.message || "Failed to generate invoice.",
      });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setIsAllocatingInvoice(false);
    }
  };

  // -------------------------------------------------------------------------
  // Close Booking - STRICTLY SUPER ADMIN ONLY
  // Attaches authorized signature & stamp to the invoice, finalizes status,
  // links the public client invoice page, and delivers WhatsApp invoice.
  // -------------------------------------------------------------------------
  const handleCloseBooking = async (bookingItem: BookingRecord) => {
    if (!isSuperAdmin) {
      alert("Permission Denied: Only Super Admin can close a booking.");
      return;
    }

    if (bookingItem.isClosed) {
      alert(`Booking #${bookingItem.bookingNumber} is already closed.`);
      return;
    }

    const confirmClose = window.confirm(
      `Close Booking #${bookingItem.bookingNumber}?\n\nThis will:\n1. Attach authorized stamp & signature to the Tax Invoice.\n2. Finalize booking status to 'Trip Completed'.\n3. Enable the public client invoice & merged toll PDF page.\n4. Deliver official Tax Invoice to customer via WhatsApp with View Invoice button.`
    );
    if (!confirmClose) return;

    setIsClosingBooking(true);
    setFeedback({
      type: "success",
      message: `Closing booking #${bookingItem.bookingNumber} and generating signed Tax Invoice...`,
    });

    try {
      // 1. Ensure invoice number is allocated
      let invNo = bookingItem.invoiceNumber;
      let invDate = bookingItem.invoiceDate || new Date().toISOString();
      if (!invNo) {
        let allBookingsForInv: { invoiceNumber?: string }[] = bookings;
        try {
          const snap = await getDocs(collection(db, "bookings"));
          const fresh = snap.docs.map((d) => ({
            invoiceNumber: d.data()?.invoiceNumber as string | undefined,
          }));
          if (fresh.length > 0) {
            allBookingsForInv = [...bookings, ...fresh];
          }
        } catch (seqErr) {
          console.warn("Could not fetch latest bookings for invoice sequence, using local state:", seqErr);
        }
        invNo = generateNextInvoiceNumber(allBookingsForInv, new Date());
      }

      const closedRecord: BookingRecord = {
        ...bookingItem,
        invoiceNumber: invNo,
        invoiceDate: invDate,
        isClosed: true,
        closedAt: new Date().toISOString(),
        closedBy: user?.name || "Super Admin",
        bookingStatus: "Trip Completed",
      };

      // 2. Prepare entity & company data
      const entity =
        rawEntities.find(
          (e) =>
            e.id === bookingItem.entityId ||
            (e.legalName &&
              e.legalName.toLowerCase() ===
                bookingItem.entityName?.toLowerCase())
        ) || rawEntities[0] || {};

      const comp =
        rawCompanies.find(
          (c) =>
            c.id === bookingItem.customerId ||
            c.legalName === bookingItem.customerName ||
            c.companyName === bookingItem.customerName ||
            c.name === bookingItem.customerName
        ) || {};

      const invoicePhone =
        bookingItem.travelerMobile ||
        (bookingItem as any).customerMobile ||
        (bookingItem as any).contactNumber ||
        comp?.phone ||
        comp?.mobileNumber ||
        "";

      // 3. Dispatch official WhatsApp invoice notification with signature attached (only once automatically)
      let imageKitUrl = "";
      let invoiceWhatsAppSentNow = false;
      const invoiceKey = `${bookingItem.id}:invoice`;
      let alreadySentInvoice = Boolean(
        bookingItem.whatsappSent?.invoice ||
          inFlightWhatsAppRef.current.has(invoiceKey)
      );
      if (!alreadySentInvoice) {
        try {
          const latestSnap = await getDoc(doc(db, "bookings", bookingItem.id));
          if (latestSnap.exists() && latestSnap.data()?.whatsappSent?.invoice) {
            alreadySentInvoice = true;
          }
        } catch {}
      }

      if (invoicePhone && !alreadySentInvoice) {
        inFlightWhatsAppRef.current.add(invoiceKey);
        try {
          const res = await fetch("/api/whatsapp/send-invoice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              booking: serializeBookingForApi(closedRecord),
              entityData: entity,
              companyData: comp,
              recipientPhone: invoicePhone,
              includeSignature: true,
            }),
          });
          const resText = await res.text();
          let data: any = {};
          try {
            data = JSON.parse(resText);
          } catch {
            data = { success: false, error: resText.slice(0, 150) };
          }
          const resolvedUrl = data.clientInvoiceUrl || data.imageKitUrl;
          if (resolvedUrl) {
            imageKitUrl = resolvedUrl;
          }
          if (data.success) {
            invoiceWhatsAppSentNow = true;
          }
        } catch (dispatchErr) {
          console.warn("WhatsApp invoice dispatch during closure warning:", dispatchErr);
        } finally {
          inFlightWhatsAppRef.current.delete(invoiceKey);
        }
      }

      // 4. Update Firestore doc with closure details and signed PDF URL
      const updatePayload: Record<string, any> = {
        invoiceNumber: invNo,
        invoiceDate: invDate,
        isClosed: true,
        closedAt: serverTimestamp(),
        closedBy: user?.name || "Super Admin",
        bookingStatus: "Trip Completed",
        updatedAt: serverTimestamp(),
      };
      if (invoiceWhatsAppSentNow) {
        const sentAt = new Date().toISOString();
        updatePayload["whatsappSent.invoice"] = true;
        updatePayload["whatsappSent.invoiceAt"] = sentAt;
        closedRecord.whatsappSent = {
          ...(bookingItem.whatsappSent || {}),
          invoice: true,
          invoiceAt: sentAt,
        };
      }
      if (imageKitUrl) {
        updatePayload.invoicePdfUrl = imageKitUrl;
        closedRecord.invoicePdfUrl = imageKitUrl;
      }

      await updateDoc(doc(db, "bookings", bookingItem.id), updatePayload);

      // 5. Update local state
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingItem.id ? closedRecord : b))
      );
      if (invoiceBooking && invoiceBooking.id === bookingItem.id) {
        setInvoiceBooking(closedRecord);
      }
      if (viewingBooking && viewingBooking.id === bookingItem.id) {
        setViewingBooking(closedRecord);
      }

      setFeedback({
        type: "success",
        message: `Booking #${bookingItem.bookingNumber} successfully closed! Official signed Tax Invoice generated & sent via WhatsApp.`,
      });
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      console.error("Error closing booking:", err);
      setFeedback({
        type: "error",
        message: err.message || "Failed to close booking.",
      });
      setTimeout(() => setFeedback(null), 5000);
    } finally {
      setIsClosingBooking(false);
    }
  };

  // -------------------------------------------------------------------------
  // Quick Status Transition
  // -------------------------------------------------------------------------
  const handleUpdateBookingStatus = async (
    bookingId: string,
    newStatus: BookingStatus
  ) => {
    try {
      await updateDoc(doc(db, "bookings", bookingId), {
        bookingStatus: newStatus,
        updatedAt: serverTimestamp(),
      });
      if (viewingBooking && viewingBooking.id === bookingId) {
        setViewingBooking((prev) =>
          prev ? { ...prev, bookingStatus: newStatus } : null
        );
      }

      // Auto-dispatch WhatsApp Booking Confirmed notification ONLY if not already sent
      if (newStatus === "Confirmed") {
        const targetBooking =
          bookings.find((b) => b.id === bookingId) || viewingBooking;
        const confirmKey = `${bookingId}:confirmed`;
        const alreadySentConfirmed = Boolean(
          targetBooking?.whatsappSent?.confirmed ||
            inFlightWhatsAppRef.current.has(confirmKey)
        );
        if (targetBooking && !alreadySentConfirmed) {
          const phone =
            targetBooking.travelerMobile ||
            (targetBooking as any).customerMobile ||
            (targetBooking as any).contactNumber;
          if (phone) {
            inFlightWhatsAppRef.current.add(confirmKey);
            (async () => {
              try {
                const latestSnap = await getDoc(doc(db, "bookings", bookingId));
                if (latestSnap.exists() && latestSnap.data()?.whatsappSent?.confirmed) {
                  await markWhatsAppSent(bookingId, "confirmed", false);
                  return;
                }
                const res = await fetch("/api/whatsapp/send-booking-confirmation", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    booking: serializeBookingForApi(targetBooking),
                    recipientPhone: phone,
                    companyName: targetBooking.entityName || "RK Travels",
                  }),
                });
                const resText = await res.text();
                let data: any = {};
                try {
                  data = JSON.parse(resText);
                } catch {
                  data = { success: false, error: resText.slice(0, 150) };
                }
                if (data.success) {
                  await markWhatsAppSent(bookingId, "confirmed");
                  setFeedback({
                    type: "success",
                    message: `Booking #${targetBooking.bookingNumber} confirmed & WhatsApp confirmation sent to ${data.targetPhone || phone}!`,
                  });
                  setTimeout(() => setFeedback(null), 3500);
                }
              } catch (err) {
                console.error(err);
              } finally {
                inFlightWhatsAppRef.current.delete(confirmKey);
              }
            })();
          }
        }
      }

      setFeedback({
        type: "success",
        message: `Booking status updated to ${newStatus}.`,
      });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error("Error updating status:", err);
    }
  };

  // -------------------------------------------------------------------------
  // Record Payment / Collect Amount Submission
  // -------------------------------------------------------------------------
  const handleOpenCollectPayment = (b: BookingRecord) => {
    const balance = Number(b.balanceAmount ?? b.netAmount ?? 0);
    setCollectingBooking(b);
    setCollectAmount(balance > 0 ? String(balance) : "");
    setCollectDate(new Date().toISOString().split("T")[0]);
    setCollectMode("UPI");
    setSplitUpi("");
    setSplitCash("");
    setSplitCard("");
    setCollectRefNumber("");
    setCollectNotes("");
    setCollectError(null);
  };

  const handleRecordPaymentSubmit = async () => {
    if (!collectingBooking) return;
    setCollectError(null);

    let amountNum = 0;
    let splitsData: { upi?: number; cash?: number; card?: number } | undefined = undefined;

    if (collectMode === "Split") {
      const upiVal = Number(splitUpi) || 0;
      const cashVal = Number(splitCash) || 0;
      const cardVal = Number(splitCard) || 0;
      amountNum = upiVal + cashVal + cardVal;
      if (amountNum <= 0) {
        setCollectError("Please enter amount for at least one payment method (UPI, Cash, or Card).");
        return;
      }
      splitsData = {
        ...(upiVal > 0 ? { upi: upiVal } : {}),
        ...(cashVal > 0 ? { cash: cashVal } : {}),
        ...(cardVal > 0 ? { card: cardVal } : {}),
      };
    } else {
      amountNum = Number(collectAmount);
      if (isNaN(amountNum) || amountNum <= 0) {
        setCollectError("Please enter a valid payment amount greater than ₹0.");
        return;
      }
    }

    if (collectMode === "UPI" && !collectRefNumber.trim()) {
      setCollectError("Please enter the UPI Reference Number (UTR / Ref #).");
      return;
    }

    setIsCollectingPayment(true);
    try {
      const now = new Date();
      const currentReceived = Number(collectingBooking.receivedAmount) || 0;
      const newReceived = currentReceived + amountNum;
      const totalPayable = Math.max(
        0,
        (Number(collectingBooking.grossAmount) || Number(collectingBooking.netAmount) || 0) -
          (collectingBooking.grossAmount ? Number(collectingBooking.discount) || 0 : 0)
      );
      const newBalance = Math.max(0, totalPayable - newReceived);

      let newPayStatus: PaymentStatus = "Partial";
      if (newBalance <= 0) newPayStatus = "Paid";
      else if (newReceived <= 0) newPayStatus = "Unpaid";

      const newHistoryItem: PaymentHistoryItem = {
        id: `pay-${Date.now()}`,
        date: collectDate || now.toISOString().split("T")[0],
        time: `${String(now.getHours()).padStart(2, "0")}:${String(
          now.getMinutes()
        ).padStart(2, "0")}`,
        amount: amountNum,
        paymentMode: collectMode,
        recordedAt: now.toISOString(),
      };
      if (collectRefNumber.trim()) newHistoryItem.referenceNumber = collectRefNumber.trim();
      if (collectNotes.trim()) newHistoryItem.notes = collectNotes.trim();
      if (splitsData) newHistoryItem.splits = splitsData;

      const updatedHistory = [
        ...(collectingBooking.paymentHistory || []),
        newHistoryItem,
      ];

      // Update Booking
      await updateDoc(doc(db, "bookings", collectingBooking.id), {
        receivedAmount: newReceived,
        balanceAmount: newBalance,
        paymentStatus: newPayStatus,
        paymentHistory: updatedHistory,
        updatedAt: serverTimestamp(),
      });

      // Also log in payments collection
      const paymentDocPayload: Record<string, any> = {
        bookingId: collectingBooking.id,
        bookingNumber: collectingBooking.bookingNumber,
        clientType: "customer",
        clientName: collectingBooking.customerName || "",
        clientMobile: collectingBooking.travelerMobile || "",
        companyName: collectingBooking.customerName || "",
        fromLocation: collectingBooking.fromLocation || "",
        toLocation: collectingBooking.toLocation || "",
        amountCollected: amountNum,
        amount: amountNum,
        paymentMode: collectMode.toLowerCase(),
        date: collectDate || now.toISOString().split("T")[0],
        createdAt: serverTimestamp(),
      };
      if (collectRefNumber.trim()) paymentDocPayload.referenceNumber = collectRefNumber.trim();
      if (collectNotes.trim()) {
        paymentDocPayload.note = collectNotes.trim();
      } else {
        paymentDocPayload.note = `Collected for ${collectingBooking.bookingNumber}`;
      }
      if (splitsData) paymentDocPayload.splits = splitsData;

      await addDoc(collection(db, "payments"), paymentDocPayload);

      setFeedback({
        type: "success",
        message: `Payment of ₹${amountNum.toLocaleString(
          "en-IN"
        )} recorded via ${collectMode}!`,
      });
      setCollectingBooking(null);
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      console.error("Error recording payment:", err);
      setCollectError("Failed to record payment. Please check your connection and try again.");
    } finally {
      setIsCollectingPayment(false);
    }
  };

  // Helper to resolve customer / company email
  const getCustomerEmail = (b: BookingRecord) => {
    if ((b as any).customerEmail) return (b as any).customerEmail;
    if ((b as any).email) return (b as any).email;
    if ((b as any).travelerEmail) return (b as any).travelerEmail;

    const company = rawCompanies.find(
      (c) =>
        c.id === b.customerId ||
        c.legalName === b.customerName ||
        c.companyName === b.customerName ||
        c.name === b.customerName
    );
    if (company?.billingEmail) return company.billingEmail;
    if (company?.officialEmail) return company.officialEmail;
    if (company?.email) return company.email;
    if (company?.contactEmail) return company.contactEmail;

    const cust = individualCustomers.find(
      (c) => c.id === b.customerId || c.name === b.customerName
    );
    if (cust?.email) return cust.email;

    return "";
  };

  const handleOpenEmailModal = (b: BookingRecord) => {
    const defaultEmail = getCustomerEmail(b);
    setEmailBooking(b);
    setEmailRecipient(defaultEmail);
    setEmailSubject(
      `Tax Invoice #${b.invoiceNumber || b.bookingNumber} | RK Travels`
    );
    setEmailCustomMessage(
      `Dear ${b.customerName || "Customer"},\n\nPlease find attached the official Tax Invoice for your booking #${b.bookingNumber}. Thank you for choosing RK Travels!`
    );
    setEmailError(null);
  };

  const handleSendInvoiceEmail = async () => {
    if (!emailBooking) return;
    if (!emailRecipient || !emailRecipient.includes("@")) {
      setEmailError("Please enter a valid recipient email address.");
      return;
    }

    setIsSendingEmail(true);
    setEmailError(null);

    try {
      const entity =
        rawEntities.find(
          (e) =>
            e.id === emailBooking.entityId ||
            (e.legalName && e.legalName.toLowerCase() === emailBooking.entityName?.toLowerCase())
        ) || rawEntities[0] || null;

      const comp =
        rawCompanies.find(
          (c) =>
            c.id === emailBooking.customerId ||
            c.legalName === emailBooking.customerName ||
            c.companyName === emailBooking.customerName ||
            c.name === emailBooking.customerName
        ) || null;

      const res = await fetch("/api/send-invoice-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking: serializeBookingForApi(emailBooking),
          entityData: entity || {},
          companyData: comp || {},
          invoiceSettings,
          recipientEmail: emailRecipient.trim(),
          emailSubject: emailSubject.trim(),
          emailMessage: emailCustomMessage.trim(),
          includeSignature: Boolean(emailBooking.isClosed),
        }),
      });

      const rawText = await res.text();
      let data: { error?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: rawText?.slice(0, 200) || `Server returned status ${res.status}` };
      }

      if (!res.ok) {
        throw new Error(data.error || `Failed to deliver invoice email (${res.status}).`);
      }

      setFeedback({
        type: "success",
        message: `Tax Invoice PDF successfully emailed to ${emailRecipient}!`,
      });
      setEmailBooking(null);
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error("Error sending invoice email:", err);
      setEmailError(err.message || "Failed to send email. Please try again.");
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleWhatsAppClick = (b: BookingRecord) => {
    setWhatsAppModalBooking(b);
    setWhatsAppModalPhone(
      b.travelerMobile ||
        (b as any).customerMobile ||
        (b as any).contactNumber ||
        ""
    );
    if (b.invoiceNumber && b.isClosed) {
      setWhatsAppModalType("invoice");
    } else if (b.driverName && b.vehicleRegNumber) {
      setWhatsAppModalType("driver");
    } else {
      setWhatsAppModalType("confirmed");
    }
    setWhatsAppModalFeedback(null);
  };

  const handleSendWhatsAppFromModal = async () => {
    if (!whatsAppModalBooking || !whatsAppModalPhone) {
      alert("Please provide a valid WhatsApp phone number.");
      return;
    }
    setIsSendingWhatsAppModal(true);
    setWhatsAppModalFeedback(null);
    try {
      let endpoint = "/api/whatsapp/send-booking-confirmation";
      let payload: any = {
        booking: serializeBookingForApi(whatsAppModalBooking),
        recipientPhone: whatsAppModalPhone,
        companyName: whatsAppModalBooking.entityName || "RK Travels",
      };

      if (whatsAppModalType === "invoice") {
        endpoint = "/api/whatsapp/send-invoice";
        const entity =
          rawEntities.find(
            (e) =>
              e.id === whatsAppModalBooking.entityId ||
              (e.legalName &&
                e.legalName.toLowerCase() ===
                  whatsAppModalBooking.entityName?.toLowerCase())
          ) || rawEntities[0] || {};
        const comp =
          rawCompanies.find(
            (c) =>
              c.id === whatsAppModalBooking.customerId ||
              c.legalName === whatsAppModalBooking.customerName ||
              c.companyName === whatsAppModalBooking.customerName ||
              c.name === whatsAppModalBooking.customerName
          ) || {};
        payload = {
          booking: serializeBookingForApi(whatsAppModalBooking),
          entityData: entity,
          companyData: comp,
          recipientPhone: whatsAppModalPhone,
          includeSignature: Boolean(whatsAppModalBooking.isClosed),
        };
      } else if (whatsAppModalType === "driver") {
        endpoint = "/api/whatsapp/send-driver-assigned";
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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

      const resolvedInvoiceUrl = data.clientInvoiceUrl || data.imageKitUrl;
      if (resolvedInvoiceUrl && whatsAppModalBooking.id) {
        await updateDoc(doc(db, "bookings", whatsAppModalBooking.id), {
          invoicePdfUrl: resolvedInvoiceUrl,
          updatedAt: serverTimestamp(),
        });
        setBookings((prev) =>
          prev.map((b) =>
            b.id === whatsAppModalBooking.id
              ? { ...b, invoicePdfUrl: resolvedInvoiceUrl }
              : b
          )
        );
      }

      if (data.success) {
        if (whatsAppModalBooking.id) {
          await markWhatsAppSent(whatsAppModalBooking.id, whatsAppModalType);
        }
        setWhatsAppModalFeedback({
          type: "success",
          message: `WhatsApp message successfully dispatched to ${data.targetPhone || whatsAppModalPhone}!`,
        });
        setTimeout(() => {
          setWhatsAppModalBooking(null);
        }, 2200);
      } else {
        setWhatsAppModalFeedback({
          type: "info",
          message:
            data.error || "WhatsApp Cloud API notification could not be sent.",
          waMeUrl: data.waMeUrl,
        });
      }
    } catch (err: any) {
      setWhatsAppModalFeedback({
        type: "error",
        message: err.message || "Failed to dispatch WhatsApp message.",
      });
    } finally {
      setIsSendingWhatsAppModal(false);
    }
  };

  // -------------------------------------------------------------------------
  // Filtered Bookings Table
  // -------------------------------------------------------------------------
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      // Search
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        b.bookingNumber?.toLowerCase().includes(q) ||
        b.customerName?.toLowerCase().includes(q) ||
        b.travelerName?.toLowerCase().includes(q) ||
        b.passengers?.some(
          (p) =>
            p.name?.toLowerCase().includes(q) ||
            p.mobile?.includes(q)
        ) ||
        b.fromLocation?.toLowerCase().includes(q) ||
        b.toLocation?.toLowerCase().includes(q) ||
        b.vehicleRegNumber?.toLowerCase().includes(q) ||
        b.driverName?.toLowerCase().includes(q);

      // Status
      const matchStatus =
        statusFilter === "all" || b.bookingStatus === statusFilter;

      // Payment
      const matchPayment =
        paymentFilter === "all" || b.paymentStatus === paymentFilter;

      // Client Type filter
      const isIndiv =
        b.clientType === "Individual Customer" ||
        b.customerType === "Individual Customer";
      const matchClientType =
        clientTypeFilter === "all" ||
        (clientTypeFilter === "Individual Customer" && isIndiv) ||
        (clientTypeFilter === "Company" && !isIndiv);

      // Date filter
      let matchDate = true;
      if (dateFilter !== "all") {
        const todayStr = new Date().toISOString().split("T")[0];
        const bStart = b.startDate ? b.startDate.split("T")[0] : "";
        const bEnd = b.endDate ? b.endDate.split("T")[0] : bStart;
        if (dateFilter === "today") {
          matchDate = Boolean(bStart && bEnd && todayStr >= bStart && todayStr <= bEnd);
        } else if (dateFilter === "yesterday") {
          const y = new Date();
          y.setDate(y.getDate() - 1);
          const yStr = y.toISOString().split("T")[0];
          matchDate = Boolean(bStart && bEnd && yStr >= bStart && yStr <= bEnd);
        } else if (dateFilter === "tomorrow") {
          const t = new Date();
          t.setDate(t.getDate() + 1);
          const tStr = t.toISOString().split("T")[0];
          matchDate = Boolean(bStart && bEnd && tStr >= bStart && tStr <= bEnd);
        } else if (dateFilter === "this_week") {
          const d = new Date();
          const day = d.getDay();
          const diff = d.getDate() - day + (day === 0 ? -6 : 1);
          const monday = new Date(d.setDate(diff)).toISOString().split("T")[0];
          const sunday = new Date(d.setDate(diff + 6)).toISOString().split("T")[0];
          matchDate = Boolean(bStart && bEnd && bStart <= sunday && bEnd >= monday);
        } else if (dateFilter === "this_month") {
          const now = new Date();
          const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
          matchDate = Boolean(bStart?.startsWith(ym) || bEnd?.startsWith(ym));
        }
      }

      return matchSearch && matchStatus && matchPayment && matchClientType && matchDate;
    });
  }, [bookings, searchQuery, statusFilter, paymentFilter, clientTypeFilter, dateFilter]);

  return (
    <div className="space-y-4 max-w-[1400px] w-full min-w-0 mx-auto pb-16 font-sans">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-1.5 text-xs text-slate-500 font-normal">
        <Link href="/" className="hover:text-slate-800 transition">
          Dashboard
        </Link>
        <span>/</span>
        <span className="text-[#f16623] font-medium">Bookings</span>
      </nav>

      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-[6px] border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-[34px] h-[34px] max-h-[34px] rounded-[6px] bg-orange-50 border border-[#f16623]/25 flex items-center justify-center text-[#f16623]">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-medium text-slate-900 leading-tight">
                Trips &amp; Bookings Manager
              </h1>
              <span className="px-2 py-0.5 rounded-[6px] text-[10px] font-medium bg-orange-50 text-[#f16623] border border-[#f16623]/20">
                {bookings.length} Total Trips
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-normal">
              Corporate contracts, Individual retail bookings, pass-through charges &amp; live invoice tracking
            </p>
          </div>
        </div>

        {/* Right Header Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/credit"
            className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition flex items-center gap-1.5 shadow-2xs"
          >
            <Banknote className="w-3.5 h-3.5 text-slate-500" />
            <span>Credit Outstandings</span>
          </Link>

          <Link
            href="/payments"
            className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition flex items-center gap-1.5 shadow-2xs"
          >
            <Receipt className="w-3.5 h-3.5 text-slate-500" />
            <span>Payments Ledger</span>
          </Link>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={handleOpenInvoiceSettings}
              className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
              title="Configure which attributes & charges appear on invoices"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              <span>Invoice Settings</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenAddBooking}
            className="h-[34px] max-h-[34px] px-3.5 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium shadow-xs shadow-[#f16623]/25 transition flex items-center gap-1.5 active:scale-[0.98] shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Booking</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      <Toast feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-[6px] border border-slate-200/80 shadow-xs flex flex-col xl:flex-row xl:items-center gap-2.5 w-full min-w-0">
        <div className="relative w-full xl:w-60 shrink-0 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search booking #, company, traveler, driver, vehicle..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-[34px] max-h-[34px] pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-[6px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-normal transition"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 flex-1 min-w-0">
          {/* Date Filter */}
          <div className="flex items-center gap-1.5 text-xs min-w-0">
            <span className="text-[11px] text-slate-400 font-normal shrink-0">Date:</span>
            <SearchableSelect
              className="flex-1 min-w-0"
              options={[
                { value: "all", label: "All Dates" },
                { value: "today", label: "Today", badge: "Today", badgeColor: "blue" },
                { value: "yesterday", label: "Yesterday" },
                { value: "tomorrow", label: "Tomorrow" },
                { value: "this_week", label: "This Week" },
                { value: "this_month", label: "This Month" },
              ]}
              value={dateFilter}
              onChange={setDateFilter}
              placeholder="Filter Date..."
            />
          </div>

          {/* Client Type Filter (Company vs Individual Customer) */}
          <div className="flex items-center gap-1.5 text-xs min-w-0">
            <span className="text-[11px] text-slate-400 font-normal shrink-0">Client:</span>
            <SearchableSelect
              className="flex-1 min-w-0"
              options={[
                { value: "all", label: "All Client Types" },
                { value: "Company", label: "Company", badge: "Corporate", badgeColor: "blue" },
                { value: "Individual Customer", label: "Individual Customer", badge: "Retail", badgeColor: "green" },
              ]}
              value={clientTypeFilter}
              onChange={setClientTypeFilter}
              placeholder="Filter Client..."
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 text-xs min-w-0">
            <span className="text-[11px] text-slate-400 font-normal shrink-0">Status:</span>
            <SearchableSelect
              className="flex-1 min-w-0"
              options={[
                { value: "all", label: "All Trip Statuses" },
                { value: "New", label: "New" },
                { value: "Confirmed", label: "Confirmed" },
                { value: "Trip In Progress", label: "Trip In Progress" },
                { value: "Trip Completed", label: "Trip Completed" },
                { value: "Invoice Generated", label: "Invoice Generated" },
                { value: "Invoice Sent", label: "Invoice Sent" },
              ]}
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="Filter Status..."
            />
          </div>

          {/* Payment Status Filter */}
          <div className="flex items-center gap-1.5 text-xs min-w-0">
            <span className="text-[11px] text-slate-400 font-normal shrink-0">Payment:</span>
            <SearchableSelect
              className="flex-1 min-w-0"
              options={[
                { value: "all", label: "All Payments" },
                { value: "Unpaid", label: "Unpaid", badge: "Unpaid", badgeColor: "red" },
                { value: "Partial", label: "Partial", badge: "Partial", badgeColor: "amber" },
                { value: "Paid", label: "Paid", badge: "Paid", badgeColor: "green" },
              ]}
              value={paymentFilter}
              onChange={setPaymentFilter}
              placeholder="Filter Payment..."
            />
          </div>
        </div>
      </div>

      {/* Bookings Table Directory */}
      <div className="bg-white rounded-[6px] border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Desktop Table View (lg and above) */}
        <div className="hidden lg:block overflow-x-auto min-h-[320px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-medium text-slate-600">
                <th className="py-2.5 px-3">Booking #</th>
                <th className="py-2.5 px-3">Client &amp; Traveler</th>
                <th className="py-2.5 px-3">Trip Dates &amp; Duration</th>
                <th className="py-2.5 px-3">Vehicle &amp; Category</th>
                <th className="py-2.5 px-3">Driver</th>
                <th className="py-2.5 px-3 text-right">Gross Amount</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Payment</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <IosSpinner className="w-5 h-5 animate-spin mx-auto mb-2 text-[#f16623]" />
                    <span className="font-normal text-xs">Loading trips...</span>
                  </td>
                </tr>
              ) : filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <CalendarCheck className="w-8 h-8 mx-auto mb-2 text-slate-300 stroke-1" />
                    <p className="text-xs font-medium text-slate-600">No bookings found</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Click &quot;+ Add Booking&quot; above to create your first trip.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => {
                  const isIndiv =
                    b.clientType === "Individual Customer" ||
                    b.customerType === "Individual Customer";

                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-slate-50/60 transition-colors group"
                    >
                      {/* Booking # & Route */}
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 font-mono text-[11px]">
                          {b.bookingNumber}
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <span>{b.fromLocation}</span>
                          <ArrowRight className="w-2.5 h-2.5 text-slate-300" />
                          <span>{b.toLocation}</span>
                        </div>
                        {b.totalKm > 0 && (
                          <span className="inline-block mt-0.5 text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-mono">
                            {b.totalKm} KM
                          </span>
                        )}
                      </td>

                      {/* Client (Company vs Individual) & Traveler */}
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 flex items-center gap-1.5">
                          {isIndiv ? (
                            <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Building2 className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                          )}
                          <span className="truncate max-w-[130px]">
                            {b.customerName}
                          </span>
                          <span
                            className={`text-[9px] px-1.5 py-0.2 rounded font-medium border ${
                              isIndiv
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {isIndiv ? "Individual" : "Company"}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1">
                          <span className="text-slate-400 text-[10px]">Pax:</span>
                          <span className="font-medium text-slate-800">{b.travelerName || "—"}</span>
                          {b.travelerMobile && !b.travelerName?.includes(",") && (
                            <span className="text-[10px] text-slate-400">
                              ({b.travelerMobile})
                            </span>
                          )}
                          {b.passengers && b.passengers.length > 1 && (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-orange-50 text-[#f16623] border border-orange-200 text-[9px] font-semibold cursor-help"
                              title={b.passengers
                                .map(
                                  (p, idx) =>
                                    `${idx + 1}. ${p.name}${p.mobile ? ` (${p.mobile})` : ""}`
                                )
                                .join("\n")}
                            >
                              <Users className="w-2.5 h-2.5" />
                              {b.passengers.length} Pax
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Dates & Duration */}
                      <td className="py-2.5 px-3">
                        <div className="text-slate-800 text-[11px] font-normal flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{b.startDate}</span>
                          <span className="text-slate-400">to</span>
                          <span>{b.endDate}</span>
                        </div>
                        <div className="text-[10px] text-[#f16623] font-medium mt-0.5 flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          <span>{b.durationText || "1 Day"}</span>
                        </div>
                      </td>

                      {/* Vehicle & Category */}
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 flex items-center gap-1">
                          <Car className="w-3 h-3 text-slate-500" />
                          <span>{b.vehicleCategory || "Sedan"}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                          {b.vehicleRegNumber ? (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {b.vehicleRegNumber}
                            </span>
                          ) : (
                            <span className="text-amber-600">Unassigned</span>
                          )}
                        </div>
                      </td>

                      {/* Driver */}
                      <td className="py-2.5 px-3">
                        {b.driverName ? (
                          <div>
                            <div className="font-medium text-slate-900">
                              {b.driverName}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                              <PhoneCall className="w-2.5 h-2.5" />
                              <span>{b.driverMobile || "—"}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            No driver
                          </span>
                        )}
                      </td>

                      {/* Gross Amount */}
                      <td className="py-2.5 px-3 text-right">
                        <div className="font-medium text-slate-900 font-mono">
                          ₹{(b.grossAmount || 0).toLocaleString("en-IN")}
                        </div>
                        {b.discount && b.discount > 0 ? (
                          <div className="text-[10px] text-rose-600 font-mono">
                            Disc: − ₹{b.discount.toLocaleString("en-IN")}
                          </div>
                        ) : null}
                        {b.customerAdvance > 0 && (
                          <div className="text-[10px] text-emerald-600 font-mono">
                            Adv: ₹{b.customerAdvance.toLocaleString("en-IN")}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            b.bookingStatus === "New"
                              ? "bg-sky-50 text-sky-700 border-sky-200"
                              : b.bookingStatus === "Confirmed"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : b.bookingStatus === "Trip In Progress"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : b.bookingStatus === "Trip Completed"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : b.bookingStatus === "Invoice Generated"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : "bg-teal-50 text-teal-700 border-teal-200"
                          }`}
                        >
                          {b.bookingStatus}
                        </span>
                      </td>

                      {/* Payment Status */}
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            b.paymentStatus === "Paid"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : b.paymentStatus === "Partial"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {b.paymentStatus}
                        </span>
                      </td>

                      {/* Actions: Mail, WhatsApp, 3-dots */}
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* 1. Send Invoice Mail Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEmailModal(b);
                            }}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-[6px] text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 transition cursor-pointer"
                            title="Send Invoice PDF via Email"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>

                          {/* 2. WhatsApp Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleWhatsAppClick(b);
                            }}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-[6px] text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 transition cursor-pointer"
                            title="WhatsApp"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                          </button>

                          {/* 3. Three Vertical Dots Popover Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (activeActionMenu?.booking.id === b.id) {
                                setActiveActionMenu(null);
                              } else {
                                openActionMenu(b, e.currentTarget);
                              }
                            }}
                            onMouseEnter={(e) => openActionMenu(b, e.currentTarget)}
                            onMouseLeave={closeActionMenuWithDelay}
                            className={`w-7 h-7 inline-flex items-center justify-center rounded-[6px] transition cursor-pointer border ${
                              activeActionMenu?.booking.id === b.id
                                ? "bg-slate-100 text-slate-900 border-slate-300"
                                : "text-slate-500 hover:text-slate-900 hover:bg-slate-100 border-slate-200 hover:border-slate-300"
                            }`}
                            title="Trip actions"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile & Tablet Card View (< lg screens) */}
        <div className="block lg:hidden p-2.5 sm:p-3 bg-slate-50/50 space-y-3">
          {loading ? (
            <div className="py-12 text-center text-slate-400 bg-white rounded-[8px] border border-slate-200">
              <IosSpinner className="w-5 h-5 animate-spin mx-auto mb-2 text-[#f16623]" />
              <span className="font-normal text-xs">Loading trips...</span>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="py-12 text-center text-slate-400 bg-white rounded-[8px] border border-slate-200">
              <CalendarCheck className="w-8 h-8 mx-auto mb-2 text-slate-300 stroke-1" />
              <p className="text-xs font-medium text-slate-600">No bookings found</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click &quot;+ Add Booking&quot; above to create your first trip.
              </p>
            </div>
          ) : (
            filteredBookings.map((b) => {
              const isIndiv =
                b.clientType === "Individual Customer" ||
                b.customerType === "Individual Customer";

              return (
                <div
                  key={`card-${b.id}`}
                  className="bg-white rounded-[8px] border border-slate-200 shadow-2xs p-3 sm:p-3.5 space-y-3 transition hover:shadow-xs hover:border-[#f16623]/30"
                >
                  {/* Top Bar: Booking # & Badges */}
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-xs text-slate-900 bg-slate-100 px-2 py-0.5 rounded-[4px]">
                          {b.bookingNumber}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-medium border ${
                            isIndiv
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {isIndiv ? "Individual" : "Company"}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-800 flex items-center gap-1 mt-1.5">
                        <span>{b.fromLocation}</span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{b.toLocation}</span>
                        {b.totalKm > 0 && (
                          <span className="text-[10px] text-slate-500 font-mono ml-1 font-normal">
                            ({b.totalKm} km)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          b.bookingStatus === "New"
                            ? "bg-sky-50 text-sky-700 border-sky-200"
                            : b.bookingStatus === "Confirmed"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : b.bookingStatus === "Trip In Progress"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : b.bookingStatus === "Trip Completed"
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : b.bookingStatus === "Invoice Generated"
                            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                            : "bg-teal-50 text-teal-700 border-teal-200"
                        }`}
                      >
                        {b.bookingStatus}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-medium border ${
                          b.paymentStatus === "Paid"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : b.paymentStatus === "Partial"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {b.paymentStatus}
                      </span>
                    </div>
                  </div>

                  {/* Body Details Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      {isIndiv ? (
                        <User className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Building2 className="w-3.5 h-3.5 text-[#f16623] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {b.customerName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Pax: <span className="text-slate-700 font-medium">{b.travelerName || "—"}</span>
                          {b.travelerMobile && ` (${b.travelerMobile})`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-slate-800 text-[11px] font-medium">
                          {b.startDate} → {b.endDate}
                        </div>
                        <div className="text-[10px] text-[#f16623] font-medium">
                          Duration: {b.durationText || "1 Day"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <Car className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-medium text-slate-900">
                          {b.vehicleCategory || "Sedan"}
                        </div>
                        <div className="text-[11px] font-mono text-slate-600">
                          {b.vehicleRegNumber || <span className="text-amber-600">Unassigned</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <PhoneCall className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-medium text-slate-900">
                          {b.driverName || <span className="text-slate-400">No driver</span>}
                        </div>
                        {b.driverMobile && (
                          <a href={`tel:${b.driverMobile}`} className="text-[11px] text-blue-600 hover:underline">
                            {b.driverMobile}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Financials Row */}
                  <div className="bg-slate-50 rounded-[6px] px-3 py-2 flex items-center justify-between text-xs font-mono border border-slate-100">
                    <span className="text-slate-500 text-[11px]">Gross Amount:</span>
                    <div className="flex items-center flex-wrap justify-end gap-2.5">
                      {b.discount && b.discount > 0 ? (
                        <span className="text-rose-600 text-[11px]">
                          Disc: − ₹{b.discount.toLocaleString("en-IN")}
                        </span>
                      ) : null}
                      {b.customerAdvance > 0 && (
                        <span className="text-emerald-700 text-[11px]">
                          Adv: ₹{b.customerAdvance.toLocaleString("en-IN")}
                        </span>
                      )}
                      <span className="font-bold text-slate-900 text-sm">
                        ₹{(b.grossAmount || 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEmailModal(b);
                        }}
                        className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[6px] text-xs font-medium text-slate-700 bg-white hover:bg-blue-50 hover:text-blue-600 border border-slate-200 transition cursor-pointer"
                        title="Send Email"
                      >
                        <Mail className="w-3.5 h-3.5 text-blue-600" />
                        <span>Email</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleWhatsAppClick(b);
                        }}
                        className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[6px] text-xs font-medium text-emerald-700 bg-emerald-50/60 hover:bg-emerald-100/60 border border-emerald-200 transition cursor-pointer"
                        title="WhatsApp"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600" />
                        <span>WhatsApp</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (activeActionMenu?.booking.id === b.id) {
                          setActiveActionMenu(null);
                        } else {
                          openActionMenu(b, e.currentTarget);
                        }
                      }}
                      className="h-8 px-3 inline-flex items-center gap-1.5 rounded-[6px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer border border-slate-200"
                    >
                      <span>Actions</span>
                      <MoreVertical className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Action Popover Menu (Portal: Rendered on top of everything to prevent scrollbar layout shift & table dancing) */}
      {activeActionMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onMouseEnter={cancelCloseActionMenu}
            onMouseLeave={closeActionMenuWithDelay}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: activeActionMenu.placeAbove
                ? undefined
                : `${activeActionMenu.rect.bottom + 4}px`,
              bottom: activeActionMenu.placeAbove
                ? `${window.innerHeight - activeActionMenu.rect.top + 4}px`
                : undefined,
              left: `${Math.max(
                8,
                Math.min(window.innerWidth - 184, activeActionMenu.rect.right - 176)
              )}px`,
              zIndex: 99999,
            }}
            className={`w-44 bg-white rounded-[8px] border border-slate-200/90 shadow-xl p-1 text-xs text-left animate-in fade-in-50 duration-100 select-none ${
              activeActionMenu.placeAbove
                ? "after:absolute after:-bottom-2 after:left-0 after:right-0 after:h-2"
                : "before:absolute before:-top-2 before:left-0 before:right-0 before:h-2"
            }`}
          >
            <div className="space-y-0.5">
              {/* 1. Trip Sheet (First Option) */}
              <button
                type="button"
                onClick={() => {
                  const b = activeActionMenu.booking;
                  setActiveActionMenu(null);
                  setTripSheetBooking(b);
                }}
                className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-slate-800 hover:bg-orange-50 hover:text-[#f16623] font-medium transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                <span>Trip Sheet</span>
              </button>

              {/* 2. View Details */}
              <button
                type="button"
                onClick={() => {
                  const b = activeActionMenu.booking;
                  setActiveActionMenu(null);
                  setViewingBooking(b);
                }}
                className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>View Details</span>
              </button>

              {/* 2. Edit Booking */}
              <button
                type="button"
                onClick={() => {
                  const b = activeActionMenu.booking;
                  setActiveActionMenu(null);
                  handleOpenEditBooking(b);
                }}
                className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-slate-700 hover:bg-orange-50 hover:text-[#f16623] transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Edit Booking</span>
              </button>

              {/* 3. Invoice View / Generate */}
              {activeActionMenu.booking.invoiceNumber ? (
                <button
                  type="button"
                  onClick={() => {
                    const b = activeActionMenu.booking;
                    setActiveActionMenu(null);
                    setInvoiceBooking(b);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-slate-700 hover:bg-orange-50 hover:text-[#f16623] transition cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                  <span>View Invoice</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isAllocatingInvoice}
                  onClick={() => {
                    const b = activeActionMenu.booking;
                    setActiveActionMenu(null);
                    handleGenerateInvoice(b);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-slate-700 hover:bg-orange-50 hover:text-[#f16623] disabled:opacity-50 transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                  <span>Generate Invoice</span>
                </button>
              )}

              {/* Close Booking - STRICTLY Super Admin ONLY */}
              {isSuperAdmin && !activeActionMenu.booking.isClosed && (
                <button
                  type="button"
                  disabled={isClosingBooking}
                  onClick={() => {
                    const b = activeActionMenu.booking;
                    setActiveActionMenu(null);
                    handleCloseBooking(b);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-emerald-700 hover:bg-emerald-50 font-semibold transition cursor-pointer"
                  title="Close booking, attach signature, and send WhatsApp invoice"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Close Booking</span>
                </button>
              )}

              {activeActionMenu.booking.isClosed && (
                <div className="w-full px-2.5 py-1 text-[11px] text-emerald-700 bg-emerald-50/60 rounded-[4px] flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Closed &amp; Signed</span>
                </div>
              )}

              {/* 4. Collect Payment */}
              <button
                type="button"
                onClick={() => {
                  const b = activeActionMenu.booking;
                  setActiveActionMenu(null);
                  handleOpenCollectPayment(b);
                }}
                className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition cursor-pointer"
              >
                <Banknote className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Collect Payment</span>
              </button>
            </div>

            {/* 5. Delete Action */}
            <div className="pt-1 mt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const b = activeActionMenu.booking;
                  setActiveActionMenu(null);
                  handleDeleteBooking(b);
                }}
                className="w-full px-2.5 py-1.5 rounded-[5px] flex items-center gap-2.5 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>Delete Booking</span>
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* ===================================================================== */}
      {/* 4-TAB ADD / EDIT BOOKING OFFCANVAS DRAWER */}
      {/* ===================================================================== */}
      <OffCanvas
        isOpen={isOffCanvasOpen}
        onClose={() => {
          setIsOffCanvasOpen(false);
          setEditingBookingId(null);
        }}
        title={
          editingBookingId
            ? `Edit Booking — ${
                bookings.find((b) => b.id === editingBookingId)?.bookingNumber || ""
              }`
            : "Add Booking"
        }
        subtitle={
          editingBookingId
            ? "Update trip schedule, assignment, pass-through charges, and billing breakdown"
            : "Step-by-step trip configuration, vehicle & driver assignment, pass-through charges, and pricing"
        }
        size="3xl"
        widthClassName="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Tab Navigation Headers */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 pb-2.5">
            {[
              { id: "details", label: "1. Details" },
              { id: "assignment", label: "2. Trip Assignment" },
              { id: "charges", label: "3. Charges" },
              { id: "invoice", label: "4. Invoice Preview" },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[6px] transition cursor-pointer select-none shrink-0 ${
                    isActive
                      ? "bg-orange-50 text-[#f16623] font-semibold shadow-xs"
                      : "text-slate-500 hover:text-slate-800 hover:bg-slate-50 font-normal"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* ================================================================= */}
          {/* TAB 1: DETAILS */}
          {/* ================================================================= */}
          {activeTab === "details" && (
            <div className="space-y-3.5">
              {/* Trip Dates & Times */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    START DATE *
                  </label>
                  <CustomDatePicker
                    value={startDate}
                    onChange={setStartDate}
                    placeholder="Select start date..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    START TIME *
                  </label>
                  <CustomTimePicker
                    value={startTime}
                    onChange={setStartTime}
                    placeholder="Select start time..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    END DATE
                  </label>
                  <CustomDatePicker
                    value={endDate}
                    onChange={setEndDate}
                    placeholder="Select end date..."
                    minDate={startDate}
                    align="right"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    END TIME
                  </label>
                  <CustomTimePicker
                    value={endTime}
                    onChange={setEndTime}
                    placeholder="Select end time..."
                    align="right"
                  />
                </div>
              </div>

              {/* From & To Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    FROM LOCATION *
                  </label>
                  <SearchableSelect
                    options={locationOptions}
                    value={fromLocation}
                    onChange={setFromLocation}
                    placeholder="Search & select pickup location..."
                    allowClear
                    creatable
                    creatableLabel="Add Location"
                    onCreateClick={(typed) => {
                      setAddLocationInitialName(typed);
                      setAddLocationTarget("from");
                    }}
                    icon={<MapPin className="w-3.5 h-3.5 text-slate-400" />}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    TO LOCATION
                  </label>
                  <SearchableSelect
                    options={locationOptions}
                    value={toLocation}
                    onChange={setToLocation}
                    placeholder="Search & select drop location..."
                    allowClear
                    creatable
                    creatableLabel="Add Location"
                    onCreateClick={(typed) => {
                      setAddLocationInitialName(typed);
                      setAddLocationTarget("to");
                    }}
                    icon={<Navigation className="w-3.5 h-3.5 text-slate-400" />}
                  />
                </div>
              </div>

              {/* Entity, Client Type & Customer Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    OPERATING ENTITY *
                  </label>
                  <SearchableSelect
                    options={entities.map((ent) => ({
                      value: ent.id,
                      label: ent.name,
                    }))}
                    value={selectedEntityId}
                    onChange={(val) => {
                      setSelectedEntityId(val);
                      const ent = entities.find((item) => item.id === val);
                      setSelectedEntityName(ent?.name || "");
                    }}
                    placeholder="Search & select operating entity..."
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    CLIENT TYPE *
                  </label>
                  <SearchableSelect
                    options={[
                      { value: "Company", label: "Company (Corporate)", badge: "Company", badgeColor: "blue" },
                      { value: "Individual Customer", label: "Individual Customer", badge: "Retail", badgeColor: "green" },
                    ]}
                    value={clientType}
                    onChange={(val) => {
                      const newType = val as "Company" | "Individual Customer";
                      setClientType(newType);
                      if (newType === "Company") {
                        if (companies.length > 0) {
                          setSelectedCustomerId(companies[0].id);
                          setSelectedCustomerName(companies[0].name);
                          const pName = companies[0].contactPerson || companies[0].name;
                          const pMob = companies[0].mobile || "";
                          setTravelerName(pName);
                          setTravelerMobile(pMob);
                          setPassengers((prev) => {
                            if (prev.length <= 1) return [{ name: pName, mobile: pMob }];
                            const updated = [...prev];
                            updated[0] = { name: pName, mobile: pMob };
                            return updated;
                          });
                        } else {
                          setSelectedCustomerId("");
                          setSelectedCustomerName("");
                        }
                      } else {
                        if (individualCustomers.length > 0) {
                          setSelectedCustomerId(individualCustomers[0].id);
                          setSelectedCustomerName(individualCustomers[0].name);
                          const pName = individualCustomers[0].name;
                          const pMob = individualCustomers[0].mobile || "";
                          setTravelerName(pName);
                          setTravelerMobile(pMob);
                          setPassengers((prev) => {
                            if (prev.length <= 1) return [{ name: pName, mobile: pMob }];
                            const updated = [...prev];
                            updated[0] = { name: pName, mobile: pMob };
                            return updated;
                          });
                        } else {
                          setSelectedCustomerId("");
                          setSelectedCustomerName("");
                        }
                      }
                    }}
                    placeholder="Select Client Type..."
                  />
                </div>

                <div className="space-y-1">
                  {clientType === "Company" ? (
                    <>
                      <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                        COMPANY (CORPORATE CLIENT) *
                      </label>
                      <SearchableSelect
                        options={companies.map((comp) => ({
                          value: comp.id,
                          label: comp.name,
                          subLabel: comp.contactPerson
                            ? `${comp.contactPerson} • ${comp.mobile || ""}`
                            : comp.mobile,
                        }))}
                        value={selectedCustomerId}
                        onChange={(cId) => {
                          setSelectedCustomerId(cId);
                          const comp = companies.find((c) => c.id === cId);
                          if (comp) {
                            setSelectedCustomerName(comp.name);
                            const pName = comp.contactPerson || comp.name;
                            const pMob = comp.mobile || "";
                            setTravelerName(pName);
                            setTravelerMobile(pMob);
                            setPassengers((prev) => {
                              if (prev.length <= 1) return [{ name: pName, mobile: pMob }];
                              const updated = [...prev];
                              updated[0] = { name: pName, mobile: pMob };
                              return updated;
                            });
                          } else {
                            setSelectedCustomerName("");
                          }
                        }}
                        placeholder="Search & select company..."
                      />
                    </>
                  ) : (
                    <>
                      <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                        INDIVIDUAL CUSTOMER *
                      </label>
                      <SearchableSelect
                        options={individualCustomers.map((cust) => ({
                          value: cust.id,
                          label: cust.name,
                          subLabel: cust.mobile ? `Phone: ${cust.mobile} ${cust.email ? "• " + cust.email : ""}` : cust.email,
                        }))}
                        value={selectedCustomerId}
                        onChange={(cId) => {
                          setSelectedCustomerId(cId);
                          const cust = individualCustomers.find((c) => c.id === cId);
                          if (cust) {
                            setSelectedCustomerName(cust.name);
                            const pName = cust.name;
                            const pMob = cust.mobile || "";
                            setTravelerName(pName);
                            setTravelerMobile(pMob);
                            setPassengers((prev) => {
                              if (prev.length <= 1) return [{ name: pName, mobile: pMob }];
                              const updated = [...prev];
                              updated[0] = { name: pName, mobile: pMob };
                              return updated;
                            });
                          } else {
                            setSelectedCustomerName("");
                          }
                        }}
                        placeholder="Search & select individual customer..."
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Tariff Match Info Banner */}
              {selectedCustomerName && (
                <div className="flex items-center gap-2 p-2 rounded-[6px] bg-slate-50 border border-slate-200 text-slate-700 text-xs font-normal">
                  <Info className="w-3.5 h-3.5 text-[#f16623] shrink-0" />
                  <span>
                    {clientType === "Individual Customer" ? (
                      <>
                        Applied Rate Card:{" "}
                        <strong className="font-medium text-slate-900">
                          {activeCompanyTariff?.tariffName || "Default Customer Tariff"}
                        </strong>{" "}
                        <span className="text-slate-400 font-normal">
                          (Common default rate card for all individual customers)
                        </span>
                      </>
                    ) : (
                      <>
                        Company Contract Rate Plan:{" "}
                        <strong className="font-medium text-slate-900">
                          {activeCompanyTariff
                            ? activeCompanyTariff.tariffName || activeCompanyTariff.customerName
                            : "No company tariff found (using standard fallback)"}
                        </strong>
                      </>
                    )}
                  </span>
                </div>
              )}

              {/* Vehicle Category & Tariff Type Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {/* Vehicle Category */}
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    VEHICLE CATEGORY *
                  </label>
                  <SearchableSelect
                    options={availableTariffCategories.map((cat: string) => ({
                      value: cat,
                      label: cat,
                    }))}
                    value={selectedVehicleCategory}
                    onChange={(val) => setSelectedVehicleCategory(val)}
                    placeholder={
                      availableTariffCategories.length === 0
                        ? "No categories in tariff"
                        : "Select Category..."
                    }
                    disabled={availableTariffCategories.length === 0}
                  />
                </div>

                {/* Tariff Type */}
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    TARIFF DUTY TYPE
                  </label>
                  <SearchableSelect
                    options={availableTariffTypes.map((type) => ({
                      value: type,
                      label: type,
                    }))}
                    value={selectedTariffType}
                    onChange={(val) => {
                      setSelectedTariffType((val as any) || "");
                      setSelectedPackageId("");
                      setSelectedPackageName("");
                    }}
                    placeholder="Select Duty Type..."
                    allowClear
                    disabled={availableTariffTypes.length === 0}
                  />
                </div>

                {/* Package / Slab */}
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    PACKAGE / SLAB
                  </label>
                  <SearchableSelect
                    options={availablePackages.map((pkg: any) => ({
                      value: pkg.id,
                      label: pkg.name,
                      subLabel: `Base: ₹${pkg.baseRate || 0} (${pkg.minKm || 0} KM / ${pkg.minHours || 0} Hrs)`,
                    }))}
                    value={selectedPackageId}
                    onChange={(val) => {
                      setSelectedPackageId(val || "");
                      const pkg = availablePackages.find((p: any) => p.id === val);
                      setSelectedPackageName(pkg?.name || "");
                    }}
                    placeholder="Select Package..."
                    allowClear
                    disabled={availablePackages.length === 0}
                  />
                </div>
              </div>

              {/* Traveler / Multiple Passengers Details */}
              <div className="pt-2 border-t border-slate-100/90 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#f16623]" />
                    <label className="text-[10px] font-semibold text-slate-700 uppercase tracking-wider">
                      PASSENGERS / TRAVELERS ({passengers.length})
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPassenger}
                    className="h-[26px] px-2.5 rounded-[5px] border border-orange-200 bg-orange-50 hover:bg-orange-100/80 text-[#f16623] text-[11px] font-medium transition flex items-center gap-1 cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>Add Passenger</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {passengers.map((passenger, index) => (
                    <div
                      key={index}
                      className={`p-2.5 rounded-[8px] border transition-all ${
                        index === 0
                          ? "bg-slate-50/70 border-slate-200/80"
                          : "bg-white border-slate-200/70 shadow-2xs"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-slate-700 bg-slate-200/70">
                            Passenger {index + 1}
                          </span>
                          {index === 0 && (
                            <span className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-orange-100 text-[#f16623]">
                              Primary Contact
                            </span>
                          )}
                        </div>
                        {index > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRemovePassenger(index)}
                            className="text-slate-400 hover:text-red-500 transition p-1 rounded hover:bg-red-50 cursor-pointer flex items-center gap-1 text-[10px]"
                            title="Remove passenger"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span className="hidden sm:inline">Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[9px] font-medium text-slate-500 uppercase tracking-wider block">
                            {index === 0 ? "PASSENGER NAME *" : "PASSENGER NAME"}
                          </label>
                          <input
                            type="text"
                            placeholder={index === 0 ? "e.g. Ramesh Kumar (Director)" : "e.g. Suresh Patel"}
                            value={passenger.name}
                            onChange={(e) => handlePassengerChange(index, "name", e.target.value)}
                            className="w-full h-[32px] max-h-[32px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-normal"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-medium text-slate-500 uppercase tracking-wider block">
                            {index === 0 ? "TRAVELER MOBILE NUMBER" : "MOBILE NUMBER (OPTIONAL)"}
                          </label>
                          <input
                            type="text"
                            placeholder={index === 0 ? "e.g. 9876543210" : "e.g. 9876500000"}
                            value={passenger.mobile}
                            onChange={(e) => handlePassengerChange(index, "mobile", e.target.value)}
                            className="w-full h-[32px] max-h-[32px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-normal"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {passengers.length > 1 && (
                  <div className="flex justify-end pt-0.5">
                    <button
                      type="button"
                      onClick={handleAddPassenger}
                      className="text-[11px] text-[#f16623] hover:underline flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Another Passenger</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Step 1 Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsOffCanvasOpen(false)}
                  className="h-[34px] max-h-[34px] px-3.5 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
                >
                  Cancel
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSaveBookingSubmit}
                    className="h-[34px] max-h-[34px] px-4 rounded-[6px] border border-[#f16623] bg-orange-50 hover:bg-orange-100 text-[#f16623] text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    )}
                    <span>{editingBookingId ? "Update Booking" : "Save Booking"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!validateStep1Details()) return;
                      setActiveTab("assignment");
                    }}
                    className="h-[34px] max-h-[34px] px-4 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <span>Next: Trip Assignment</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: TRIP ASSIGNMENT */}
          {/* ================================================================= */}
          {activeTab === "assignment" && (
            <div className="space-y-3.5">
              {/* Calculated Duration Display Banner */}
              <div className="p-3 rounded-[6px] bg-orange-50/50 border border-orange-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#f16623]" />
                  <div>
                    <span className="text-xs font-medium text-slate-900">
                      Calculated Trip Duration
                    </span>
                    <p className="text-[11px] text-slate-500">
                      {startDate} {startTime} to {endDate} {endTime}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-semibold text-[#f16623] font-mono">
                    {calculatedDuration.text}
                  </span>
                  <p className="text-[10px] text-slate-400">
                    ({calculatedDuration.totalDays} Days, {calculatedDuration.totalHours} Hrs, {calculatedDuration.totalMinutes % 60} Mins)
                  </p>
                </div>
              </div>

              {/* Vehicle & Driver Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Vehicle Selection */}
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    ASSIGN VEHICLE ({selectedVehicleCategory || "All"})
                  </label>
                  <SearchableSelect
                    options={filteredVehicles.map((v) => {
                      const isOccupied = occupiedVehicleIds.has(v.id);
                      return {
                        value: v.id,
                        label: `${v.regNumber} — ${v.vehicleName}`,
                        subLabel: `${v.category || "Vehicle"} • ${v.fuelType || ""}`,
                        badge: isOccupied ? "In Trip" : "Available",
                        badgeColor: isOccupied ? "amber" : "green",
                      };
                    })}
                    value={selectedVehicleId}
                    onChange={(vId) => {
                      setSelectedVehicleId(vId);
                      const veh = vehicles.find((v) => v.id === vId);
                      setSelectedVehicleReg(veh?.regNumber || "");
                      setSelectedVehicleName(veh?.vehicleName || "");
                    }}
                    placeholder="Search & select vehicle..."
                  />
                </div>

                {/* Driver Selection */}
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    ASSIGN DRIVER
                  </label>
                  <SearchableSelect
                    options={drivers.map((d) => {
                      const isOccupied = occupiedDriverIds.has(d.id);
                      const onLeave = d.availabilityStatus === "On Leave";
                      const statusLabel = onLeave
                        ? "On Leave"
                        : isOccupied
                        ? "In Trip"
                        : "Available";
                      const badgeColor: "red" | "amber" | "green" = onLeave
                        ? "red"
                        : isOccupied
                        ? "amber"
                        : "green";
                      return {
                        value: d.id,
                        label: d.fullName || d.name,
                        subLabel: d.mobileNumber || d.mobile,
                        badge: statusLabel,
                        badgeColor,
                      };
                    })}
                    value={selectedDriverId}
                    onChange={(dId) => {
                      setSelectedDriverId(dId);
                      const d = drivers.find((item) => item.id === dId);
                      setSelectedDriverName(d?.fullName || d?.name || "");
                      setSelectedDriverMobile(d?.mobileNumber || d?.mobile || "");
                    }}
                    placeholder="Search & select driver..."
                  />
                </div>
              </div>

              {/* Driver Phone Number Display Box */}
              {selectedDriverName && (
                <div className="p-2.5 rounded-[6px] bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#f16623]" />
                    <div>
                      <span className="font-medium text-slate-900">
                        {selectedDriverName}
                      </span>
                      <span className="text-[11px] text-slate-400 block">
                        Assigned driver
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700 font-mono text-xs">
                    <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{selectedDriverMobile || "No mobile listed"}</span>
                  </div>
                </div>
              )}

              {/* Meter Starting KM, Ending KM & Total KM */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    STARTING METER KM
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 12500"
                    value={startingKm}
                    onChange={(e) => setStartingKm(e.target.value)}
                    className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    ENDING METER KM
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 12850"
                    value={endingKm}
                    onChange={(e) => setEndingKm(e.target.value)}
                    className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    TOTAL KILOMETER
                  </label>
                  <div className="w-full h-[34px] max-h-[34px] px-3 bg-slate-100/80 border border-slate-200 rounded-[6px] text-slate-900 font-mono text-xs flex items-center justify-between">
                    <span>{calculatedTotalKm} KM</span>
                    <span className="text-[10px] text-slate-400">
                      (End − Start)
                    </span>
                  </div>
                </div>
              </div>

              {/* Travelled Places Multi-select with Search */}
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    TRAVELLED PLACES / CITIES (MULTI-SELECT)
                  </label>
                  {travelledPlaces.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTravelledPlaces([])}
                      className="text-[10px] text-rose-600 hover:text-rose-700 hover:underline font-medium cursor-pointer"
                    >
                      Clear all ({travelledPlaces.length})
                    </button>
                  )}
                </div>

                {/* Selected City Badges */}
                {travelledPlaces.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {travelledPlaces.map((city) => (
                      <span
                        key={city}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-orange-50 text-[#f16623] border border-[#f16623]/30 font-medium"
                      >
                        <span>{city}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${city}`}
                          onClick={() =>
                            setTravelledPlaces((prev) =>
                              prev.filter((c) => c !== city)
                            )
                          }
                          className="p-0.5 rounded-full hover:bg-orange-100 hover:text-rose-600 transition cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Searchable Input to Add / Deselect Cities */}
                <div className="relative" ref={cityInputWrapperRef}>
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search city to select or deselect (e.g. Hyderabad, Vijayawada)..."
                    value={citySearchQuery}
                    onFocus={() => setShowCityDropdown(true)}
                    onClick={() => setShowCityDropdown(true)}
                    onChange={(e) => {
                      setCitySearchQuery(e.target.value);
                      setShowCityDropdown(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && citySearchQuery.trim()) {
                        e.preventDefault();
                        const val = citySearchQuery.trim();
                        setTravelledPlaces((prev) =>
                          prev.includes(val) ? prev : [...prev, val]
                        );
                        setCitySearchQuery("");
                      }
                    }}
                    className="w-full h-[34px] max-h-[34px] pl-8 pr-8 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-normal"
                  />
                  {citySearchQuery && (
                    <button
                      type="button"
                      onClick={() => setCitySearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                      aria-label="Clear city search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Portaled Dropdown Options (always on top, supports select & deselect) */}
                  {typeof document !== "undefined" &&
                    showCityDropdown &&
                    cityMenuCoords &&
                    createPortal(
                      <div
                        ref={cityMenuRef}
                        style={{
                          position: "fixed",
                          left: `${cityMenuCoords.left}px`,
                          width: `${cityMenuCoords.width}px`,
                          ...(cityMenuCoords.top !== undefined
                            ? { top: `${cityMenuCoords.top}px` }
                            : { bottom: `${cityMenuCoords.bottom}px` }),
                          zIndex: 999999,
                        }}
                        className="bg-white border border-slate-200 rounded-[6px] shadow-2xl overflow-hidden text-xs font-normal"
                      >
                        <div
                          role="listbox"
                          aria-multiselectable="true"
                          style={{ maxHeight: `${cityMenuCoords.listMaxHeight}px` }}
                          className="overflow-y-auto p-1 space-y-0.5"
                        >
                          {(() => {
                            const q = citySearchQuery.trim().toLowerCase();
                            const combinedCities = Array.from(
                              new Set([
                                ...travelledPlaces,
                                ...dbLocations
                                  .filter((l) => l.name && l.isActive !== false)
                                  .map((l) => l.name),
                                ...ALL_CITIES_LIST,
                              ])
                            );
                            const matching = combinedCities
                              .filter((c) => !q || c.toLowerCase().includes(q))
                              .slice(0, 30);

                            const exactExists = combinedCities.some(
                              (c) => c.toLowerCase() === q
                            );

                            return (
                              <>
                                {q && !exactExists && (
                                  <div
                                    role="option"
                                    aria-selected={false}
                                    tabIndex={0}
                                    onClick={() => {
                                      const customCity = citySearchQuery.trim();
                                      setTravelledPlaces((prev) =>
                                        prev.includes(customCity)
                                          ? prev
                                          : [...prev, customCity]
                                      );
                                      setCitySearchQuery("");
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-[4px] text-xs text-[#f16623] bg-orange-50/70 hover:bg-orange-100/70 font-medium transition flex items-center justify-between cursor-pointer"
                                  >
                                    <span>Add &quot;{citySearchQuery.trim()}&quot;</span>
                                    <Plus className="w-3.5 h-3.5 text-[#f16623]" />
                                  </div>
                                )}

                                {matching.length === 0 && !q ? (
                                  <div className="py-3 text-center text-slate-400 text-xs">
                                    No cities available
                                  </div>
                                ) : (
                                  matching.map((city) => {
                                    const isSelected = travelledPlaces.includes(city);
                                    return (
                                      <div
                                        key={city}
                                        role="option"
                                        aria-selected={isSelected}
                                        tabIndex={0}
                                        onClick={() => {
                                          setTravelledPlaces((prev) =>
                                            prev.includes(city)
                                              ? prev.filter((c) => c !== city)
                                              : [...prev, city]
                                          );
                                        }}
                                        className={`w-full text-left px-2.5 py-1.5 rounded-[4px] text-xs transition flex items-center justify-between cursor-pointer ${
                                          isSelected
                                            ? "bg-orange-50 text-[#f16623] font-medium"
                                            : "text-slate-700 hover:bg-slate-50 hover:text-[#f16623]"
                                        }`}
                                      >
                                        <span className="truncate">{city}</span>
                                        {isSelected ? (
                                          <span className="inline-flex items-center gap-1 text-[10px] text-[#f16623] shrink-0">
                                            <Check className="w-3.5 h-3.5" />
                                            <span>Selected</span>
                                          </span>
                                        ) : (
                                          <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        )}
                                      </div>
                                    );
                                  })
                                )}
                              </>
                            );
                          })()}
                        </div>
                        <div className="px-2.5 py-1.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">
                            {travelledPlaces.length} selected (click to toggle)
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowCityDropdown(false)}
                            className="h-6 px-2.5 rounded-[4px] bg-[#f16623] hover:bg-[#d95318] text-white font-medium text-[11px] cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>,
                      document.body
                    )}
                </div>
              </div>

              {/* Trip Notes */}
              <div className="space-y-1 pt-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  TRIP NOTES / SPECIAL INSTRUCTIONS
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Flight arrival terminal 2, VIP guest, child seat requested..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-2 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-normal"
                />
              </div>

              {/* Step 2 Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab("details")}
                  className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
                >
                  Back
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSaveBookingSubmit}
                    className="h-[34px] max-h-[34px] px-4 rounded-[6px] border border-[#f16623] bg-orange-50 hover:bg-orange-100 text-[#f16623] text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    )}
                    <span>{editingBookingId ? "Update Booking" : "Save Booking"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("charges")}
                    className="h-[34px] max-h-[34px] px-4 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <span>Next: Charges</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: CHARGES (MATCHING EXACT USER IMAGE) */}
          {/* ================================================================= */}
          {activeTab === "charges" && (
            <div className="space-y-4">
              {/* Card 1: Pass-through Charges (₹) */}
              <div className="bg-white p-3.5 rounded-[6px] border border-slate-200/80 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <div className="w-5 h-5 rounded-[4px] bg-orange-50 text-[#f16623] flex items-center justify-center">
                    <Receipt className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    Pass-through Charges (₹)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      TOLLS
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={tolls}
                      onChange={(e) => setTolls(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      PARKING
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={parking}
                      onChange={(e) => setParking(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      STATE PERMIT
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={statePermit}
                      onChange={(e) => setStatePermit(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      MEALS
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={meals}
                      onChange={(e) => setMeals(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      INTERSTATE / BORDER ENTRY
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={interstateEntryTax}
                      onChange={(e) => setInterstateEntryTax(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      NIGHT HALT
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={nightHalt}
                      onChange={(e) => setNightHalt(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                  </div>
                </div>

                {/* Toll Receipt / Fastag Upload (PDF or Image) */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-700 uppercase tracking-wider block">
                        TOLL RECEIPT / FASTAG ATTACHMENT (PDF OR IMAGE)
                      </span>
                      <span className="text-[11px] text-slate-400 font-normal">
                        Uploads to ImageKit and appears on the client invoice page &amp; merged PDF download.
                      </span>
                    </div>

                    <label className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-[#f16623] bg-orange-50 hover:bg-orange-100 text-[#f16623] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition shrink-0">
                      {isUploadingToll ? (
                        <>
                          <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Toll PDF / Image</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        multiple
                        disabled={isUploadingToll}
                        onChange={(e) => {
                          const files = e.target.files;
                          void handleUploadTollReceipts(files);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {tollUploadError && (
                    <div className="p-2 rounded-[6px] bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{tollUploadError}</span>
                    </div>
                  )}

                  {tollReceipts.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {tollReceipts.map((item, idx) => (
                        <div
                          key={`${item.url}-${idx}`}
                          className="flex items-center justify-between gap-2 p-2 rounded-[6px] border border-slate-200 bg-slate-50/70"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {item.fileType === "image" ? (
                              <img
                                src={item.url}
                                alt={item.name}
                                className="w-8 h-8 rounded-[4px] object-cover border border-slate-200 shrink-0 bg-white"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-[4px] bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-[11px] font-medium text-slate-800 truncate">
                                {item.name}
                              </div>
                              <div className="text-[9px] text-slate-400 uppercase font-mono">
                                {item.fileType}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="h-7 px-2 rounded-[4px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[10px] inline-flex items-center gap-1 transition"
                              title="View uploaded toll receipt"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>View</span>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setTollReceipts((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="w-7 h-7 rounded-[4px] border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-400 inline-flex items-center justify-center transition cursor-pointer"
                              title="Remove attachment"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Discount / Special Concession */}
              <div className="bg-white p-3.5 rounded-[6px] border border-slate-200/80 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <div className="w-5 h-5 rounded-[4px] bg-rose-50 text-rose-600 flex items-center justify-center">
                    <Receipt className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    Discount / Special Concession (₹)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      DISCOUNT (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                    <p className="text-[11px] text-slate-400 font-normal">
                      Special discount or concession deducted directly from gross trip charges.
                    </p>
                  </div>

                  <div className="p-3 rounded-[6px] bg-slate-50 border border-slate-200 text-slate-600 text-xs font-normal flex items-start gap-2 mt-0.5">
                    <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>
                      Discounts are deducted from the gross fare before customer advance and final bill settlement.
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 3: Customer Advance (Image Requirement) */}
              <div className="bg-white p-3.5 rounded-[6px] border border-slate-200/80 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <div className="w-5 h-5 rounded-[4px] bg-orange-50 text-[#f16623] flex items-center justify-center">
                    <DollarSign className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    Customer Advance
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                      CUSTOMER ADVANCE (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0.00"
                      value={customerAdvance}
                      onChange={(e) => setCustomerAdvance(e.target.value)}
                      className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-slate-50/50 border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white font-mono"
                    />
                    <p className="text-[11px] text-slate-400 font-normal">
                      Money collected from the customer toward the bill.
                    </p>
                  </div>

                  {/* Advance Warning Box */}
                  <div className="p-3 rounded-[6px] bg-amber-50/70 border border-amber-200 text-amber-800 text-xs font-normal flex items-start gap-2 mt-0.5">
                    <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Office &amp; driver advances are tracked in{" "}
                      <strong className="font-medium">Expenses</strong> — not on the booking.
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 3 Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab("assignment")}
                  className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
                >
                  Back
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSaveBookingSubmit}
                    className="h-[34px] max-h-[34px] px-4 rounded-[6px] border border-[#f16623] bg-orange-50 hover:bg-orange-100 text-[#f16623] text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    )}
                    <span>{editingBookingId ? "Update Booking" : "Save Booking"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("invoice")}
                    className="h-[34px] max-h-[34px] px-4 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <span>Next: Invoice Preview</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 4: INVOICE / PRICE PREVIEW */}
          {/* ================================================================= */}
          {activeTab === "invoice" && (
            <div className="space-y-4">
              {/* Complete Invoice Data & Itemized Calculation Card */}
              <div className="border border-slate-200 rounded-[6px] bg-white overflow-hidden shadow-xs">
                <div className="bg-slate-50/80 px-3.5 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#f16623]" />
                    <span className="text-xs font-semibold text-slate-900">
                      Complete Invoice Data &amp; Charges Breakdown
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                    {editingBookingId && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                        {bookings.find((b) => b.id === editingBookingId)?.invoiceNumber ||
                          bookings.find((b) => b.id === editingBookingId)?.bookingNumber ||
                          "Booking"}
                      </span>
                    )}
                    <span>{selectedVehicleCategory}</span>
                  </div>
                </div>

                {/* Entity, Client & Traveler Header */}
                <div className="p-3 bg-orange-50/40 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-medium block">
                      BILLED TO ({clientType === "Individual Customer" ? "INDIVIDUAL CUSTOMER" : "COMPANY"})
                    </span>
                    <span className="font-semibold text-slate-900 text-xs flex items-center gap-1.5 mt-0.5">
                      {clientType === "Individual Customer" ? (
                        <User className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Building2 className="w-3.5 h-3.5 text-[#f16623]" />
                      )}
                      {selectedCustomerName || "Not Selected"}
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Traveler(s):{" "}
                      {passengers.filter((p) => p.name.trim()).length > 0
                        ? passengers
                            .filter((p) => p.name.trim())
                            .map((p) => `${p.name}${p.mobile ? ` (${p.mobile})` : ""}`)
                            .join(", ")
                        : travelerName || selectedCustomerName || "—"}
                    </span>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-medium block">
                      OPERATING ENTITY &amp; BILLING MODE
                    </span>
                    <span className="text-xs font-medium text-slate-800 block mt-0.5">
                      {selectedEntityName || "RK Travels"}
                    </span>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border mt-1 ${
                      clientType === "Individual Customer"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}>
                      {clientType}
                    </span>
                  </div>
                </div>

                {/* Trip Assignment, Route, Schedule & Odometer Details */}
                <div className="p-3 bg-slate-50/60 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                  {invoiceSettings.showTravelledPlaces && (
                    <div className="p-2 rounded bg-white border border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase block">Route</span>
                      <span className="font-medium text-slate-800 block truncate">
                        {fromLocation || "—"} → {toLocation || "—"}
                      </span>
                      {travelledPlaces.length > 0 && (
                        <span className="text-[10px] text-slate-500 block truncate mt-0.5">
                          Via: {travelledPlaces.join(", ")}
                        </span>
                      )}
                    </div>
                  )}
                  {invoiceSettings.showDutyPeriod && (
                    <div className="p-2 rounded bg-white border border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase block">Duty Period</span>
                      <span className="font-medium text-slate-800 block">
                        {startDate} {startTime} → {endDate} {endTime}
                      </span>
                      {invoiceSettings.showTripMetrics && (
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          {calculatedDuration.totalDays}D {calculatedDuration.totalHours}H ({pricingBreakdown.actualHours} total hrs)
                        </span>
                      )}
                    </div>
                  )}
                  {(invoiceSettings.showOdometer || invoiceSettings.showTripMetrics) && (
                    <div className="p-2 rounded bg-white border border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase block">Odometer &amp; Distance</span>
                      {invoiceSettings.showOdometer && (
                        <span className="font-medium text-slate-800 font-mono block">
                          {startingKm || 0} → {endingKm || 0}
                        </span>
                      )}
                      {invoiceSettings.showTripMetrics && (
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          Total: {calculatedTotalKm} KM (Incl: {pricingBreakdown.includedKm} KM / {pricingBreakdown.includedHours} Hrs)
                        </span>
                      )}
                    </div>
                  )}
                  {invoiceSettings.showVehicle && (
                    <div className="p-2 rounded bg-white border border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase block">Vehicle &amp; Driver</span>
                      <span className="font-medium text-slate-800 block truncate">
                        {selectedVehicleReg || selectedVehicleCategory || "Unassigned"}
                      </span>
                      <span className="text-[10px] text-slate-500 block truncate mt-0.5">
                        Driver: {selectedDriverName || "Unassigned"}
                      </span>
                    </div>
                  )}
                </div>

                {/* Every Non-Zero Calculated Line Item (Filtered by Invoice Settings) */}
                {(() => {
                  const s = invoiceSettings;
                  const visBase = s.showBaseFare && pricingBreakdown.baseFare > 0 ? pricingBreakdown.baseFare : 0;
                  const visExtraKm = s.showExtraKm && pricingBreakdown.extraKmCost > 0 ? pricingBreakdown.extraKmCost : 0;
                  const visExtraHrs = s.showExtraHours && pricingBreakdown.extraHoursCost > 0 ? pricingBreakdown.extraHoursCost : 0;
                  const visBata = s.showDriverBata && pricingBreakdown.driverBataCost > 0 ? pricingBreakdown.driverBataCost : 0;
                  const totalNightHalt = pricingBreakdown.nightHaltCost + pricingBreakdown.manualNightHaltCost;
                  const visNightHalt = s.showNightHalt && totalNightHalt > 0 ? totalNightHalt : 0;
                  const visFuel = s.showFuelCharges && pricingBreakdown.fuelChargesCost > 0 ? pricingBreakdown.fuelChargesCost : 0;
                  const visTolls = s.showTolls && pricingBreakdown.tollsAmount > 0 ? pricingBreakdown.tollsAmount : 0;
                  const visParking = s.showParking && pricingBreakdown.parkingAmount > 0 ? pricingBreakdown.parkingAmount : 0;
                  const visPermit = s.showStatePermit && pricingBreakdown.statePermitAmount > 0 ? pricingBreakdown.statePermitAmount : 0;
                  const visMeals = s.showMeals && pricingBreakdown.mealsAmount > 0 ? pricingBreakdown.mealsAmount : 0;
                  const visEntryTax = s.showInterstateEntryTax && pricingBreakdown.interstateTaxAmount > 0 ? pricingBreakdown.interstateTaxAmount : 0;
                  const visPassThrough = visTolls + visParking + visPermit + visMeals + visEntryTax;
                  const visGross = visBase + visExtraKm + visExtraHrs + visBata + visNightHalt + visFuel + visPassThrough;
                  const visDiscount = s.showDiscount && pricingBreakdown.discount > 0 ? pricingBreakdown.discount : 0;
                  const visNetBilled = Math.max(0, visGross - visDiscount);
                  const visAdvance = s.showAdvancePaid && pricingBreakdown.customerAdvance > 0 ? pricingBreakdown.customerAdvance : 0;
                  const visNetPayable = Math.max(0, visNetBilled - visAdvance);

                  return (
                    <div className="p-3.5 divide-y divide-slate-100 text-xs font-normal">
                      {visBase > 0 && (
                        <div className="flex items-start justify-between py-2 first:pt-0">
                          <div>
                            <span className="text-slate-800 font-medium block">
                              Base Fare ({selectedTariffType} — {selectedPackageName || "Plan"})
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Includes {pricingBreakdown.includedHours} Hrs / {pricingBreakdown.includedKm} KM
                            </span>
                          </div>
                          <span className="font-mono text-slate-900 font-medium">
                            ₹{visBase.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {visExtraKm > 0 && (
                        <div className="flex items-start justify-between py-2">
                          <div>
                            <span className="text-slate-700 block">
                              Extra Distance ({pricingBreakdown.extraKm} KM @ ₹{pricingBreakdown.extraKmRate}/KM)
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {calculatedTotalKm} total KM − {pricingBreakdown.includedKm} incl. KM
                            </span>
                          </div>
                          <span className="font-mono text-slate-900">
                            + ₹{visExtraKm.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {visExtraHrs > 0 && (
                        <div className="flex items-start justify-between py-2">
                          <div>
                            <span className="text-slate-700 block">
                              Extra Hours ({pricingBreakdown.extraHours} Hrs @ ₹{pricingBreakdown.extraHoursRate}/hr)
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {pricingBreakdown.actualHours} total Hrs − {pricingBreakdown.includedHours} incl. Hrs
                            </span>
                          </div>
                          <span className="font-mono text-slate-900">
                            + ₹{visExtraHrs.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {visBata > 0 && (
                        <div className="flex items-center justify-between py-2">
                          <span className="text-slate-700">Driver Bata</span>
                          <span className="font-mono text-slate-900">
                            + ₹{visBata.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {visNightHalt > 0 && (
                        <div className="flex items-start justify-between py-2">
                          <div>
                            <span className="text-slate-700 block">Night Halt</span>
                            <span className="text-[10px] text-slate-400">
                              {pricingBreakdown.nightHaltCost > 0 && pricingBreakdown.manualNightHaltCost > 0
                                ? `Tariff: ₹${pricingBreakdown.nightHaltCost.toLocaleString("en-IN")} + Manual: ₹${pricingBreakdown.manualNightHaltCost.toLocaleString("en-IN")}`
                                : pricingBreakdown.nightHaltCost > 0
                                ? "Tariff Night Halt"
                                : "Manual Night Halt"}
                            </span>
                          </div>
                          <span className="font-mono text-slate-900">
                            + ₹{visNightHalt.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {visFuel > 0 && (
                        <div className="flex items-start justify-between py-2">
                          <div>
                            <span className="text-slate-700 block">Fuel Charges (Exclusive)</span>
                            {pricingBreakdown.vehicleMileageKmpl > 0 &&
                            pricingBreakdown.fuelPricePerLitre > 0 ? (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {calculatedTotalKm} KM ÷ {pricingBreakdown.vehicleMileageKmpl} km/l @ ₹
                                {pricingBreakdown.fuelPricePerLitre}/L
                              </span>
                            ) : pricingBreakdown.fuelRatePerKm > 0 ? (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {calculatedTotalKm} KM @ ₹{pricingBreakdown.fuelRatePerKm}/KM
                              </span>
                            ) : null}
                          </div>
                          <span className="font-mono text-slate-900">
                            + ₹{visFuel.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {visPassThrough > 0 && (
                        <div className="py-2 space-y-1.5 bg-slate-50/50 -mx-3.5 px-3.5">
                          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500 font-medium pb-0.5">
                            <span>Pass-Through Charges</span>
                            <span className="font-mono">
                              Subtotal: ₹{visPassThrough.toLocaleString("en-IN")}
                            </span>
                          </div>

                          {visTolls > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-700 flex items-center gap-1.5">
                                <span>Tolls</span>
                                {tollReceipts.length > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-orange-50 border border-orange-200 text-[#f16623] text-[10px]">
                                    {tollReceipts.length} attachment{tollReceipts.length > 1 ? "s" : ""}
                                  </span>
                                )}
                              </span>
                              <span className="font-mono text-slate-900">
                                + ₹{visTolls.toLocaleString("en-IN")}
                              </span>
                            </div>
                          )}

                          {visParking > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-700">Parking</span>
                              <span className="font-mono text-slate-900">
                                + ₹{visParking.toLocaleString("en-IN")}
                              </span>
                            </div>
                          )}

                          {visPermit > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-700">State Permit</span>
                              <span className="font-mono text-slate-900">
                                + ₹{visPermit.toLocaleString("en-IN")}
                              </span>
                            </div>
                          )}

                          {visMeals > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-700">Meals</span>
                              <span className="font-mono text-slate-900">
                                + ₹{visMeals.toLocaleString("en-IN")}
                              </span>
                            </div>
                          )}

                          {visEntryTax > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-700">Interstate Entry Tax</span>
                              <span className="font-mono text-slate-900">
                                + ₹{visEntryTax.toLocaleString("en-IN")}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between py-2.5 border-t border-slate-200 font-medium">
                        <span className="text-slate-800">Gross Total Amount</span>
                        <span className="font-mono text-slate-900 text-sm">
                          ₹{visGross.toLocaleString("en-IN")}
                        </span>
                      </div>

                      {visDiscount > 0 && (
                        <>
                          <div className="flex items-center justify-between py-2 text-rose-600">
                            <span>Less: Special Concession / Discount</span>
                            <span className="font-mono font-medium">
                              − ₹{visDiscount.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-2 font-medium bg-slate-50/70 -mx-3.5 px-3.5">
                            <span className="text-slate-900">Invoice Total (Gross − Discount)</span>
                            <span className="font-mono text-slate-900 text-sm">
                              ₹{visNetBilled.toLocaleString("en-IN")}
                            </span>
                          </div>
                        </>
                      )}

                      {visAdvance > 0 && (
                        <div className="flex items-center justify-between py-2 text-emerald-700">
                          <span>Less: Customer Advance Paid</span>
                          <span className="font-mono font-medium">
                            − ₹{visAdvance.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2.5 border-t-2 border-slate-300 font-semibold text-sm">
                        <span className="text-slate-900">Net Balance Payable</span>
                        <span className="font-mono text-[#f16623]">
                          ₹{visNetPayable.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Status Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-[6px] border border-slate-200">
                {/* Booking Status Pipeline */}
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    BOOKING STATUS
                  </label>
                  <SearchableSelect
                    options={[
                      { value: "New", label: "New" },
                      { value: "Confirmed", label: "Confirmed" },
                      { value: "Trip In Progress", label: "Trip In Progress" },
                      { value: "Trip Completed", label: "Trip Completed" },
                      { value: "Invoice Generated", label: "Invoice Generated" },
                      { value: "Invoice Sent", label: "Invoice Sent" },
                    ]}
                    value={bookingStatus}
                    onChange={(val) => setBookingStatus(val as any)}
                  />
                </div>

                {/* Payment Status */}
                <div className="space-y-1">
                  <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                    PAYMENT STATUS (AUTO / OVERRIDE)
                  </label>
                  <SearchableSelect
                    options={[
                      { value: "Unpaid", label: "Unpaid", badge: "Unpaid", badgeColor: "red" },
                      { value: "Partial", label: "Partial", badge: "Partial", badgeColor: "amber" },
                      { value: "Paid", label: "Paid", badge: "Paid", badgeColor: "green" },
                    ]}
                    value={autoPaymentStatus}
                    onChange={(val) => setOverridePaymentStatus(val as PaymentStatus)}
                  />
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab("charges")}
                  className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
                >
                  Back
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOffCanvasOpen(false)}
                    className="h-[34px] max-h-[34px] px-3.5 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSaveBookingSubmit}
                    className="h-[34px] max-h-[34px] px-5 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-xs shadow-[#f16623]/25 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                        <span>{editingBookingId ? "Updating Booking..." : "Saving Booking..."}</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{editingBookingId ? "Update Booking" : "Save Booking"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </OffCanvas>

      {/* ===================================================================== */}
      {/* VIEW TRIP DETAILS & PAYMENT HISTORY MODAL */}
      {/* ===================================================================== */}
      <OffCanvas
        isOpen={!!viewingBooking}
        onClose={() => setViewingBooking(null)}
        title={`Trip: ${viewingBooking?.bookingNumber || ""}`}
        subtitle="Complete itinerary specs, driver assignment, pass-through charges & payment trail"
        size="2xl"
        widthClassName="max-w-2xl"
      >
        {viewingBooking && (
          <div className="space-y-4 text-xs font-normal text-slate-700">
            {/* Top Status & Advance Pipeline */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[6px] bg-slate-50 border border-slate-200">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  TRIP STATUS
                </span>
                <span className="font-semibold text-slate-900 text-xs">
                  {viewingBooking.bookingStatus}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  PAYMENT STATUS
                </span>
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                    viewingBooking.paymentStatus === "Paid"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : viewingBooking.paymentStatus === "Partial"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}
                >
                  {viewingBooking.paymentStatus}
                </span>
              </div>
            </div>

            {/* Quick Status Advance Button Bar */}
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">
                UPDATE TRIP PROGRESS
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    "New",
                    "Confirmed",
                    "Trip In Progress",
                    "Trip Completed",
                    "Invoice Generated",
                    "Invoice Sent",
                  ] as BookingStatus[]
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      handleUpdateBookingStatus(viewingBooking.id, st)
                    }
                    className={`h-[28px] max-h-[34px] px-2.5 rounded-[4px] text-[11px] transition cursor-pointer border ${
                      viewingBooking.bookingStatus === st
                        ? "bg-[#f16623] text-white border-[#f16623] font-medium"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 font-normal"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Itinerary Details */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-[6px] border border-slate-200 bg-white">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  {viewingBooking.clientType === "Individual Customer" ||
                  viewingBooking.customerType === "Individual Customer"
                    ? "INDIVIDUAL CUSTOMER"
                    : "CUSTOMER COMPANY"}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-medium text-slate-900 block">
                    {viewingBooking.customerName}
                  </span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded font-medium border ${
                      viewingBooking.clientType === "Individual Customer" ||
                      viewingBooking.customerType === "Individual Customer"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}
                  >
                    {viewingBooking.clientType === "Individual Customer" ||
                    viewingBooking.customerType === "Individual Customer"
                      ? "Individual"
                      : "Company"}
                  </span>
                </div>
                {viewingBooking.passengers && viewingBooking.passengers.length > 1 ? (
                  <div className="mt-1 space-y-1">
                    <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">
                      Passengers ({viewingBooking.passengers.length})
                    </span>
                    <div className="space-y-1 bg-slate-50 p-2 rounded-[6px] border border-slate-200/60 max-h-36 overflow-y-auto">
                      {viewingBooking.passengers.map((p, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-600 text-[9px] font-bold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <span className="font-medium text-slate-900">{p.name}</span>
                            {idx === 0 && (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-orange-100 text-[#f16623] font-medium">
                                Lead
                              </span>
                            )}
                          </div>
                          {p.mobile && (
                            <span className="text-[11px] text-slate-500 font-mono">
                              {p.mobile}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    Traveler: {viewingBooking.travelerName}{" "}
                    {viewingBooking.travelerMobile ? `(${viewingBooking.travelerMobile})` : ""}
                  </span>
                )}
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  OPERATING ENTITY
                </span>
                <span className="font-medium text-slate-900 block">
                  {viewingBooking.entityName || "RK Travels"}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  ROUTE
                </span>
                <span className="font-medium text-slate-900">
                  {viewingBooking.fromLocation} → {viewingBooking.toLocation}
                </span>
                {viewingBooking.totalKm > 0 && (
                  <span className="text-[11px] text-slate-400 block font-mono">
                    Total: {viewingBooking.totalKm} KM
                  </span>
                )}
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  DATES &amp; DURATION
                </span>
                <span className="font-medium text-slate-900">
                  {viewingBooking.startDate} to {viewingBooking.endDate}
                </span>
                <span className="text-[11px] text-[#f16623] block">
                  {viewingBooking.durationText}
                </span>
              </div>
            </div>

            {/* Vehicle & Driver */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-[6px] border border-slate-200 bg-white">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  ASSIGNED VEHICLE
                </span>
                <span className="font-medium text-slate-900 block">
                  {viewingBooking.vehicleRegNumber || "Not assigned"}
                </span>
                <span className="text-[11px] text-slate-500">
                  {viewingBooking.vehicleCategory}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  ASSIGNED DRIVER
                </span>
                <span className="font-medium text-slate-900 block">
                  {viewingBooking.driverName || "Not assigned"}
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {viewingBooking.driverMobile || ""}
                </span>
              </div>
            </div>

            {/* Pass-through Charges Breakdown */}
            <div className="border border-slate-200 rounded-[6px] p-3 bg-white space-y-2">
              <span className="text-[10px] text-slate-400 uppercase font-medium block border-b border-slate-100 pb-1">
                PASS-THROUGH CHARGES SUMMARY
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] block">TOLLS</span>
                  <span className="font-mono">₹{viewingBooking.tolls || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">PARKING</span>
                  <span className="font-mono">₹{viewingBooking.parking || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">
                    STATE PERMIT
                  </span>
                  <span className="font-mono">
                    ₹{viewingBooking.statePermit || 0}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">MEALS</span>
                  <span className="font-mono">₹{viewingBooking.meals || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">
                    INTERSTATE ENTRY
                  </span>
                  <span className="font-mono">
                    ₹{viewingBooking.interstateEntryTax || 0}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">
                    NIGHT HALT
                  </span>
                  <span className="font-mono">
                    ₹{viewingBooking.nightHalt || 0}
                  </span>
                </div>
                {viewingBooking.discount && viewingBooking.discount > 0 ? (
                  <div>
                    <span className="text-slate-400 text-[10px] block">
                      DISCOUNT
                    </span>
                    <span className="font-mono text-rose-600">
                      − ₹{viewingBooking.discount.toLocaleString("en-IN")}
                    </span>
                  </div>
                ) : null}
              </div>

              {viewingBooking.tollReceipts && viewingBooking.tollReceipts.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <span className="text-[10px] text-slate-400 uppercase font-medium block">
                    UPLOADED TOLL RECEIPTS ({viewingBooking.tollReceipts.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingBooking.tollReceipts.map((tr, idx) => (
                      <a
                        key={`${tr.url}-${idx}`}
                        href={tr.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] border border-slate-200 bg-slate-50 hover:bg-orange-50 hover:border-[#f16623]/40 text-[11px] text-slate-700 transition"
                      >
                        <FileText className="w-3 h-3 text-[#f16623]" />
                        <span className="truncate max-w-[160px]">{tr.name}</span>
                        <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Fare & Billing Summary */}
            <div className="border border-slate-200 rounded-[6px] p-3 bg-slate-50/70 space-y-1.5 text-xs">
              <span className="text-[10px] text-slate-400 uppercase font-medium block border-b border-slate-200/70 pb-1">
                BILLING &amp; DISCOUNT SUMMARY
              </span>
              <div className="flex justify-between">
                <span className="text-slate-600">Gross Amount</span>
                <span className="font-mono font-medium text-slate-900">
                  ₹{(viewingBooking.grossAmount || 0).toLocaleString("en-IN")}
                </span>
              </div>
              {viewingBooking.discount && viewingBooking.discount > 0 ? (
                <div className="flex justify-between text-rose-600">
                  <span>Less: Discount</span>
                  <span className="font-mono font-medium">
                    − ₹{viewingBooking.discount.toLocaleString("en-IN")}
                  </span>
                </div>
              ) : null}
              {viewingBooking.customerAdvance > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Less: Customer Advance</span>
                  <span className="font-mono font-medium">
                    − ₹{viewingBooking.customerAdvance.toLocaleString("en-IN")}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-slate-200 font-semibold text-slate-900">
                <span>Balance Payable</span>
                <span className="font-mono text-[#f16623]">
                  ₹{(viewingBooking.balanceAmount ?? viewingBooking.netAmount ?? 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Payment History Section */}
            <div className="border border-slate-200 rounded-[6px] p-3 bg-white space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <div className="flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#f16623]" />
                  <span className="font-semibold text-slate-900 text-xs">
                    Payment History
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleOpenCollectPayment(viewingBooking);
                  }}
                  className="h-[24px] max-h-[34px] px-2 rounded-[4px] bg-[#f16623] hover:bg-[#d95318] text-white text-[10px] font-medium cursor-pointer"
                >
                  + Add Payment
                </button>
              </div>

              {!viewingBooking.paymentHistory ||
              viewingBooking.paymentHistory.length === 0 ? (
                <p className="text-[11px] text-slate-400 py-3 text-center">
                  No payment entries recorded yet.
                </p>
              ) : (
                <div className="space-y-1.5 divide-y divide-slate-100">
                  {viewingBooking.paymentHistory.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="pt-1.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-medium text-slate-900 flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                              item.paymentMode === "UPI"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : item.paymentMode === "Cash"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : item.paymentMode === "Card"
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : item.paymentMode === "Split"
                                ? "bg-orange-50 text-[#f16623] border-orange-200"
                                : "bg-slate-100 text-slate-700 border-slate-200"
                            }`}
                          >
                            {item.paymentMode === "Split" ? "Split Payment" : item.paymentMode}
                          </span>
                          <span>{item.date} {item.time ? `@ ${item.time}` : ""}</span>
                        </div>
                        {item.paymentMode === "Split" && item.splits && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono">
                            <span className="font-semibold text-slate-700 font-sans">Split Breakdown:</span>
                            {Number(item.splits.upi) > 0 && (
                              <span className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded border border-purple-100 flex items-center gap-0.5">
                                UPI: ₹{Number(item.splits.upi).toLocaleString("en-IN")}
                              </span>
                            )}
                            {Number(item.splits.cash) > 0 && (
                              <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-100 flex items-center gap-0.5">
                                Cash: ₹{Number(item.splits.cash).toLocaleString("en-IN")}
                              </span>
                            )}
                            {Number(item.splits.card) > 0 && (
                              <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-100 flex items-center gap-0.5">
                                Card: ₹{Number(item.splits.card).toLocaleString("en-IN")}
                              </span>
                            )}
                          </div>
                        )}
                        {item.referenceNumber && (
                          <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                            Ref / UTR: {item.referenceNumber}
                          </span>
                        )}
                        {item.notes && (
                          <span className="text-[10px] text-slate-500 italic block mt-0.5">
                            {item.notes}
                          </span>
                        )}
                      </div>
                      <div className="font-mono font-semibold text-emerald-700">
                        ₹{item.amount.toLocaleString("en-IN")}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isAllocatingInvoice}
                  onClick={() => {
                    const b = viewingBooking;
                    handleGenerateInvoice(b);
                  }}
                  className="h-[34px] max-h-[34px] px-3.5 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] disabled:opacity-60 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {viewingBooking.invoiceNumber ? (
                    <>
                      <FileText className="w-3.5 h-3.5" />
                      <span>View Invoice ({viewingBooking.invoiceNumber})</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Invoice</span>
                    </>
                  )}
                </button>

                {/* Close Booking Button - STRICTLY Super Admin ONLY */}
                {isSuperAdmin && !viewingBooking.isClosed && (
                  <button
                    type="button"
                    disabled={isClosingBooking}
                    onClick={() => handleCloseBooking(viewingBooking)}
                    className="h-[34px] max-h-[34px] px-3.5 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Close booking, include authorized signature, and deliver invoice via WhatsApp"
                  >
                    {isClosingBooking ? (
                      <>
                        <IosSpinner className="w-3.5 h-3.5 animate-spin" />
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

                {viewingBooking.isClosed && (
                  <span className="h-[34px] px-3 rounded-[6px] bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Closed &amp; Signed</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const b = viewingBooking;
                    setViewingBooking(null);
                    setTripSheetBooking(b);
                  }}
                  className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-orange-200 bg-orange-50 hover:bg-orange-100 text-[#f16623] text-xs font-medium transition flex items-center gap-1.5 cursor-pointer"
                  title="View / Print Trip Sheet"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Trip Sheet</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const b = viewingBooking;
                    setViewingBooking(null);
                    handleOpenEditBooking(b);
                  }}
                  className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-orange-200 bg-orange-50 hover:bg-orange-100 text-[#f16623] text-xs font-medium transition flex items-center gap-1.5 cursor-pointer"
                  title="Edit this booking"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Booking</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const b = viewingBooking;
                    handleDeleteBooking(b);
                  }}
                  className="h-[34px] max-h-[34px] px-3 rounded-[6px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer"
                  title="Delete this booking"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setViewingBooking(null)}
                className="h-[34px] max-h-[34px] px-4 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </OffCanvas>

      {/* ===================================================================== */}
      {/* COLLECT / RECORD PAYMENT MODAL */}
      {/* ===================================================================== */}
      <OffCanvas
        isOpen={!!collectingBooking}
        onClose={() => setCollectingBooking(null)}
        title="Collect Payment"
        subtitle={`Recording payment for trip ${collectingBooking?.bookingNumber || ""}`}
        size="md"
        widthClassName="max-w-md"
      >
        {collectingBooking && (
          <div className="space-y-3.5 text-xs font-normal">
            {/* Bill Summary */}
            <div className="p-3 rounded-[6px] bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Gross Bill Amount:</span>
                <span className="font-mono font-medium text-slate-900">
                  ₹{(collectingBooking.grossAmount || 0).toLocaleString("en-IN")}
                </span>
              </div>
              {collectingBooking.discount && collectingBooking.discount > 0 ? (
                <div className="flex justify-between text-rose-600">
                  <span>Less: Special Discount:</span>
                  <span className="font-mono font-medium">
                    − ₹{collectingBooking.discount.toLocaleString("en-IN")}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-slate-500">Total Received So Far:</span>
                <span className="font-mono font-medium text-emerald-700">
                  ₹{(collectingBooking.receivedAmount || 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 text-slate-900 font-medium">
                <span>Remaining Balance Due:</span>
                <span className="font-mono text-[#f16623]">
                  ₹{(collectingBooking.balanceAmount || collectingBooking.netAmount || 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Error Message */}
            {collectError && (
              <div className="p-2.5 rounded-[6px] bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span>{collectError}</span>
              </div>
            )}

            {/* Payment Collection Date */}
            <div className="space-y-1">
              <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                COLLECTION DATE *
              </label>
              <CustomDatePicker
                value={collectDate}
                onChange={(val) => setCollectDate(val)}
                className="w-full h-[34px] text-xs font-normal"
              />
            </div>

            {/* Payment Mode Selector: UPI, Cash, Card, Split */}
            <div className="space-y-1">
              <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                PAYMENT METHOD *
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(["UPI", "Cash", "Card", "Split"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setCollectMode(m);
                      setCollectError(null);
                    }}
                    className={`h-[34px] max-h-[34px] rounded-[6px] text-xs font-normal border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      collectMode === m
                        ? "border-[#f16623] bg-orange-50/80 text-[#f16623] font-medium"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {m === "UPI" && <QrCode className="w-3.5 h-3.5" />}
                    {m === "Cash" && <Banknote className="w-3.5 h-3.5" />}
                    {m === "Card" && <CreditCard className="w-3.5 h-3.5" />}
                    {m === "Split" && <Coins className="w-3.5 h-3.5" />}
                    <span>{m === "Split" ? "Split Payment" : m}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* If Single Payment Mode: Show Single Amount to Collect Input */}
            {collectMode !== "Split" ? (
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  AMOUNT TO COLLECT (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 focus:outline-none focus:border-[#f16623] font-mono font-medium"
                />
              </div>
            ) : (
              /* If Split: Ask in which method how much amount is received */
              <div className="p-3 bg-orange-50/50 border border-[#f16623]/25 rounded-[6px] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-800 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-[#f16623]" />
                    Split Payment Breakdown (Amounts in Each Method):
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 font-bold">
                    Total: ₹{((Number(splitUpi) || 0) + (Number(splitCash) || 0) + (Number(splitCard) || 0)).toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 flex items-center gap-1">
                      <QrCode className="w-3 h-3 text-blue-600" />
                      UPI Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0"
                      value={splitUpi}
                      onChange={(e) => setSplitUpi(e.target.value)}
                      className="w-full h-[32px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 font-mono focus:outline-none focus:border-[#f16623]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 flex items-center gap-1">
                      <Banknote className="w-3 h-3 text-emerald-600" />
                      Cash Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0"
                      value={splitCash}
                      onChange={(e) => setSplitCash(e.target.value)}
                      className="w-full h-[32px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 font-mono focus:outline-none focus:border-[#f16623]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-slate-600 flex items-center gap-1">
                      <CreditCard className="w-3 h-3 text-purple-600" />
                      Card Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0"
                      value={splitCard}
                      onChange={(e) => setSplitCard(e.target.value)}
                      className="w-full h-[32px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 font-mono focus:outline-none focus:border-[#f16623]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* If UPI, ask for Reference Number (Mandatory as per user spec) */}
            {collectMode === "UPI" && (
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  UPI REFERENCE NUMBER / UTR / TXN ID *
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI/123456789012 or GPay-98213"
                  value={collectRefNumber}
                  onChange={(e) => setCollectRefNumber(e.target.value)}
                  className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-mono"
                />
              </div>
            )}

            {/* If Card, optional card authorization ref */}
            {collectMode === "Card" && (
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  CARD TRANSACTION / INVOICE REF
                </label>
                <input
                  type="text"
                  placeholder="e.g. POS-9842 / Auth code"
                  value={collectRefNumber}
                  onChange={(e) => setCollectRefNumber(e.target.value)}
                  className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-mono"
                />
              </div>
            )}

            {/* If Split with UPI or Card, optional reference number */}
            {collectMode === "Split" && (
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  TRANSACTION / UTR / REF NUMBER (OPTIONAL)
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI Ref / Card swipe slip number"
                  value={collectRefNumber}
                  onChange={(e) => setCollectRefNumber(e.target.value)}
                  className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-mono"
                />
              </div>
            )}

            {/* Note / Remarks */}
            <div className="space-y-1">
              <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                NOTES / REMARKS
              </label>
              <input
                type="text"
                placeholder="e.g. Partial settlement from Accounts Dept"
                value={collectNotes}
                onChange={(e) => setCollectNotes(e.target.value)}
                className="w-full h-[34px] max-h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] font-normal"
              />
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCollectingBooking(null)}
                className="h-[34px] max-h-[34px] px-3.5 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isCollectingPayment}
                onClick={handleRecordPaymentSubmit}
                className="h-[34px] max-h-[34px] px-4 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-xs shadow-[#f16623]/25 disabled:opacity-50"
              >
                {isCollectingPayment ? (
                  <>
                    <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                    <span>Recording...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Record Payment</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </OffCanvas>

      {/* ===================================================================== */}
      {/* TAX INVOICE MODAL (MATCHING ATTACHED SCREENSHOT EXACTLY) */}
      {/* ===================================================================== */}
      <TaxInvoiceModal
        isOpen={!!invoiceBooking}
        onClose={() => setInvoiceBooking(null)}
        invoiceSettings={invoiceSettings}
        booking={
          invoiceBooking
            ? {
                ...invoiceBooking,
                vehicleMileageKmpl:
                  invoiceBooking.vehicleMileageKmpl ||
                  Number(
                    vehicles.find((v) => v.id === invoiceBooking.vehicleId)?.mileageKmpl
                  ) ||
                  undefined,
              }
            : null
        }
        entityData={
          rawEntities.find(
            (e) =>
              e.id === invoiceBooking?.entityId ||
              (e.legalName && e.legalName.toLowerCase() === invoiceBooking?.entityName?.toLowerCase()) ||
              (e.tradeName && e.tradeName.toLowerCase() === invoiceBooking?.entityName?.toLowerCase()) ||
              (e.entityName && e.entityName.toLowerCase() === invoiceBooking?.entityName?.toLowerCase()) ||
              (e.travelName && e.travelName.toLowerCase() === invoiceBooking?.entityName?.toLowerCase())
          ) || rawEntities[0] || null
        }
        companyData={
          rawCompanies.find(
            (c) =>
              c.id === invoiceBooking?.customerId ||
              c.legalName === invoiceBooking?.customerName ||
              c.companyName === invoiceBooking?.customerName ||
              c.name === invoiceBooking?.customerName
          ) || null
        }
        onGenerateInvoice={async (bookingId: string) => {
          const bookingItem =
            bookings.find((b) => b.id === bookingId) || invoiceBooking;
          if (bookingItem) {
            await handleGenerateInvoice(bookingItem);
          }
        }}
        isGenerating={isAllocatingInvoice}
        onCloseBooking={async (bookingId: string) => {
          const bookingItem =
            bookings.find((b) => b.id === bookingId) || invoiceBooking;
          if (bookingItem) {
            await handleCloseBooking(bookingItem);
          }
        }}
        isClosingBooking={isClosingBooking}
        onWhatsAppInvoiceSent={(bookingId: string) => {
          void markWhatsAppSent(bookingId, "invoice", false);
        }}
        onInvoicePdfUploaded={async (bookingId: string, url: string) => {
          try {
            await updateDoc(doc(db, "bookings", bookingId), {
              invoicePdfUrl: url,
              updatedAt: serverTimestamp(),
            });
            setBookings((prev) =>
              prev.map((b) =>
                b.id === bookingId ? { ...b, invoicePdfUrl: url } : b
              )
            );
          } catch (err) {
            console.error("Error saving invoicePdfUrl to Firestore:", err);
          }
        }}
      />

      {/* ===================================================================== */}
      {/* TRIP SHEET MODAL */}
      {/* ===================================================================== */}
      <TripSheetModal
        isOpen={!!tripSheetBooking}
        onClose={() => setTripSheetBooking(null)}
        booking={tripSheetBooking}
        onWhatsAppDriverSent={(bookingId: string) => {
          void markWhatsAppSent(bookingId, "driver", false);
        }}
        entityData={
          rawEntities.find(
            (e) =>
              e.id === tripSheetBooking?.entityId ||
              (e.legalName &&
                e.legalName.toLowerCase() ===
                  tripSheetBooking?.entityName?.toLowerCase()) ||
              (e.tradeName &&
                e.tradeName.toLowerCase() ===
                  tripSheetBooking?.entityName?.toLowerCase()) ||
              (e.entityName &&
                e.entityName.toLowerCase() ===
                  tripSheetBooking?.entityName?.toLowerCase()) ||
              (e.travelName &&
                e.travelName.toLowerCase() ===
                  tripSheetBooking?.entityName?.toLowerCase())
          ) || rawEntities[0] || null
        }
      />
      {/* ===================================================================== */}
      {/* SEND INVOICE PDF VIA EMAIL MODAL */}
      {/* ===================================================================== */}
      {emailBooking && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in-50 duration-150">
          <div className="w-full max-w-md bg-white rounded-[8px] shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-[5px] bg-[#f16623] text-white flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold">Send Tax Invoice via Email</h3>
                  <p className="text-[10px] text-slate-400">
                    Booking #{emailBooking.bookingNumber} &bull; {emailBooking.customerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmailBooking(null)}
                className="w-6 h-6 flex items-center justify-center rounded text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendInvoiceEmail();
              }}
              className="p-4 space-y-3"
            >
              {emailError && (
                <div className="p-2.5 rounded-[6px] bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                  <span>{emailError}</span>
                </div>
              )}

              {/* Recipient Email */}
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  CUSTOMER / COMPANY EMAIL ADDRESS *
                </label>
                <input
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  className="w-full h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 focus:outline-none focus:border-[#f16623]"
                />
                <span className="text-[10px] text-slate-400 block">
                  Pre-filled from company / customer records. You can modify before sending.
                </span>
              </div>

              {/* Subject */}
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  EMAIL SUBJECT *
                </label>
                <input
                  type="text"
                  required
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 focus:outline-none focus:border-[#f16623]"
                />
              </div>

              {/* Custom Note/Message */}
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  NOTE / MESSAGE (OPTIONAL)
                </label>
                <textarea
                  rows={2}
                  value={emailCustomMessage}
                  onChange={(e) => setEmailCustomMessage(e.target.value)}
                  className="w-full p-2 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 focus:outline-none focus:border-[#f16623] resize-none"
                />
              </div>

              {/* Attachment Badge */}
              <div className="p-2.5 rounded-[6px] bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#f16623]" />
                  <div className="text-xs">
                    <span className="font-medium text-slate-800">Attached Tax Invoice:</span>
                    <span className="text-[11px] text-slate-500 font-mono block">
                      Invoice_{emailBooking.invoiceNumber || emailBooking.bookingNumber}.pdf
                    </span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium">
                  PDF Generated
                </span>
              </div>

              {/* Sender Info Notice */}
              <div className="text-[10px] text-slate-500 bg-orange-50/60 p-2 rounded-[5px] border border-orange-100 flex items-center justify-between">
                <span>Sender: <strong className="text-slate-800">rktravels.vja@gmail.com</strong></span>
                <span className="text-slate-400 font-mono">Via Gmail SMTP</span>
              </div>

              {/* Modal Actions */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEmailBooking(null)}
                  disabled={isSendingEmail}
                  className="h-[34px] px-3.5 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingEmail}
                  className="h-[34px] px-4 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-xs shadow-[#f16623]/25 disabled:opacity-50"
                >
                  {isSendingEmail ? (
                    <>
                      <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending PDF Email...</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Invoice Email</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* WHATSAPP CLOUD API QUICK DISPATCH MODAL */}
      {/* ===================================================================== */}
      {whatsAppModalBooking && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in-50 duration-150 select-text">
          <div className="w-full max-w-lg bg-white rounded-[8px] shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-[5px] bg-emerald-600 text-white flex items-center justify-center">
                  <WhatsAppIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold">
                    Send WhatsApp Notification
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Booking #{whatsAppModalBooking.bookingNumber} &bull;{" "}
                    {whatsAppModalBooking.travelerName ||
                      whatsAppModalBooking.customerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsAppModalBooking(null)}
                className="w-6 h-6 flex items-center justify-center rounded text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 space-y-3.5 text-xs">
              {/* Message Template Type Selector */}
              <div>
                <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">
                  Select WhatsApp Notification Template
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-[6px] border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setWhatsAppModalType("invoice");
                      setWhatsAppModalFeedback(null);
                    }}
                    className={`py-1.5 px-2 rounded-[5px] text-[11px] font-medium transition cursor-pointer text-center flex items-center justify-center gap-1 ${
                      whatsAppModalType === "invoice"
                        ? "bg-white text-emerald-700 shadow-xs border border-slate-200 font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>🧾 Trip Invoice</span>
                    {whatsAppModalBooking.whatsappSent?.invoice && (
                      <span className="px-1 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-semibold">
                        Sent
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWhatsAppModalType("confirmed");
                      setWhatsAppModalFeedback(null);
                    }}
                    className={`py-1.5 px-2 rounded-[5px] text-[11px] font-medium transition cursor-pointer text-center flex items-center justify-center gap-1 ${
                      whatsAppModalType === "confirmed"
                        ? "bg-white text-emerald-700 shadow-xs border border-slate-200 font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>🎉 Confirmed</span>
                    {whatsAppModalBooking.whatsappSent?.confirmed && (
                      <span className="px-1 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-semibold">
                        Sent
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWhatsAppModalType("driver");
                      setWhatsAppModalFeedback(null);
                    }}
                    className={`py-1.5 px-2 rounded-[5px] text-[11px] font-medium transition cursor-pointer text-center flex items-center justify-center gap-1 ${
                      whatsAppModalType === "driver"
                        ? "bg-white text-emerald-700 shadow-xs border border-slate-200 font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>🚖 Driver Assigned</span>
                    {whatsAppModalBooking.whatsappSent?.driver && (
                      <span className="px-1 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-semibold">
                        Sent
                      </span>
                    )}
                  </button>
                </div>

                {whatsAppModalBooking.whatsappSent?.[whatsAppModalType] && !whatsAppModalFeedback && (
                  <div className="mt-2 p-2 rounded-[6px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      This WhatsApp message was already sent for this booking. Click Send below only if you want to resend it.
                    </span>
                  </div>
                )}
              </div>

              {/* Template Live Preview Box */}
              <div className="bg-[#f0fdf4]/70 border border-emerald-200 rounded-[6px] p-3 text-[11.5px] leading-relaxed text-slate-800 space-y-1.5 font-sans">
                {whatsAppModalType === "invoice" && (
                  <>
                    <p className="font-semibold text-emerald-900">
                      Hello{" "}
                      {whatsAppModalBooking.travelerName ||
                        whatsAppModalBooking.customerName ||
                        "Customer"}
                      ,
                    </p>
                    <p>Thank you for choosing RK Travels! 🚖</p>
                    <p>Your trip invoice has been generated successfully.</p>
                    <div className="bg-white/80 p-2 rounded border border-emerald-100 space-y-0.5 text-[11px]">
                      <div>
                        🧾 Invoice Number:{" "}
                        <strong>
                          {whatsAppModalBooking.invoiceNumber ||
                            `#${whatsAppModalBooking.bookingNumber}`}
                        </strong>
                      </div>
                      <div>
                        📅 Invoice Date:{" "}
                        {whatsAppModalBooking.invoiceDate?.split("T")[0] ||
                          whatsAppModalBooking.startDate}
                      </div>
                      <div>
                        📍 Route: {whatsAppModalBooking.fromLocation} &rarr;{" "}
                        {whatsAppModalBooking.toLocation}
                      </div>
                      <div>
                        💰 Total Amount:{" "}
                        <strong className="text-[#f16623]">
                          ₹
                          {Number(
                            whatsAppModalBooking.netAmount ??
                              whatsAppModalBooking.grossAmount ??
                              0
                          ).toLocaleString("en-IN")}
                        </strong>
                      </div>
                      <div>
                        💳 Payment Status:{" "}
                        <strong>
                          {whatsAppModalBooking.paymentStatus?.toUpperCase() ||
                            "PAID"}
                        </strong>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Please find your invoice attached as a PDF.
                    </p>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-emerald-700 rounded border border-emerald-300 text-[10px] font-semibold">
                      <span>🔗 View Invoice</span>
                      <span className="text-slate-400 font-normal">
                        (/clientinvoices link)
                      </span>
                    </div>
                  </>
                )}

                {whatsAppModalType === "confirmed" && (
                  <>
                    <p className="font-bold text-emerald-900">
                      🎉 Booking Confirmed!
                    </p>
                    <p>
                      Dear{" "}
                      <strong>
                        {whatsAppModalBooking.travelerName ||
                          whatsAppModalBooking.customerName ||
                          "Customer"}
                      </strong>
                      ,
                    </p>
                    <p>
                      Your travel booking has been successfully confirmed! 🚖
                    </p>
                    <div className="bg-white/80 p-2 rounded border border-emerald-100 space-y-0.5 text-[11px]">
                      <div>
                        📅 Pickup Date: {whatsAppModalBooking.startDate}
                      </div>
                      <div>⏰ Pickup Time: {whatsAppModalBooking.startTime}</div>
                      <div>
                        📍 From Location: {whatsAppModalBooking.fromLocation}
                      </div>
                      <div>📍 To Location: {whatsAppModalBooking.toLocation}</div>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Thank you for choosing{" "}
                      <strong>
                        {whatsAppModalBooking.entityName || "RK Travels"}
                      </strong>
                      . Have a safe and pleasant journey! 😊
                    </p>
                  </>
                )}

                {whatsAppModalType === "driver" && (
                  <>
                    <p className="font-bold text-emerald-900">
                      🚖 Driver &amp; Vehicle Assigned!
                    </p>
                    <p>
                      Dear{" "}
                      <strong>
                        {whatsAppModalBooking.travelerName ||
                          whatsAppModalBooking.customerName ||
                          "Customer"}
                      </strong>
                      ,
                    </p>
                    <p>
                      Your trip arrangements are ready! Your driver and vehicle
                      have been successfully assigned.
                    </p>
                    <div className="bg-white/80 p-2 rounded border border-emerald-100 space-y-0.5 text-[11px]">
                      <div>
                        📅 Pickup Date: {whatsAppModalBooking.startDate}
                      </div>
                      <div>⏰ Pickup Time: {whatsAppModalBooking.startTime}</div>
                      <div>
                        🚘 Vehicle:{" "}
                        {whatsAppModalBooking.vehicleCategory || "Sedan"} (
                        {whatsAppModalBooking.vehicleRegNumber || "Assigned"})
                      </div>
                      <div>
                        👨‍✈️ Driver:{" "}
                        <strong>
                          {whatsAppModalBooking.driverName || "Driver Assigned"}
                        </strong>
                      </div>
                      <div>
                        📞 Contact:{" "}
                        <strong>
                          {whatsAppModalBooking.driverMobile || "Pending"}
                        </strong>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Thank you for choosing{" "}
                      <strong>
                        {whatsAppModalBooking.entityName || "RK Travels"}
                      </strong>
                      . Have a safe journey! 😊
                    </p>
                  </>
                )}
              </div>

              {/* Recipient Phone Input */}
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-600 uppercase tracking-wider block">
                  CUSTOMER WHATSAPP NUMBER *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9856985698 or 919856985698"
                  value={whatsAppModalPhone}
                  onChange={(e) => setWhatsAppModalPhone(e.target.value)}
                  className="w-full h-[34px] px-2.5 text-xs bg-white border border-slate-200 rounded-[6px] text-slate-900 focus:outline-none focus:border-emerald-600 font-mono"
                />
                <span className="text-[10px] text-slate-400 block">
                  Defaults to customer mobile. Prepend 91 or 10 digits accepted.
                </span>
              </div>

              {/* Feedback Alert */}
              {whatsAppModalFeedback && (
                <div
                  className={`p-2.5 rounded-[6px] text-xs border ${
                    whatsAppModalFeedback.type === "success"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : whatsAppModalFeedback.type === "error"
                      ? "bg-rose-50 text-rose-800 border-rose-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  <p className="leading-snug">
                    {whatsAppModalFeedback.message}
                  </p>
                  {whatsAppModalFeedback.waMeUrl && (
                    <div className="mt-2 pt-2 border-t border-amber-200/60 flex items-center justify-between">
                      <span className="text-[10px] text-amber-700">
                        Direct web delivery fallback:
                      </span>
                      <a
                        href={whatsAppModalFeedback.waMeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-medium transition cursor-pointer"
                      >
                        <WhatsAppIcon className="w-3 h-3" />
                        <span>Open in WhatsApp Web</span>
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Modal Actions */}
              <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100 flex-wrap">
                <button
                  type="button"
                  onClick={() => setWhatsAppModalBooking(null)}
                  disabled={isSendingWhatsAppModal || isClosingBooking}
                  className="h-[34px] px-3.5 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-normal transition cursor-pointer"
                >
                  Close
                </button>
                <div className="flex items-center gap-2 flex-wrap">
                  {whatsAppModalType === "invoice" && !whatsAppModalBooking.isClosed ? (
                    isSuperAdmin ? (
                      <button
                        type="button"
                        disabled={isClosingBooking || isSendingWhatsAppModal}
                        onClick={async () => {
                          const target = whatsAppModalBooking;
                          setWhatsAppModalBooking(null);
                          await handleCloseBooking(target);
                        }}
                        className="h-[34px] px-4 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-xs shadow-emerald-600/25"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Close Booking &amp; Send Signed Invoice</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-amber-700 bg-amber-50 px-3 py-1.5 rounded-[6px] border border-amber-200 font-medium">
                        Only Super Admin can close booking and send signed invoice.
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={isSendingWhatsAppModal || !whatsAppModalPhone}
                      onClick={handleSendWhatsAppFromModal}
                      className="h-[34px] px-4 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-xs shadow-emerald-600/25 disabled:opacity-50"
                    >
                      {isSendingWhatsAppModal ? (
                        <>
                          <IosSpinner className="w-3.5 h-3.5 animate-spin" />
                          <span>Dispatching WhatsApp...</span>
                        </>
                      ) : (
                        <>
                          <WhatsAppIcon className="w-3.5 h-3.5" />
                          <span>Send WhatsApp Notification</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Only: Invoice Display Settings Modal */}
      {isSuperAdmin && isInvoiceSettingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in-50 duration-150">
          <div className="w-full max-w-2xl max-h-[88vh] bg-white rounded-[8px] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-[5px] bg-[#f16623] text-white flex items-center justify-center">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold">Invoice Display Settings</h3>
                  <p className="text-[10px] text-slate-400">
                    Choose which invoice attributes &amp; charges appear on generated invoices (Super Admin only)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsInvoiceSettingsOpen(false)}
                className="w-6 h-6 flex items-center justify-center rounded text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
              <span className="text-slate-500">
                Unchecked items are hidden from Invoice Preview, View Invoice, Client Invoices &amp; PDF downloads.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraftInvoiceSettings({ ...DEFAULT_INVOICE_DISPLAY_SETTINGS })}
                  className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  Select All
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {INVOICE_SETTINGS_GROUPS.map((group) => (
                <div
                  key={group.title}
                  className="border border-slate-200 rounded-[6px] overflow-hidden"
                >
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-800 uppercase tracking-wider">
                      {group.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const allChecked = group.items.every(
                          (item) => draftInvoiceSettings[item.key]
                        );
                        setDraftInvoiceSettings((prev) => {
                          const next = { ...prev };
                          for (const item of group.items) {
                            next[item.key] = !allChecked;
                          }
                          return next;
                        });
                      }}
                      className="text-[10px] text-[#f16623] hover:underline cursor-pointer"
                    >
                      {group.items.every((item) => draftInvoiceSettings[item.key])
                        ? "Uncheck group"
                        : "Check all"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-slate-100">
                    {group.items.map((opt) => {
                      const enabled = Boolean(draftInvoiceSettings[opt.key]);
                      return (
                        <label
                          key={opt.key}
                          className="flex items-start gap-2.5 p-2.5 bg-white hover:bg-orange-50/30 cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={(e) =>
                              setDraftInvoiceSettings((prev) => ({
                                ...prev,
                                [opt.key]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 w-3.5 h-3.5 accent-[#f16623] rounded cursor-pointer"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-medium text-slate-800 block leading-tight">
                              {opt.label}
                            </span>
                            <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                              {opt.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsInvoiceSettingsOpen(false)}
                disabled={isSavingInvoiceSettings}
                className="h-[34px] px-3.5 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingInvoiceSettings}
                onClick={handleSaveInvoiceSettings}
                className="h-[34px] px-4 rounded-[6px] bg-[#f16623] hover:bg-[#d95318] text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSavingInvoiceSettings ? (
                  <>
                    <IosSpinner className="w-3.5 h-3.5 text-white animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Save Invoice Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Location Drawer (triggered from From / To Location in Add/Edit Booking) */}
      <AddLocationOffCanvas
        isOpen={addLocationTarget !== null}
        onClose={() => {
          setAddLocationTarget(null);
          setAddLocationInitialName("");
        }}
        initialName={addLocationInitialName}
        onLocationSaved={(loc) => {
          setDbLocations((prev) =>
            prev.some((existing) => existing.id === loc.id) ? prev : [...prev, loc]
          );
          if (addLocationTarget === "from") {
            setFromLocation(loc.name);
          } else if (addLocationTarget === "to") {
            setToLocation(loc.name);
          }
          setAddLocationTarget(null);
          setAddLocationInitialName("");
        }}
      />
    </div>
  );
}

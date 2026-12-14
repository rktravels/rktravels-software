import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  type InvoiceDisplaySettings,
  fetchInvoiceDisplaySettings,
} from "./invoice-settings";

export interface TollReceiptItem {
  url: string;
  name?: string;
  fileType?: "pdf" | "image";
  mimeType?: string;
  uploadedAt?: string;
}

export interface ClientInvoiceBundle {
  booking: Record<string, unknown>;
  entityData: Record<string, unknown>;
  companyData: Record<string, unknown>;
  invoiceSettings: InvoiceDisplaySettings;
}

export interface AttachmentBufferInput {
  bytes: Uint8Array;
  name?: string;
  mimeType?: string;
  fileType?: "pdf" | "image";
  url?: string;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

export function serializeFirestoreValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  const maybeTs = value as { toDate?: () => Date; seconds?: unknown; nanoseconds?: unknown };
  if (typeof maybeTs?.toDate === "function") {
    try {
      return maybeTs.toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (
    typeof value === "object" &&
    typeof maybeTs.seconds === "number" &&
    typeof maybeTs.nanoseconds === "number" &&
    Object.keys(value).length <= 3
  ) {
    return new Date(maybeTs.seconds * 1000).toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(serializeFirestoreValue);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return value;
}

export function normalizeTollReceipts(raw: unknown): TollReceiptItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map<TollReceiptItem | null>((item, idx) => {
      if (typeof item === "string" && item.trim()) {
        const cleanUrl = item.trim();
        const isPdf = /\.pdf(\?|$)/i.test(cleanUrl);
        return {
          url: cleanUrl,
          name: `Toll Receipt ${idx + 1}`,
          fileType: isPdf ? ("pdf" as const) : ("image" as const),
        };
      }
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        if (typeof obj.url === "string" && obj.url.trim()) {
          const cleanUrl = obj.url.trim();
          const isPdf =
            obj.fileType === "pdf" ||
            String(obj.mimeType || "").toLowerCase().includes("pdf") ||
            /\.pdf(\?|$)/i.test(cleanUrl) ||
            /\.pdf$/i.test(String(obj.name || ""));
          return {
            url: cleanUrl,
            name: String(obj.name || `Toll Receipt ${idx + 1}`),
            fileType: isPdf ? ("pdf" as const) : ("image" as const),
            mimeType: obj.mimeType ? String(obj.mimeType) : undefined,
            uploadedAt: obj.uploadedAt ? String(obj.uploadedAt) : undefined,
          };
        }
      }
      return null;
    })
    .filter((item): item is TollReceiptItem => item !== null);
}

function isPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  );
}

function isPngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

function isJpgBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function appendImageKitJpgTransform(url: string): string {
  if (!url) return url;
  if (url.includes("tr=f-jpg")) return url;
  return url.includes("?") ? `${url}&tr=f-jpg` : `${url}?tr=f-jpg`;
}

export async function mergePdfAndAttachments(
  invoicePdfBytes: Uint8Array,
  attachments: AttachmentBufferInput[],
  fetchConvertedImage?: (url: string) => Promise<Uint8Array | null>
): Promise<{ pdfBytes: Uint8Array; mergedAttachmentCount: number; failedAttachmentCount: number }> {
  const mergedPdf = await PDFDocument.load(invoicePdfBytes);
  const font = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await mergedPdf.embedFont(StandardFonts.Helvetica);

  let mergedAttachmentCount = 0;
  let failedAttachmentCount = 0;

  for (let i = 0; i < attachments.length; i++) {
    const att = attachments[i];
    let bytes = att.bytes;
    const label = att.name || `Toll Attachment ${i + 1}`;

    try {
      const mime = String(att.mimeType || "").toLowerCase();

      if (isPdfBytes(bytes) || att.fileType === "pdf" || mime.includes("pdf")) {
        if (!isPdfBytes(bytes)) {
          failedAttachmentCount++;
          continue;
        }
        const donorPdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copiedPages = await mergedPdf.copyPages(donorPdf, donorPdf.getPageIndices());
        for (const page of copiedPages) {
          mergedPdf.addPage(page);
        }
        mergedAttachmentCount++;
        continue;
      }

      // If image isn't PNG or JPEG (e.g., WebP/HEIC), try ImageKit JPEG transformation
      if (!isPngBytes(bytes) && !isJpgBytes(bytes) && att.url && fetchConvertedImage) {
        const converted = await fetchConvertedImage(appendImageKitJpgTransform(att.url));
        if (converted && (isPngBytes(converted) || isJpgBytes(converted))) {
          bytes = converted;
        }
      }

      let embeddedImage: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
      if (isPngBytes(bytes)) {
        embeddedImage = await mergedPdf.embedPng(bytes);
      } else if (isJpgBytes(bytes)) {
        embeddedImage = await mergedPdf.embedJpg(bytes);
      }

      if (!embeddedImage) {
        failedAttachmentCount++;
        continue;
      }

      const page = mergedPdf.addPage([A4_WIDTH, A4_HEIGHT]);
      const margin = 32;
      const headerHeight = 36;

      page.drawText(`Toll Receipt Attachment ${i + 1}`, {
        x: margin,
        y: A4_HEIGHT - margin - 4,
        size: 11,
        font,
        color: rgb(0.06, 0.09, 0.16),
      });
      page.drawText(label.slice(0, 80), {
        x: margin,
        y: A4_HEIGHT - margin - 18,
        size: 8.5,
        font: regularFont,
        color: rgb(0.39, 0.45, 0.55),
      });

      const availWidth = A4_WIDTH - margin * 2;
      const availHeight = A4_HEIGHT - margin * 2 - headerHeight;
      const scale = Math.min(availWidth / embeddedImage.width, availHeight / embeddedImage.height, 1);
      const drawWidth = embeddedImage.width * scale;
      const drawHeight = embeddedImage.height * scale;
      const drawX = margin + (availWidth - drawWidth) / 2;
      const drawY = margin + (availHeight - drawHeight) / 2;

      page.drawImage(embeddedImage, {
        x: drawX,
        y: drawY,
        width: drawWidth,
        height: drawHeight,
      });

      mergedAttachmentCount++;
    } catch (err) {
      console.warn(`Failed merging toll attachment ${label}:`, err);
      failedAttachmentCount++;
    }
  }

  const finalBytes = await mergedPdf.save();
  return {
    pdfBytes: finalBytes,
    mergedAttachmentCount,
    failedAttachmentCount,
  };
}

export async function fetchClientInvoiceBundle(
  invoiceId: string
): Promise<ClientInvoiceBundle | null> {
  const cleanId = decodeURIComponent(String(invoiceId || "")).trim();
  if (!cleanId) return null;

  const { collection, doc, getDoc, getDocs, limit, query, where } = await import(
    "firebase/firestore"
  );
  const { db } = await import("@/lib/firebase");

  let bookingDocSnap: { id: string; data: () => Record<string, unknown> } | null = null;

  // 1. Direct document ID lookup
  try {
    const directSnap = await getDoc(doc(db, "bookings", cleanId));
    if (directSnap.exists()) {
      bookingDocSnap = directSnap;
    }
  } catch (err) {
    console.warn("Direct booking lookup failed:", err);
  }

  // 2. Fallback lookup by invoiceNumber
  if (!bookingDocSnap) {
    try {
      const invSnap = await getDocs(
        query(collection(db, "bookings"), where("invoiceNumber", "==", cleanId), limit(1))
      );
      if (!invSnap.empty) {
        bookingDocSnap = invSnap.docs[0];
      }
    } catch (err) {
      console.warn("invoiceNumber booking lookup failed:", err);
    }
  }

  // 3. Fallback lookup by bookingNumber
  if (!bookingDocSnap) {
    try {
      const bkSnap = await getDocs(
        query(collection(db, "bookings"), where("bookingNumber", "==", cleanId), limit(1))
      );
      if (!bkSnap.empty) {
        bookingDocSnap = bkSnap.docs[0];
      }
    } catch (err) {
      console.warn("bookingNumber booking lookup failed:", err);
    }
  }

  if (!bookingDocSnap) return null;

  const booking = serializeFirestoreValue({
    id: bookingDocSnap.id,
    ...bookingDocSnap.data(),
  }) as Record<string, unknown>;

  // Resolve Entity Data (entities -> travels fallback, matching entityId or entityName)
  let entityData: Record<string, unknown> = {};
  if (booking.entityId) {
    try {
      const eSnap = await getDoc(doc(db, "entities", String(booking.entityId)));
      if (eSnap.exists()) {
        entityData = { id: eSnap.id, ...eSnap.data() };
      } else {
        const tSnap = await getDoc(doc(db, "travels", String(booking.entityId)));
        if (tSnap.exists()) {
          entityData = { id: tSnap.id, ...tSnap.data() };
        }
      }
    } catch (err) {
      console.warn("Entity doc lookup failed:", err);
    }
  }

  if (
    !entityData.legalName &&
    !entityData.entityName &&
    !entityData.name &&
    !entityData.paymentQrUrl &&
    !(Array.isArray(entityData.bankAccounts) && entityData.bankAccounts.length > 0)
  ) {
    try {
      const eAll = await getDocs(collection(db, "entities"));
      const entityNameLower = String(booking.entityName || "").trim().toLowerCase();
      let matchedDoc = eAll.docs.find((d) => {
        if (!entityNameLower) return false;
        const data = d.data() as Record<string, unknown>;
        return [data.legalName, data.tradeName, data.entityName, data.travelName, data.name].some(
          (val) => typeof val === "string" && val.trim().toLowerCase() === entityNameLower
        );
      });
      if (!matchedDoc && !eAll.empty) {
        matchedDoc = eAll.docs[0];
      }
      if (matchedDoc) {
        entityData = { id: matchedDoc.id, ...matchedDoc.data(), ...entityData };
      } else {
        const tList = await getDocs(query(collection(db, "travels"), limit(1)));
        if (!tList.empty) {
          entityData = { id: tList.docs[0].id, ...tList.docs[0].data(), ...entityData };
        }
      }
    } catch (err) {
      console.warn("Entity fallback lookup failed:", err);
    }
  }

  // Resolve Company / Customer Data (check companyId, customerId, then customerName)
  let companyData: Record<string, unknown> = {};
  const candidateCompanyId = String(booking.companyId || booking.customerId || "").trim();
  if (candidateCompanyId) {
    try {
      const cSnap = await getDoc(doc(db, "companies", candidateCompanyId));
      if (cSnap.exists()) {
        companyData = { id: cSnap.id, ...cSnap.data() };
      }
    } catch (err) {
      console.warn("Company doc lookup failed:", err);
    }
  }

  if (!companyData.id && booking.customerName) {
    try {
      const targetName = String(booking.customerName).trim().toLowerCase();
      const cAll = await getDocs(collection(db, "companies"));
      const matchedComp = cAll.docs.find((d) => {
        const data = d.data() as Record<string, unknown>;
        return [data.legalName, data.companyName, data.name].some(
          (val) => typeof val === "string" && val.trim().toLowerCase() === targetName
        );
      });
      if (matchedComp) {
        companyData = { id: matchedComp.id, ...matchedComp.data() };
      }
    } catch (err) {
      console.warn("Company name fallback lookup failed:", err);
    }
  }

  if (!companyData.id && candidateCompanyId) {
    try {
      const custSnap = await getDoc(doc(db, "customers", candidateCompanyId));
      if (custSnap.exists()) {
        companyData = { id: custSnap.id, ...custSnap.data() };
      }
    } catch (err) {
      console.warn("Customer doc lookup failed:", err);
    }
  }

  // Enrich vehicle mileage if needed for fuel charge display
  if (!booking.vehicleMileageKmpl && booking.vehicleId) {
    try {
      const vSnap = await getDoc(doc(db, "vehicles", String(booking.vehicleId)));
      if (vSnap.exists()) {
        const mileageVal = Number(vSnap.data()?.mileageKmpl);
        if (mileageVal > 0) {
          booking.vehicleMileageKmpl = mileageVal;
        }
      }
    } catch (err) {
      console.warn("Vehicle mileage lookup failed:", err);
    }
  }

  const invoiceSettings = await fetchInvoiceDisplaySettings();

  return {
    booking,
    entityData: serializeFirestoreValue(entityData) as Record<string, unknown>,
    companyData: serializeFirestoreValue(companyData) as Record<string, unknown>,
    invoiceSettings,
  };
}

export async function buildMergedClientInvoicePdf(invoiceId: string): Promise<{
  buffer: Buffer;
  filename: string;
  bundle: ClientInvoiceBundle;
  mergedAttachmentCount: number;
  failedAttachmentCount: number;
} | null> {
  const bundle = await fetchClientInvoiceBundle(invoiceId);
  if (!bundle) return null;

  const { generateInvoicePdf } = await import("@/lib/invoice-pdf-generator");
  const invoicePdfBuffer = await generateInvoicePdf({
    booking: bundle.booking,
    entityData: bundle.entityData,
    companyData: bundle.companyData,
    invoiceSettings: bundle.invoiceSettings,
    includeSignature: Boolean(bundle.booking.isClosed),
  });

  const receipts = normalizeTollReceipts(bundle.booking.tollReceipts);
  const fetchedAttachments: AttachmentBufferInput[] = [];

  for (const receipt of receipts) {
    try {
      const res = await fetch(receipt.url, { cache: "no-store" });
      if (!res.ok) {
        console.warn(`Failed to fetch toll receipt (${res.status}): ${receipt.url}`);
        continue;
      }
      const arrBuf = await res.arrayBuffer();
      fetchedAttachments.push({
        bytes: new Uint8Array(arrBuf),
        name: receipt.name,
        fileType: receipt.fileType,
        mimeType: receipt.mimeType || res.headers.get("content-type") || undefined,
        url: receipt.url,
      });
    } catch (err) {
      console.warn(`Error fetching toll receipt ${receipt.url}:`, err);
    }
  }

  let finalBuffer: Buffer;
  let mergedAttachmentCount = 0;
  let failedAttachmentCount = receipts.length - fetchedAttachments.length;

  if (fetchedAttachments.length > 0) {
    const mergeResult = await mergePdfAndAttachments(
      new Uint8Array(invoicePdfBuffer),
      fetchedAttachments,
      async (convertedUrl: string) => {
        try {
          const convRes = await fetch(convertedUrl, { cache: "no-store" });
          if (!convRes.ok) return null;
          return new Uint8Array(await convRes.arrayBuffer());
        } catch {
          return null;
        }
      }
    );
    finalBuffer = Buffer.from(mergeResult.pdfBytes);
    mergedAttachmentCount = mergeResult.mergedAttachmentCount;
    failedAttachmentCount += mergeResult.failedAttachmentCount;
  } else {
    finalBuffer = invoicePdfBuffer;
  }

  const rawInvNo = String(
    bundle.booking.invoiceNumber || bundle.booking.bookingNumber || bundle.booking.id || "Invoice"
  );
  const safeInvNo = rawInvNo.replace(/[^a-zA-Z0-9_-]/g, "_");

  return {
    buffer: finalBuffer,
    filename: `Invoice_${safeInvNo}.pdf`,
    bundle,
    mergedAttachmentCount,
    failedAttachmentCount,
  };
}

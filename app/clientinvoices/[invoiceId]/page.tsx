"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Loader2,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { TaxInvoiceSheet } from "@/components/TaxInvoiceSheet";
import type { InvoiceBookingData } from "@/components/TaxInvoiceModal";
import type { InvoiceDisplaySettings } from "@/lib/invoice-settings";

interface TollReceiptItem {
  url: string;
  name?: string;
  fileType?: "pdf" | "image";
  mimeType?: string;
  uploadedAt?: string;
}

interface ClientInvoiceResponse {
  success: boolean;
  booking: Record<string, unknown>;
  entityData: Record<string, unknown>;
  companyData: Record<string, unknown>;
  invoiceSettings?: Partial<InvoiceDisplaySettings>;
  tollReceipts: TollReceiptItem[];
  error?: string;
}

export default function PublicClientInvoicePage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const { invoiceId } = use(params);
  const encodedId = useMemo(() => encodeURIComponent(invoiceId || ""), [invoiceId]);

  const [data, setData] = useState<ClientInvoiceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!encodedId) return;
    let cancelled = false;

    async function fetchInvoice() {
      try {
        const res = await fetch(`/api/clientinvoices/${encodedId}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as ClientInvoiceResponse;
        if (cancelled) return;
        if (!res.ok || !json.success) {
          setError(json.error || "Invoice could not be found.");
          setData(null);
        } else {
          setError(null);
          setData(json);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load invoice details. Please try again.";
        setError(message);
        setData(null);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchInvoice();
    return () => {
      cancelled = true;
    };
  }, [encodedId, reloadTick]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((prev) => prev + 1);
  }, []);

  const booking = data?.booking || {};
  const entity = data?.entityData || {};
  const company = data?.companyData || {};
  const tollReceipts = data?.tollReceipts || [];

  const invoiceNo = String(
    booking.invoiceNumber || booking.bookingNumber || booking.id || invoiceId
  );
  const bookingNo = String(booking.bookingNumber || booking.id || "");
  const safeFileBase = invoiceNo.replace(/[^a-zA-Z0-9_-]/g, "_");
  const downloadFilename = `Invoice_${safeFileBase}.pdf`;
  const downloadUrl = `/api/clientinvoices/${encodedId}/download`;
  const inlinePdfUrl = `/api/clientinvoices/${encodedId}/download?inline=1`;

  const customerLabel = String(
    company.legalName ||
      company.name ||
      booking.companyName ||
      booking.customerName ||
      booking.travelerName ||
      "Valued Customer"
  );
  const supplierLabel = String(
    entity.legalName || entity.entityName || entity.name || booking.entityName || "RK Travels"
  );

  const handleDownloadClick = () => {
    setDownloading(true);
    setTimeout(() => {
      setDownloading(false);
    }, 3500);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-md bg-orange-50 border border-orange-200 flex items-center justify-center mb-4">
          <Loader2 className="w-6 h-6 text-[#f16623] animate-spin" />
        </div>
        <h1 className="text-base font-medium text-slate-900">Loading Tax Invoice...</h1>
        <p className="text-xs text-slate-500 mt-1">
          Preparing your invoice and attached toll documents.
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-md shadow-sm p-6 text-center">
          <div className="w-11 h-11 rounded-md bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-3">
            <AlertCircle className="w-5 h-5 text-red-600" />
          </div>
          <h1 className="text-base font-medium text-slate-900">Invoice Not Available</h1>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            {error || "We could not find a booking or invoice matching this link."}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#f16623] hover:bg-[#d95318] text-white text-xs rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-14">
      {/* Top Sticky Action Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-[#f16623] text-white flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-slate-900 truncate uppercase">
                  {supplierLabel}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-orange-50 text-[#f16623] border border-orange-200 font-mono">
                  {invoiceNo}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {customerLabel}
                {bookingNo && bookingNo !== invoiceNo ? ` • Booking #${bookingNo}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={inlinePdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open PDF</span>
            </a>

            <a
              href={downloadUrl}
              download={downloadFilename}
              onClick={handleDownloadClick}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs text-white bg-[#f16623] hover:bg-[#d95318] rounded-md shadow-xs transition-colors flex-1 sm:flex-initial"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {downloading
                  ? "Preparing PDF..."
                  : tollReceipts.length > 0
                  ? `Download Invoice + ${tollReceipts.length} Toll${
                      tollReceipts.length > 1 ? "s" : ""
                    }`
                  : "Download Invoice PDF"}
              </span>
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-2.5 sm:px-6 pt-5 space-y-5">
        {/* Exact View-Invoice Modal Paper Sheet UI (without DRAFT watermark) */}
        <TaxInvoiceSheet
          booking={booking as unknown as InvoiceBookingData}
          entityData={entity}
          companyData={company}
          invoiceSettings={data.invoiceSettings}
          showDraftWatermark={false}
          hideSignaturePendingNote={true}
        />

        {/* Attached Toll Receipts Section */}
        {tollReceipts.length > 0 && (
          <section className="max-w-[780px] mx-auto bg-white border border-slate-200 rounded-md shadow-sm overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#f16623]" />
                <h2 className="text-sm font-medium text-slate-900">
                  Toll Receipts &amp; Fastag Attachments ({tollReceipts.length})
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                All attachments below are bundled in the Download Invoice PDF
              </span>
            </div>

            <div className="p-4 space-y-4">
              {tollReceipts.map((item, index) => {
                const isPdf =
                  item.fileType === "pdf" ||
                  /\.pdf(\?|$)/i.test(item.url) ||
                  String(item.mimeType || "").toLowerCase().includes("pdf");

                return (
                  <div
                    key={`${item.url}-${index}`}
                    className="border border-slate-200 rounded-md overflow-hidden bg-slate-50/50"
                  >
                    <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {isPdf ? (
                          <FileText className="w-4 h-4 text-red-500 shrink-0" />
                        ) : (
                          <FileImage className="w-4 h-4 text-blue-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 truncate">
                            {item.name || `Toll Receipt ${index + 1}`}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Attachment #{index + 1} • {isPdf ? "PDF Document" : "Image"}
                          </p>
                        </div>
                      </div>

                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md shrink-0 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Open</span>
                      </a>
                    </div>

                    <div className="p-3 flex justify-center bg-slate-50">
                      {isPdf ? (
                        <div className="w-full space-y-2">
                          <iframe
                            title={item.name || `Toll Receipt PDF ${index + 1}`}
                            src={item.url}
                            className="w-full h-[460px] rounded border border-slate-200 bg-white hidden sm:block"
                          />
                          <div className="sm:hidden p-4 bg-white border border-slate-200 rounded text-center space-y-2">
                            <FileText className="w-7 h-7 text-red-500 mx-auto" />
                            <p className="text-xs text-slate-700">
                              PDF Toll Receipt: {item.name || `Attachment ${index + 1}`}
                            </p>
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-white bg-[#f16623] rounded-md"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              View Toll PDF
                            </a>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.url}
                            alt={item.name || `Toll Receipt ${index + 1}`}
                            loading="lazy"
                            className="max-h-[560px] w-auto max-w-full object-contain rounded border border-slate-200 bg-white"
                          />
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

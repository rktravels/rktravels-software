import { NextRequest, NextResponse } from "next/server";
import {
  sendMetaWhatsAppMessage,
  formatOrdinalDate,
  sanitizePhoneNumber,
  buildInvoicePlainText,
  InvoiceTemplateParams,
} from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      booking,
      companyData = {},
      recipientPhone,
    } = body || {};

    if (!booking || typeof booking !== "object") {
      return NextResponse.json(
        { success: false, error: "Booking details are required." },
        { status: 400 }
      );
    }

    const safeCompanyData: Record<string, unknown> =
      companyData && typeof companyData === "object" ? companyData : {};

    const targetPhone = String(
      recipientPhone ||
        booking.travelerMobile ||
        booking.customerMobile ||
        safeCompanyData.phone ||
        safeCompanyData.mobileNumber ||
        booking.contactNumber ||
        ""
    ).trim();

    if (!targetPhone) {
      return NextResponse.json(
        {
          success: false,
          error: "Recipient mobile number is missing for this booking.",
        },
        { status: 400 }
      );
    }

    // 1. Build public client invoice URL using bookingNumber (e.g. BK202600009) -> invoiceNumber -> doc id
    const safeBookingId = String(
      booking.bookingNumber ||
        booking.invoiceNumber ||
        booking.id ||
        "invoice"
    ).replace(/[^a-zA-Z0-9_-]/g, "_");
    const appBaseUrl = (
      process.env.NEXT_PUBLIC_APP_URL || "https://rktravels-software.vercel.app"
    ).replace(/\/$/, "");
    const clientInvoiceUrl = `${appBaseUrl}/clientinvoices/${safeBookingId}`;

    const cleanMetaParam = (val: string, fallback: string): string => {
      const cleaned = val.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
      return cleaned || fallback;
    };

    // 2. Prepare parameters for Meta Template
    const customerName = cleanMetaParam(
      String(
        booking.travelerName ||
          booking.customerName ||
          safeCompanyData.legalName ||
          ""
      ),
      "Customer"
    );

    const rawInvoiceNo = cleanMetaParam(
      String(booking.invoiceNumber || booking.bookingNumber || ""),
      "INV208755678"
    );
    const invoiceNumber = rawInvoiceNo.startsWith("#")
      ? rawInvoiceNo
      : `#${rawInvoiceNo}`;

    const invoiceDate = cleanMetaParam(
      formatOrdinalDate(booking.invoiceDate || booking.startDate || new Date()),
      formatOrdinalDate(new Date())
    );

    const pickupDateOrLocation = cleanMetaParam(
      booking.startDate
        ? formatOrdinalDate(booking.startDate)
        : String(booking.fromLocation || ""),
      "Pickup Location"
    );

    const dropDateOrLocation = cleanMetaParam(
      booking.endDate
        ? formatOrdinalDate(booking.endDate)
        : String(booking.toLocation || ""),
      "Drop Location"
    );

    const totalAmtNum = Number(
      booking.netAmount ?? booking.grossAmount ?? booking.baseFare ?? 0
    );
    const totalAmount = cleanMetaParam(totalAmtNum.toLocaleString("en-IN"), "0");

    const paymentStatus = cleanMetaParam(
      String(booking.paymentStatus || "PAID").toUpperCase(),
      "PAID"
    );

    const templateParams: InvoiceTemplateParams = {
      customerName,
      invoiceNumber,
      invoiceDate,
      pickupDateOrLocation,
      dropDateOrLocation,
      totalAmount,
      paymentStatus,
      invoicePdfUrl: clientInvoiceUrl,
      bookingId: String(booking.id || safeBookingId),
    };

    const plainText = buildInvoicePlainText(templateParams);

    const templateName = (
      process.env.WHATSAPP_INVOICE_TEMPLATE_NAME || "clinet_invoce_version2"
    ).trim();

    // Note: clinet_invoce_version2 on Meta has URL "https://software.rktravels.app/clientinvoices{{1}}" (no trailing slash before {{1}}),
    // so {{1}} must start with "/" to resolve to https://software.rktravels.app/clientinvoices/<bookingId>.
    const buttonUrlParam =
      templateName === "clinet_invoce_version2"
        ? `/${safeBookingId}`
        : safeBookingId;

    // Meta template components:
    // Body parameters: {{1}} customerName, {{2}} invoiceNumber, {{3}} invoiceDate, {{4}} pickup, {{5}} drop, {{6}} totalAmount, {{7}} paymentStatus
    // Button URL component: dynamic suffix
    const templateComponents: Array<Record<string, unknown>> = [
      {
        type: "body",
        parameters: [
          { type: "text", text: customerName },
          { type: "text", text: invoiceNumber },
          { type: "text", text: invoiceDate },
          { type: "text", text: pickupDateOrLocation },
          { type: "text", text: dropDateOrLocation },
          { type: "text", text: totalAmount },
          { type: "text", text: paymentStatus },
        ],
      },
      {
        type: "button",
        sub_type: "url",
        index: "0",
        parameters: [
          {
            type: "text",
            text: buttonUrlParam,
          },
        ],
      },
    ];

    // 3. Dispatch WhatsApp message
    const sendRes = await sendMetaWhatsAppMessage({
      toPhone: targetPhone,
      templateName,
      templateComponents,
      plainTextFallback: plainText,
    });

    return NextResponse.json({
      success: sendRes.success,
      configured: sendRes.configured,
      clientInvoiceUrl,
      messageId: sendRes.messageId,
      waMeUrl: sendRes.waMeUrl,
      error: sendRes.error,
      targetPhone: sanitizePhoneNumber(targetPhone),
    });
  } catch (err: unknown) {
    console.error("send-invoice WhatsApp route error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to process WhatsApp invoice.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

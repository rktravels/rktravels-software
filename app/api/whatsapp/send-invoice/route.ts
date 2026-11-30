import { NextRequest, NextResponse } from "next/server";
import { generateInvoicePdf } from "@/lib/invoice-pdf-generator";
import { uploadInvoicePdfToImageKit } from "@/lib/imagekit-upload";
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
      entityData = {},
      companyData = {},
      recipientPhone,
      includeSignature = true,
    } = body;

    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Booking details are required." },
        { status: 400 }
      );
    }

    const targetPhone =
      recipientPhone ||
      booking.travelerMobile ||
      booking.customerMobile ||
      companyData?.phone ||
      companyData?.mobileNumber ||
      booking.contactNumber ||
      "";

    if (!targetPhone) {
      return NextResponse.json(
        {
          success: false,
          error: "Recipient mobile number is missing for this booking.",
        },
        { status: 400 }
      );
    }

    // Ensure entity data contains complete bank accounts and payment QR code
    let finalEntityData = { ...entityData };
    if (!finalEntityData?.paymentQrUrl && !finalEntityData?.bankAccounts?.length) {
      try {
        const { getDocs, collection, query, limit } = await import("firebase/firestore");
        const { db } = await import("@/lib/firebase");
        const snap = await getDocs(query(collection(db, "entities"), limit(1)));
        if (!snap.empty) {
          finalEntityData = { id: snap.docs[0].id, ...snap.docs[0].data(), ...finalEntityData };
        }
      } catch (err) {
        console.warn("Could not fetch entity fallback:", err);
      }
    }

    // 1. Generate Invoice PDF Buffer matching exact layout
    const pdfBuffer = await generateInvoicePdf({
      booking,
      entityData: finalEntityData,
      companyData,
      includeSignature: Boolean(includeSignature ?? booking.isClosed ?? true),
    });

    // 2. Upload to ImageKit storage at /invoices/rktravels/
    const uploadRes = await uploadInvoicePdfToImageKit(
      pdfBuffer,
      booking.id || "booking",
      booking.invoiceNumber
    );

    const invoicePdfUrl = uploadRes.url;

    // 3. Prepare parameters for Meta Template 1
    const customerName =
      booking.travelerName ||
      booking.customerName ||
      companyData?.legalName ||
      "Customer";

    const rawInvoiceNo =
      booking.invoiceNumber || booking.bookingNumber || "INV208755678";
    const invoiceNumber = rawInvoiceNo.startsWith("#")
      ? rawInvoiceNo
      : `#${rawInvoiceNo}`;

    const invoiceDate = formatOrdinalDate(
      booking.invoiceDate || booking.startDate || new Date()
    );

    const pickupDateOrLocation = booking.startDate
      ? formatOrdinalDate(booking.startDate)
      : booking.fromLocation || "Pickup Location";

    const dropDateOrLocation = booking.endDate
      ? formatOrdinalDate(booking.endDate)
      : booking.toLocation || "Drop Location";

    const totalAmtNum = Number(
      booking.netAmount ?? booking.grossAmount ?? booking.baseFare ?? 0
    );
    const totalAmount = totalAmtNum.toLocaleString("en-IN");

    const paymentStatus = (
      booking.paymentStatus || (totalAmtNum <= 0 ? "PAID" : "PAID")
    ).toUpperCase();

    const templateParams: InvoiceTemplateParams = {
      customerName,
      invoiceNumber,
      invoiceDate,
      pickupDateOrLocation,
      dropDateOrLocation,
      totalAmount,
      paymentStatus,
      invoicePdfUrl,
      bookingId: booking.id || "booking",
    };

    const plainText = buildInvoicePlainText(templateParams);

    // Meta template components:
    // Body parameters: {{1}} customerName, {{2}} invoiceNumber, {{3}} invoiceDate, {{4}} pickup, {{5}} drop, {{6}} totalAmount, {{7}} paymentStatus
    // Button URL component: dynamic suffix or URL
    const templateComponents: any[] = [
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
    ];

    // Add button parameter for template dynamic URL button
    // Both safeBookingId and safeBookingId.pdf are uploaded to ImageKit for full compatibility
    const safeBookingId = (booking.id || "invoice").replace(/[^a-zA-Z0-9_-]/g, "_");
    templateComponents.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: [
        {
          type: "text",
          text: safeBookingId,
        },
      ],
    });

    const templateName =
      process.env.WHATSAPP_INVOICE_TEMPLATE_NAME || "rk_invoice_notification";

    // 4. Dispatch WhatsApp message
    const sendRes = await sendMetaWhatsAppMessage({
      toPhone: targetPhone,
      templateName,
      templateComponents,
      plainTextFallback: plainText,
    });

    return NextResponse.json({
      success: sendRes.success,
      configured: sendRes.configured,
      imageKitUrl: invoicePdfUrl,
      messageId: sendRes.messageId,
      waMeUrl: sendRes.waMeUrl,
      error: sendRes.error,
      targetPhone: sanitizePhoneNumber(targetPhone),
    });
  } catch (err: any) {
    console.error("send-invoice WhatsApp route error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to process WhatsApp invoice." },
      { status: 500 }
    );
  }
}

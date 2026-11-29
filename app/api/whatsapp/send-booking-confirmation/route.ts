import { NextRequest, NextResponse } from "next/server";
import {
  sendMetaWhatsAppMessage,
  formatOrdinalDate,
  format12HourTime,
  sanitizePhoneNumber,
  buildBookingConfirmedPlainText,
  BookingConfirmedTemplateParams,
} from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { booking, recipientPhone, companyName = "RK Travels" } = body;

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

    const customerName =
      booking.travelerName ||
      booking.customerName ||
      "Customer";

    const pickupDate = formatOrdinalDate(booking.startDate || new Date());
    const pickupTime = format12HourTime(booking.startTime || "10:00");
    const fromLocation = booking.fromLocation || "Origin";
    const toLocation = booking.toLocation || "Destination";
    const firmName = companyName || booking.entityName || "RK Travels";

    const params: BookingConfirmedTemplateParams = {
      customerName,
      pickupDate,
      pickupTime,
      fromLocation,
      toLocation,
      companyName: firmName,
    };

    const plainText = buildBookingConfirmedPlainText(params);

    // Meta template 2 parameters:
    // {{1}} customerName
    // {{2}} pickupDate
    // {{3}} pickupTime
    // {{4}} fromLocation
    // {{5}} toLocation
    // {{6}} companyName
    const templateComponents = [
      {
        type: "body",
        parameters: [
          { type: "text", text: customerName },
          { type: "text", text: pickupDate },
          { type: "text", text: pickupTime },
          { type: "text", text: fromLocation },
          { type: "text", text: toLocation },
          { type: "text", text: firmName },
        ],
      },
    ];

    const templateName =
      process.env.WHATSAPP_CONFIRM_TEMPLATE_NAME || "rk_booking_confirmed";

    const sendRes = await sendMetaWhatsAppMessage({
      toPhone: targetPhone,
      templateName,
      templateComponents,
      plainTextFallback: plainText,
    });

    return NextResponse.json({
      success: sendRes.success,
      configured: sendRes.configured,
      messageId: sendRes.messageId,
      waMeUrl: sendRes.waMeUrl,
      error: sendRes.error,
      targetPhone: sanitizePhoneNumber(targetPhone),
    });
  } catch (err: any) {
    console.error("send-booking-confirmation WhatsApp route error:", err);
    return NextResponse.json(
      {
        success: false,
        error:
          err.message || "Failed to process booking confirmation WhatsApp message.",
      },
      { status: 500 }
    );
  }
}

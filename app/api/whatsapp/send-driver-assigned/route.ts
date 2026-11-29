import { NextRequest, NextResponse } from "next/server";
import {
  sendMetaWhatsAppMessage,
  formatOrdinalDate,
  format12HourTime,
  sanitizePhoneNumber,
  buildDriverAssignedPlainText,
  DriverAssignedTemplateParams,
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
    const vehicleType =
      booking.vehicleCategory || booking.vehicleName || "SEDAN";
    const vehicleNumber =
      booking.vehicleRegNumber || booking.vehicleNumber || "Vehicle Assigned";
    const driverName = booking.driverName || "Driver Assigned";
    const driverContact = booking.driverMobile || "Contact Pending";
    const firmName = companyName || booking.entityName || "RK Travels";

    const params: DriverAssignedTemplateParams = {
      customerName,
      pickupDate,
      pickupTime,
      vehicleType,
      vehicleNumber,
      driverName,
      driverContact,
      companyName: firmName,
    };

    const plainText = buildDriverAssignedPlainText(params);

    // Meta template 3 parameters:
    // {{1}} customerName
    // {{2}} pickupDate
    // {{3}} pickupTime
    // {{4}} vehicleType
    // {{5}} vehicleNumber
    // {{6}} driverName
    // {{7}} driverContact
    // {{8}} companyName
    const templateComponents = [
      {
        type: "body",
        parameters: [
          { type: "text", text: customerName },
          { type: "text", text: pickupDate },
          { type: "text", text: pickupTime },
          { type: "text", text: vehicleType },
          { type: "text", text: vehicleNumber },
          { type: "text", text: driverName },
          { type: "text", text: driverContact },
          { type: "text", text: firmName },
        ],
      },
    ];

    const templateName =
      process.env.WHATSAPP_TRIPSHEET_TEMPLATE_NAME || "rk_driver_assigned";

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
    console.error("send-driver-assigned WhatsApp route error:", err);
    return NextResponse.json(
      {
        success: false,
        error:
          err.message || "Failed to process driver assignment WhatsApp message.",
      },
      { status: 500 }
    );
  }
}

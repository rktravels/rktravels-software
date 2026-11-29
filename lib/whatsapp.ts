/**
 * WhatsApp Cloud API Integration Utility
 * Handles Meta Cloud API message dispatches, template parameters, and fallbacks.
 */

export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  waMeUrl?: string;
  error?: string;
  details?: any;
  configured: boolean;
}

/**
 * Format phone number to international 12-digit Indian format (e.g. 919856985698)
 */
export function sanitizePhoneNumber(phone?: string): string {
  if (!phone) return "";
  let cleaned = phone.replace(/[^0-9]/g, "");
  // If starts with 0 and is 11 digits (e.g. 09856985698)
  if (cleaned.startsWith("0") && cleaned.length === 11) {
    cleaned = cleaned.substring(1);
  }
  // If standard 10 digit Indian number, prepend 91
  if (cleaned.length === 10) {
    cleaned = "91" + cleaned;
  }
  // If already starts with 91 and has 12 digits, keep as is
  return cleaned;
}

/**
 * Format date to ordinal format e.g. "27th Nov, 2026", "2nd Dec, 2026"
 */
export function formatOrdinalDate(d?: any): string {
  if (!d) return "";
  try {
    let dateObj: Date;
    if (typeof d === "string") {
      dateObj = new Date(d.includes("T") ? d : d + "T00:00:00");
    } else if (d.toDate && typeof d.toDate === "function") {
      dateObj = d.toDate();
    } else if (d.seconds && typeof d.seconds === "number") {
      dateObj = new Date(d.seconds * 1000);
    } else {
      dateObj = new Date(d);
    }
    if (isNaN(dateObj.getTime())) return String(d);

    const day = dateObj.getDate();
    const nth = (n: number) => {
      if (n > 3 && n < 21) return "th";
      switch (n % 10) {
        case 1:
          return "st";
        case 2:
          return "nd";
        case 3:
          return "rd";
        default:
          return "th";
      }
    };

    const month = dateObj.toLocaleString("en-IN", { month: "short" });
    const year = dateObj.getFullYear();
    return `${day}${nth(day)} ${month}, ${year}`;
  } catch {
    return String(d);
  }
}

/**
 * Format time to 12-hour format e.g. "11:00 AM", "08:30 PM"
 */
export function format12HourTime(timeStr?: string): string {
  if (!timeStr) return "10:00 AM";
  if (timeStr.includes("AM") || timeStr.includes("PM")) return timeStr;
  const parts = timeStr.split(":");
  const hours = parseInt(parts[0], 10);
  if (isNaN(hours)) return timeStr;
  const ampm = hours >= 12 ? "PM" : "AM";
  const formattedHours = hours % 12 || 12;
  return `${String(formattedHours).padStart(2, "0")}:${parts[1] || "00"} ${ampm}`;
}

/**
 * Build WhatsApp Web wa.me link with encoded text
 */
export function buildWaMeLink(phone: string, text: string): string {
  const cleanPhone = sanitizePhoneNumber(phone);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}

// ============================================================================
// TEMPLATE 1: TRIP INVOICE
// ============================================================================
export interface InvoiceTemplateParams {
  customerName: string;
  invoiceNumber: string;
  invoiceDate: string;
  pickupDateOrLocation: string;
  dropDateOrLocation: string;
  totalAmount: string;
  paymentStatus: string;
  invoicePdfUrl: string;
  bookingId: string;
}

export function buildInvoicePlainText(p: InvoiceTemplateParams): string {
  return (
`Hello ${p.customerName},

Thank you for choosing RK Travels! 🚖

Your trip invoice has been generated successfully.

🧾 Invoice Number: ${p.invoiceNumber}
📅 Invoice Date: ${p.invoiceDate}
📍 Pickup: ${p.pickupDateOrLocation}
📍 Drop: ${p.dropDateOrLocation}
💰 Total Amount: ₹${p.totalAmount}
💳 Payment Status: ${p.paymentStatus}

Please find your invoice attached as a PDF:
${p.invoicePdfUrl}

Thank you for travelling with RK Travels. We look forward to serving you again!

RK Travels
Safe Journey, Every Time! 🚘`
  );
}

// ============================================================================
// TEMPLATE 2: BOOKING CONFIRMED
// ============================================================================
export interface BookingConfirmedTemplateParams {
  customerName: string;
  pickupDate: string;
  pickupTime: string;
  fromLocation: string;
  toLocation: string;
  companyName: string;
}

export function buildBookingConfirmedPlainText(
  p: BookingConfirmedTemplateParams
): string {
  return (
`🎉 *Booking Confirmed!*

Dear ${p.customerName},

Your travel booking has been successfully confirmed! 🚖

📅 *Pickup Date:* ${p.pickupDate}
⏰ *Pickup Time:* ${p.pickupTime}
📍 *From Location:* ${p.fromLocation}
📍 *To Location:* ${p.toLocation}

Thank you for choosing *${p.companyName}*.

We appreciate your trust and look forward to serving you!

Have a safe and pleasant journey! 😊`
  );
}

// ============================================================================
// TEMPLATE 3: DRIVER & VEHICLE ASSIGNED
// ============================================================================
export interface DriverAssignedTemplateParams {
  customerName: string;
  pickupDate: string;
  pickupTime: string;
  vehicleType: string;
  vehicleNumber: string;
  driverName: string;
  driverContact: string;
  companyName: string;
}

export function buildDriverAssignedPlainText(
  p: DriverAssignedTemplateParams
): string {
  return (
`🚖 *Driver & Vehicle Assigned!*

Dear ${p.customerName},

Your trip arrangements are ready! Your driver and vehicle have been successfully assigned.

📅 *Pickup Date:* ${p.pickupDate}
⏰ *Pickup Time:* ${p.pickupTime}
🚘 *Vehicle Type:* ${p.vehicleType}
🔢 *Vehicle Number:* ${p.vehicleNumber}
👨‍✈️ *Driver Name:* ${p.driverName}
📞 *Driver Contact:* ${p.driverContact}

Thank you for choosing *${p.companyName}*.

Have a safe and pleasant journey! 😊`
  );
}

// ============================================================================
// META GRAPH API DISPATCHER
// ============================================================================

export async function sendMetaWhatsAppMessage(payload: {
  toPhone: string;
  templateName?: string;
  templateComponents?: any[];
  plainTextFallback: string;
}): Promise<WhatsAppSendResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";

  const sanitizedTo = sanitizePhoneNumber(payload.toPhone);
  const waMeFallback = buildWaMeLink(sanitizedTo, payload.plainTextFallback);

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      configured: false,
      waMeUrl: waMeFallback,
      error:
        "WhatsApp Cloud API credentials (WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN) are not configured in .env.local.",
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  // 1. Try sending as template if template name provided
  if (payload.templateName) {
    try {
      const templateBody = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: sanitizedTo,
        type: "template",
        template: {
          name: payload.templateName,
          language: { code: "en" },
          components: payload.templateComponents || [],
        },
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(templateBody),
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch {
        data = { error: { message: resText.slice(0, 200) || "Invalid response from WhatsApp API" } };
      }

      if (res.ok && data.messages && data.messages.length > 0) {
        return {
          success: true,
          configured: true,
          messageId: data.messages[0].id,
          waMeUrl: waMeFallback,
          details: data,
        };
      }

      console.warn("WhatsApp template send response not OK:", data);

      // 2. If template fails (e.g. template not found / not approved), try sending as text message
      const textRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: sanitizedTo,
          type: "text",
          text: {
            preview_url: true,
            body: payload.plainTextFallback,
          },
        }),
      });

      const textResText = await textRes.text();
      let textData: any = {};
      try {
        textData = JSON.parse(textResText);
      } catch {
        textData = { error: { message: textResText.slice(0, 200) } };
      }

      if (textRes.ok && textData.messages && textData.messages.length > 0) {
        return {
          success: true,
          configured: true,
          messageId: textData.messages[0].id,
          waMeUrl: waMeFallback,
          details: textData,
        };
      }

      const metaErrMsg =
        data?.error?.message ||
        textData?.error?.message ||
        "Meta WhatsApp API returned an error.";

      return {
        success: false,
        configured: true,
        waMeUrl: waMeFallback,
        error: metaErrMsg,
        details: { templateError: data, textError: textData },
      };
    } catch (err: any) {
      console.error("WhatsApp Cloud API exception:", err);
      return {
        success: false,
        configured: true,
        waMeUrl: waMeFallback,
        error: err.message || "Failed to reach WhatsApp Cloud API.",
      };
    }
  }

  // Fallback: Send direct text message
  try {
    const textRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: sanitizedTo,
        type: "text",
        text: {
          preview_url: true,
          body: payload.plainTextFallback,
        },
      }),
    });

    const textResText = await textRes.text();
    let textData: any = {};
    try {
      textData = JSON.parse(textResText);
    } catch {
      textData = { error: { message: textResText.slice(0, 200) } };
    }

    if (textRes.ok && textData.messages && textData.messages.length > 0) {
      return {
        success: true,
        configured: true,
        messageId: textData.messages[0].id,
        waMeUrl: waMeFallback,
        details: textData,
      };
    }

    return {
      success: false,
      configured: true,
      waMeUrl: waMeFallback,
      error: textData?.error?.message || "Failed to send WhatsApp text message.",
      details: textData,
    };
  } catch (err: any) {
    return {
      success: false,
      configured: true,
      waMeUrl: waMeFallback,
      error: err.message,
    };
  }
}

import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { generateInvoicePdf } from "@/lib/invoice-pdf-generator";
import {
  fetchInvoiceDisplaySettings,
  mergeInvoiceDisplaySettings,
} from "@/lib/invoice-settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanEnvValue(raw?: string | null, fallback = ""): string {
  const val = String(raw ?? fallback).trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    return val.slice(1, -1).trim();
  }
  return val;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      booking,
      entityData,
      companyData,
      invoiceSettings: bodyInvoiceSettings,
      recipientEmail,
      emailSubject,
      emailMessage,
    } = body || {};

    const cleanRecipient = String(recipientEmail || "").trim();
    if (!cleanRecipient || !cleanRecipient.includes("@")) {
      return NextResponse.json(
        { error: "A valid recipient email address is required." },
        { status: 400 }
      );
    }

    if (!booking || typeof booking !== "object") {
      return NextResponse.json(
        { error: "Booking details are required to generate the invoice." },
        { status: 400 }
      );
    }

    const safeEntityInput: Record<string, unknown> =
      entityData && typeof entityData === "object" ? entityData : {};
    const safeCompanyData: Record<string, unknown> =
      companyData && typeof companyData === "object" ? companyData : {};

    // Ensure entity data contains complete bank accounts and payment QR code
    let finalEntityData: Record<string, unknown> = { ...safeEntityInput };
    const hasBankAccounts =
      Array.isArray(finalEntityData.bankAccounts) &&
      finalEntityData.bankAccounts.length > 0;
    if (!finalEntityData.paymentQrUrl && !hasBankAccounts) {
      try {
        const { getDocs, collection, query, limit } = await import("firebase/firestore");
        const { db } = await import("@/lib/firebase");
        const snap = await getDocs(query(collection(db, "entities"), limit(1)));
        if (!snap.empty) {
          finalEntityData = { id: snap.docs[0].id, ...snap.docs[0].data(), ...finalEntityData };
        } else {
          const travelSnap = await getDocs(query(collection(db, "travels"), limit(1)));
          if (!travelSnap.empty) {
            finalEntityData = {
              id: travelSnap.docs[0].id,
              ...travelSnap.docs[0].data(),
              ...finalEntityData,
            };
          }
        }
      } catch (err) {
        console.warn("Could not fetch entity fallback:", err);
      }
    }

    const resolvedInvoiceSettings = bodyInvoiceSettings
      ? mergeInvoiceDisplaySettings(bodyInvoiceSettings)
      : await fetchInvoiceDisplaySettings();

    // 1. Generate the Tax Invoice PDF attachment
    const pdfBuffer = await generateInvoicePdf({
      booking,
      entityData: finalEntityData,
      companyData: safeCompanyData,
      invoiceSettings: resolvedInvoiceSettings,
      includeSignature: Boolean(body.includeSignature ?? booking.isClosed),
    });

    const invoiceNo = String(booking.invoiceNumber || booking.bookingNumber || "INV20261102");
    const safeFileInvoiceNo = invoiceNo.replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = `Invoice_${safeFileInvoiceNo}.pdf`;

    const customerName = String(
      booking.customerName ||
        safeCompanyData.legalName ||
        safeCompanyData.companyName ||
        booking.clientName ||
        "Valued Customer"
    );

    const discountAmt = Math.max(0, Number(booking.discount) || 0);
    const totalAmt =
      booking.grossAmount != null
        ? Math.max(0, Number(booking.grossAmount) - discountAmt)
        : Number(booking.netAmount || booking.baseFare || 0);

    const appBaseUrl = (
      process.env.NEXT_PUBLIC_APP_URL || "https://rktravels-software.vercel.app"
    ).replace(/\/$/, "");
    const invoiceRouteId = String(
      booking.bookingNumber || booking.invoiceNumber || booking.id || ""
    ).trim();
    const clientInvoiceUrl = invoiceRouteId
      ? `${appBaseUrl}/clientinvoices/${encodeURIComponent(invoiceRouteId)}`
      : "";

    // 2. Clean Email Body
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.6; padding: 24px 10px; background-color: #f8fafc; margin: 0; }
    .card { max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 28px 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .header { font-size: 18px; font-weight: 800; color: #0f172a; margin-bottom: 16px; border-bottom: 2.5px solid #f16623; padding-bottom: 10px; }
    .trip-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px 16px; font-size: 13px; margin: 16px 0; }
    .trip-box table { width: 100%; border-collapse: collapse; }
    .trip-box td { padding: 3px 0; }
    .trip-box td:first-child { color: #64748b; width: 130px; }
    .trip-box td:last-child { font-weight: 700; color: #0f172a; }
    .btn { display: inline-block; margin-top: 12px; padding: 10px 18px; background-color: #f16623; color: #ffffff !important; text-decoration: none; border-radius: 6px; font-size: 13px; font-weight: 600; }
    .footer { margin-top: 24px; font-size: 12px; color: #64748b; border-top: 1px solid #f1f5f9; padding-top: 14px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">RK TRAVELS &mdash; Tax Invoice</div>
    <p>Dear ${escapeHtml(customerName)},</p>
    ${
      emailMessage
        ? `<p>${escapeHtml(String(emailMessage)).replace(/\n/g, "<br/>")}</p>`
        : `<p>Thank you for traveling with <strong>RK Travels</strong>. Please find attached your official Tax Invoice PDF for Booking <strong>#${escapeHtml(String(booking.bookingNumber || invoiceNo))}</strong>.</p>`
    }
    
    <div class="trip-box">
      <table>
        <tr>
          <td>Invoice Number:</td>
          <td>${escapeHtml(invoiceNo)}</td>
        </tr>
        <tr>
          <td>Booking Ref:</td>
          <td>${escapeHtml(String(booking.bookingNumber || "—"))}</td>
        </tr>
        <tr>
          <td>Route:</td>
          <td>${escapeHtml(String(booking.fromLocation || "Start"))} &rarr; ${escapeHtml(String(booking.toLocation || "End"))}</td>
        </tr>
        <tr>
          <td>Vehicle:</td>
          <td>${escapeHtml(String(booking.vehicleCategory || "Sedan"))} (${escapeHtml(String(booking.vehicleRegNumber || "Car"))})</td>
        </tr>
        <tr>
          <td>Total Amount:</td>
          <td style="color: #f16623; font-size: 15px;">&#8377; ${totalAmt.toLocaleString("en-IN")}</td>
        </tr>
      </table>
    </div>

    <p style="font-size: 12.5px; color: #475569;">
      &bull; The official Tax Invoice PDF (<strong>${escapeHtml(filename)}</strong>) is attached to this email. You can download and print it for your tax and expense reimbursement records.
    </p>
    ${
      clientInvoiceUrl
        ? `<p style="margin: 12px 0 4px;"><a class="btn" href="${clientInvoiceUrl}" target="_blank" rel="noopener noreferrer">View Invoice &amp; Download PDF</a></p>`
        : ""
    }

    <div class="footer">
      Warm regards,<br/>
      <strong style="color: #0f172a;">RK Travels &amp; Tours</strong><br/>
      #39-15-50, Main Road, Opp My Home Apartment, Vijayawada<br/>
      Phone: +91 9948228877 | Email: rktravels.vja@gmail.com
    </div>
  </div>
</body>
</html>
`;

    // 3. Send Email via Nodemailer
    const smtpHost = cleanEnvValue(process.env.SMTP_HOST, "smtp.gmail.com");
    const smtpPort = Number(cleanEnvValue(process.env.SMTP_PORT, "465")) || 465;
    const smtpSecureEnv = process.env.SMTP_SECURE;
    const smtpSecure =
      smtpSecureEnv !== undefined
        ? cleanEnvValue(smtpSecureEnv).toLowerCase() === "true"
        : smtpPort === 465;
    const smtpUser = cleanEnvValue(process.env.SMTP_USER, "rktravels.vja@gmail.com");
    const smtpPass = cleanEnvValue(
      process.env.SMTP_PASS,
      "bnuc pgag kkao ccsz"
    ).replace(/\s+/g, "");
    const smtpFromEmail = cleanEnvValue(process.env.SMTP_FROM_EMAIL, smtpUser);
    const smtpFromName = cleanEnvValue(process.env.SMTP_FROM_NAME, "RK Travels").replace(
      /"/g,
      ""
    );

    const isGmailHost = smtpHost.toLowerCase().includes("gmail.com");
    const transporter = nodemailer.createTransport({
      ...(isGmailHost ? { service: "gmail" } : {}),
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 25000,
    });

    const subject =
      String(emailSubject || "").trim() ||
      `Tax Invoice #${invoiceNo} for Booking #${booking.bookingNumber || ""} | RK Travels`;

    const mailOptions = {
      from: `"${smtpFromName}" <${smtpFromEmail}>`,
      to: cleanRecipient,
      subject,
      html: htmlContent,
      attachments: [
        {
          filename,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    };

    const info = await transporter.sendMail(mailOptions);

    return NextResponse.json({
      success: true,
      messageId: info.messageId,
      recipient: cleanRecipient,
      invoiceNumber: invoiceNo,
    });
  } catch (error: unknown) {
    console.error("Error sending invoice email:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to deliver invoice email. Please verify SMTP credentials.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

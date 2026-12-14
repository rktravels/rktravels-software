import { NextRequest, NextResponse } from "next/server";
import {
  fetchClientInvoiceBundle,
  normalizeTollReceipts,
} from "@/lib/client-invoice-lookup";
import { buildInvoiceHtml } from "@/lib/invoice-pdf-generator";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const { invoiceId } = await context.params;
    const bundle = await fetchClientInvoiceBundle(invoiceId);

    if (!bundle) {
      return NextResponse.json(
        { success: false, error: "Invoice or booking not found" },
        { status: 404 }
      );
    }

    const invoiceHtml = buildInvoiceHtml({
      booking: bundle.booking,
      entityData: bundle.entityData,
      companyData: bundle.companyData,
      invoiceSettings: bundle.invoiceSettings,
      includeSignature: Boolean(bundle.booking.isClosed),
    });

    const tollReceipts = normalizeTollReceipts(bundle.booking.tollReceipts);

    return NextResponse.json(
      {
        success: true,
        booking: bundle.booking,
        entityData: bundle.entityData,
        companyData: bundle.companyData,
        invoiceSettings: bundle.invoiceSettings,
        tollReceipts,
        invoiceHtml,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err: unknown) {
    console.error("Client invoice fetch error:", err);
    const message = err instanceof Error ? err.message : "Failed to load client invoice";
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}

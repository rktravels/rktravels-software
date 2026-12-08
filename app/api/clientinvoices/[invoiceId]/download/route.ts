import { NextRequest, NextResponse } from "next/server";
import { buildMergedClientInvoicePdf } from "@/lib/client-invoice-lookup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const { invoiceId } = await context.params;
    const inline = req.nextUrl.searchParams.get("inline") === "1";

    const result = await buildMergedClientInvoicePdf(invoiceId);
    if (!result) {
      return NextResponse.json(
        { success: false, error: "Invoice or booking not found" },
        { status: 404 }
      );
    }

    const dispositionType = inline ? "inline" : "attachment";
    const bytes = new Uint8Array(result.buffer);

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${dispositionType}; filename="${result.filename}"`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
        "X-Merged-Attachments": String(result.mergedAttachmentCount),
        "X-Failed-Attachments": String(result.failedAttachmentCount),
      },
    });
  } catch (err: unknown) {
    console.error("Client invoice download error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to generate merged invoice PDF";
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}

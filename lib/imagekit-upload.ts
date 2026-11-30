/**
 * ImageKit Server-side Upload Utility
 * Handles direct REST API uploads to ImageKit storage for RK Travels Invoices & Assets.
 */

export interface ImageKitUploadResult {
  success: boolean;
  url: string;
  fileId?: string;
  name?: string;
  thumbnailUrl?: string;
  error?: string;
}

export async function uploadInvoicePdfToImageKit(
  pdfBuffer: Buffer,
  bookingId: string,
  invoiceNumber?: string
): Promise<ImageKitUploadResult> {
  const privateKey =
    process.env.IMAGEKIT_PRIVATE_KEY || "private_WO7Ad0iA82l0GPTyWu/ABqSGYHo=";
  const urlEndpoint = (
    process.env.IMAGEKIT_URL_ENDPOINT || "https://ik.imagekit.io/rktravels"
  ).replace(/\/$/, "");

  if (!privateKey) {
    throw new Error("IMAGEKIT_PRIVATE_KEY is missing from environment variables.");
  }

  // File naming: sanitized booking ID as requested (e.g. bookingid.pdf or bookingid)
  const safeId = (bookingId || "invoice").replace(/[^a-zA-Z0-9_-]/g, "_");
  const fileName = `${safeId}.pdf`;
  const folder = "/invoices/rktravels";

  const base64File = pdfBuffer.toString("base64");
  const authHeader = `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`;

  try {
    // 1. Primary upload with .pdf extension
    const formData = new FormData();
    formData.append("file", base64File);
    formData.append("fileName", fileName);
    formData.append("folder", folder);
    formData.append("useUniqueFileName", "false"); // Overwrite/maintain stable URL on re-generation
    formData.append("isPrivateFile", "false");
    formData.append("tags", `invoice,rktravels,${invoiceNumber || safeId}`);

    const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: {
        Authorization: authHeader,
      },
      body: formData,
    });

    const resText = await res.text();
    let data: any = {};
    try {
      data = JSON.parse(resText);
    } catch {
      data = { message: resText.slice(0, 200) || "Invalid response from ImageKit server" };
    }

    // 2. Secondary upload without extension for naked URL compatibility (e.g. /invoices/rktravels/bookingid)
    try {
      const formNoExt = new FormData();
      formNoExt.append("file", base64File);
      formNoExt.append("fileName", safeId);
      formNoExt.append("folder", folder);
      formNoExt.append("useUniqueFileName", "false");
      formNoExt.append("isPrivateFile", "false");
      formNoExt.append("tags", `invoice,rktravels,${invoiceNumber || safeId}`);
      await fetch("https://upload.imagekit.io/api/v1/files/upload", {
        method: "POST",
        headers: { Authorization: authHeader },
        body: formNoExt,
      });
    } catch (secErr) {
      console.warn("ImageKit secondary no-ext upload warning:", secErr);
    }

    if (!res.ok) {
      console.error("ImageKit Upload Error:", data);
      return {
        success: false,
        url: `${urlEndpoint}${folder}/${fileName}`,
        error: data.message || "Failed to upload PDF to ImageKit",
      };
    }

    // Direct ImageKit URL: fallback or prioritize user's configured endpoint
    const finalUrl = data.url || `${urlEndpoint}${folder}/${fileName}`;

    return {
      success: true,
      url: finalUrl,
      fileId: data.fileId,
      name: data.name,
      thumbnailUrl: data.thumbnailUrl || finalUrl,
    };
  } catch (err: any) {
    console.error("ImageKit upload exception:", err);
    return {
      success: false,
      url: `${urlEndpoint}${folder}/${fileName}`,
      error: err.message || "Network exception while uploading to ImageKit",
    };
  }
}

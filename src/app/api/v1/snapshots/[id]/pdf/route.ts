import { NextRequest, NextResponse } from "next/server";
import { VisualArchiveService } from "@/services/visual-archive.service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/v1/snapshots/[id]/pdf
 * Retrieve or generate a downloadable legal PDF archival document
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const snapshotId = params.id;
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") || "dashboard_user";
  const pageUrl = searchParams.get("pageUrl") || undefined;
  const pageId = searchParams.get("pageId") || undefined;

  try {
    let visual = await VisualArchiveService.getSnapshotVisual(snapshotId, pageUrl, pageId);
    let pdfBase64 = visual?.pdfBase64;

    if (!pdfBase64 && visual?.screenshotUrl) {
      // Instant render from existing captured screenshot in <400ms
      pdfBase64 = await VisualArchiveService.generatePdfFromVisual(visual);
    }

    if (!pdfBase64) {
      // Full capture fallback
      visual = await VisualArchiveService.captureSnapshotVisuals(snapshotId, userId, {
        generatePdf: true,
        quality: "standard",
        pageUrl,
        pageId,
      });
      pdfBase64 = visual?.pdfBase64;
    }

    if (!pdfBase64) {
      return NextResponse.json(
        { success: false, error: "Failed to generate PDF for snapshot." },
        { status: 500 }
      );
    }

    const pdfBuffer = Buffer.from(pdfBase64, "base64");
    const pageSlug = pageId ? `_${pageId.slice(-6)}` : "";
    const safeDomain = (visual?.domain || "snapshot").replace(/[^a-zA-Z0-9.-]/g, "_");
    const filename = `${safeDomain}${pageSlug}_archival_snapshot.pdf`;

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": pdfBuffer.length.toString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to retrieve archival PDF." },
      { status: 500 }
    );
  }
}

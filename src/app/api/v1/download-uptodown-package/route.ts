import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const candidates = [
      path.join(process.cwd(), "public", "downloads", "TechyBoy-Uptodown-Package.zip"),
      path.join(__dirname, "../../../../../public/downloads/TechyBoy-Uptodown-Package.zip"),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const fileBuffer = fs.readFileSync(candidate);
        const fileName = path.basename(candidate);

        return new NextResponse(fileBuffer, {
          headers: {
            "Content-Type": "application/zip",
            "Content-Disposition": `attachment; filename="${fileName}"`,
            "Content-Length": fileBuffer.length.toString(),
            "Cache-Control": "public, max-age=3600",
          },
        });
      }
    }

    return NextResponse.redirect(new URL("/downloads/TechyBoy-Uptodown-Package.zip", req.url));
  } catch (error: any) {
    console.error("[DownloadUptodownRoute] Error serving Uptodown bundle:", error);
    return NextResponse.json(
      { success: false, error: "Failed to download Uptodown package" },
      { status: 500 }
    );
  }
}

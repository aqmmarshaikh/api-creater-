import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const isExplicitJson = req.nextUrl.searchParams.get("format") === "json";

    // 1. Search candidate paths for TechyBoy-AI-Platform.apk
    const candidates = [
      path.join(process.cwd(), "public", "downloads", "TechyBoy-AI-Platform.apk"),
      path.join(__dirname, "../../../../../public/downloads/TechyBoy-AI-Platform.apk"),
      path.join(process.cwd(), "uptodown-release-package", "android", "TechyBoy-AI-Platform.apk"),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const fileBuffer = fs.readFileSync(candidate);
        const fileName = path.basename(candidate);

        return new NextResponse(fileBuffer, {
          headers: {
            "Content-Type": "application/vnd.android.package-archive",
            "Content-Disposition": `attachment; filename="${fileName}"`,
            "Content-Length": fileBuffer.length.toString(),
            "Cache-Control": "public, max-age=3600",
          },
        });
      }
    }

    // 2. If user requested JSON metadata
    if (isExplicitJson) {
      return NextResponse.json({
        success: true,
        appName: "TechyBoy AI Platform Mobile Edition",
        version: "1.0.0",
        platform: "android-apk",
        packageId: "com.techyboy.platform",
        downloadUrl: "https://techyapi.vercel.app/downloads/TechyBoy-AI-Platform.apk",
        pwaUrl: "https://techyapi.vercel.app/dashboard",
        offlineSupport: true,
      });
    }

    // 3. Fallback redirect to direct public file
    return NextResponse.redirect(new URL("/downloads/TechyBoy-AI-Platform.apk", req.url));
  } catch (error: any) {
    console.error("[DownloadMobileRoute] Error serving Android APK:", error);
    return NextResponse.json(
      { success: false, error: "Failed to download Android APK" },
      { status: 500 }
    );
  }
}

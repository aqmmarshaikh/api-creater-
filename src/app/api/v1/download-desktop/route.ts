import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const isExplicitJson = req.nextUrl.searchParams.get("format") === "json";

    // 1. Try public/downloads directory
    const candidates = [
      path.join(process.cwd(), "public", "downloads", "TechyBoy-AI-Platform-Setup.exe"),
      path.join(process.cwd(), "public", "downloads", "CloneForge-Setup.exe"),
      path.join(__dirname, "../../../../../public/downloads/TechyBoy-AI-Platform-Setup.exe"),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const fileBuffer = fs.readFileSync(candidate);
        const fileName = path.basename(candidate);

        return new NextResponse(fileBuffer, {
          headers: {
            "Content-Type": "application/vnd.microsoft.portable-executable",
            "Content-Disposition": `attachment; filename="${fileName}"`,
            "Content-Length": fileBuffer.length.toString(),
            "Cache-Control": "public, max-age=3600",
          },
        });
      }
    }

    // 2. Check release folder if built locally
    const releaseDir = path.join(process.cwd(), "release");
    if (fs.existsSync(releaseDir)) {
      const files = fs.readdirSync(releaseDir);
      const exeFile = files.find((f) => f.toLowerCase().endsWith(".exe"));
      if (exeFile) {
        const fullExePath = path.join(releaseDir, exeFile);
        const fileBuffer = fs.readFileSync(fullExePath);

        return new NextResponse(fileBuffer, {
          headers: {
            "Content-Type": "application/vnd.microsoft.portable-executable",
            "Content-Disposition": `attachment; filename="${exeFile}"`,
            "Content-Length": fileBuffer.length.toString(),
            "Cache-Control": "public, max-age=3600",
          },
        });
      }
    }

    // 3. Fallback: If user explicitly asked for JSON format
    if (isExplicitJson) {
      return NextResponse.json({
        success: true,
        appName: "TechyBoy AI Platform Desktop Studio",
        version: "1.0.0",
        platform: "win32-x64",
        directUrl: "/downloads/TechyBoy-AI-Platform-Setup.exe",
        description: "Full Native Desktop App for the entire TechyBoy Platform.",
      });
    }

    // 4. Default browser fallback: redirect directly to the static public download URL
    return NextResponse.redirect(new URL("/downloads/TechyBoy-AI-Platform-Setup.exe", req.url));
  } catch (error: any) {
    return NextResponse.redirect(new URL("/downloads/TechyBoy-AI-Platform-Setup.exe", req.url));
  }
}

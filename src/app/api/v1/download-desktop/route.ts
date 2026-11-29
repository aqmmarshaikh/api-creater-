import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const publicDownloadsDir = path.join(process.cwd(), "public", "downloads");
    const installerFile = path.join(publicDownloadsDir, "CloneForge-Setup.exe");

    // Check if the compiled Windows installer exists in public/downloads/
    if (fs.existsSync(installerFile)) {
      const stat = fs.statSync(installerFile);
      const fileStream = fs.createReadStream(installerFile);

      return new NextResponse(fileStream as any, {
        headers: {
          "Content-Type": "application/vnd.microsoft.portable-executable",
          "Content-Disposition": 'attachment; filename="CloneForge-Setup-1.0.0.exe"',
          "Content-Length": stat.size.toString(),
        },
      });
    }

    // Check release folder
    const releaseDir = path.join(process.cwd(), "release");
    if (fs.existsSync(releaseDir)) {
      const files = fs.readdirSync(releaseDir);
      const exeFile = files.find((f) => f.endsWith(".exe"));
      if (exeFile) {
        const fullExePath = path.join(releaseDir, exeFile);
        const stat = fs.statSync(fullExePath);
        const fileStream = fs.createReadStream(fullExePath);

        return new NextResponse(fileStream as any, {
          headers: {
            "Content-Type": "application/vnd.microsoft.portable-executable",
            "Content-Disposition": `attachment; filename="${exeFile}"`,
            "Content-Length": stat.size.toString(),
          },
        });
      }
    }

    // If binary is still generating or hosted on GitHub Releases / CDN:
    return NextResponse.json({
      success: true,
      appName: "CloneForge AI Studio Desktop",
      version: "1.0.0",
      platform: "win32-x64",
      description: "Native Desktop App for CloneForge with zero execution timeouts, offline mode, and direct folder export.",
      downloadUrl: "https://github.com/techyboy-api/clone-forge/releases/latest/download/CloneForge-Setup.exe",
      offlineSupport: true,
      features: [
        "Offline Mode & Local SQLite/JSON Cache",
        "Direct Hard Drive Folder Export & 'Open in VS Code'",
        "Zero Vercel/Cloud 60s Timeout Limits",
        "System Tray & Native Windows Notifications",
        "Headless Chromium Native Sandbox"
      ],
      instructions: "To run or package locally: run 'npm run electron:dev' or 'npm run electron:build'."
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process download request." },
      { status: 500 }
    );
  }
}

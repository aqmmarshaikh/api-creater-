import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const publicDownloadsDir = path.join(process.cwd(), "public", "downloads");
    
    // Check if any compiled Windows installer exists in public/downloads/
    if (fs.existsSync(publicDownloadsDir)) {
      const publicFiles = fs.readdirSync(publicDownloadsDir);
      const exeName = publicFiles.find((f) => f.toLowerCase().endsWith(".exe"));
      if (exeName) {
        const fullInstallerPath = path.join(publicDownloadsDir, exeName);
        const stat = fs.statSync(fullInstallerPath);
        const fileStream = fs.createReadStream(fullInstallerPath);

        return new NextResponse(fileStream as any, {
          headers: {
            "Content-Type": "application/vnd.microsoft.portable-executable",
            "Content-Disposition": `attachment; filename="${exeName}"`,
            "Content-Length": stat.size.toString(),
          },
        });
      }
    }

    // Check release folder
    const releaseDir = path.join(process.cwd(), "release");
    if (fs.existsSync(releaseDir)) {
      const files = fs.readdirSync(releaseDir);
      const exeFile = files.find((f) => f.toLowerCase().endsWith(".exe"));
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

    // Informational response with download URL if binary is hosted on release CDN
    return NextResponse.json({
      success: true,
      appName: "TechyBoy AI Platform Desktop Studio",
      version: "1.0.0",
      platform: "win32-x64",
      description: "Full Native Desktop App for the entire TechyBoy Platform with zero execution timeouts, offline mode, system tray, and direct hard-drive export.",
      downloadUrl: "https://github.com/aqmmarshaikh/api-creater-/releases/latest/download/TechyBoy-AI-Platform-Setup.exe",
      offlineSupport: true,
      features: [
        "Full Platform Desktop Integration (Dashboard, Websites, CloneForge, APIs, Tester)",
        "Offline Workspace with local JSON storage in AppData",
        "Direct Local Filesystem Export & Instant 'Open in VS Code'",
        "Zero Cloud 60s Serverless Timeouts on Heavy Web Crawls",
        "Windows 11 Native Fluent Header, System Tray & Toast Notifications"
      ],
      instructions: "To run locally in desktop mode: 'npm run electron:dev' | To build installer: 'npm run electron:build'."
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process download request." },
      { status: 500 }
    );
  }
}

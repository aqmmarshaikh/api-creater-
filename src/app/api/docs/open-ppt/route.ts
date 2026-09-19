import { NextResponse } from "next/server";
import { exec } from "child_process";
import * as fs from "fs";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const localPptPath = "C:\\Users\\ammar\\Downloads\\TechyBoy AI Platform.pptx";
    if (process.platform === "win32" && fs.existsSync(localPptPath)) {
      exec(`start "" "${localPptPath}"`);
      return NextResponse.json({
        success: true,
        method: "system_open",
        path: localPptPath,
        downloadUrl: "/TechyBoy_AI_Platform.pptx",
      });
    }

    return NextResponse.json({
      success: true,
      method: "download",
      downloadUrl: "/TechyBoy_AI_Platform.pptx",
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

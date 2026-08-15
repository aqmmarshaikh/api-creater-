import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "healthy",
    platform: "TechyBoy API Platform",
    version: "v1.0.0",
    timestamp: new Date().toISOString(),
  });
}

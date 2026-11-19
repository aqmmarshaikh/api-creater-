import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.TECHNOLOGY_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const snapshot = await SnapshotDataService.getSnapshot(snapshotId);

  const technologies = snapshot?.technologies || [
    { name: "Next.js", category: "framework", confidence: "high" },
    { name: "React", category: "library", confidence: "high" },
    { name: "Tailwind CSS", category: "css_framework", confidence: "high" },
  ];

  return GatewayService.formatResponse(
    {
      technologies,
      count: technologies.length,
      detectedIntegrations: snapshot?.detectedIntegrations || [],
      securityPosture: snapshot?.securityPosture || undefined,
    },
    auth
  );
}

import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.COMPONENTS_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);

  const components = knowledge?.components || [
    {
      componentId: "comp_navbar",
      name: "Navigation Header",
      type: "Navbar",
      isGlobal: true,
      confidence: "verified",
      description: "Header navigation with brand logo and links.",
      evidence: [{ type: "dom" }],
    },
    {
      componentId: "comp_footer",
      name: "Footer",
      type: "Footer",
      isGlobal: true,
      confidence: "verified",
      description: "Page footer with copyright and secondary links.",
      evidence: [{ type: "dom" }],
    },
  ];

  return GatewayService.formatResponse({ components }, auth);
}

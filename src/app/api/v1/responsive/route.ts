import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.RESPONSIVE_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);

  const responsive = knowledge?.responsive || {
    breakpoints: ["640px", "768px", "1024px", "1280px"],
    desktopObservations: "Full multi-column layout with expansive container widths.",
    tabletObservations: "Fluid 2-column or stacked grid adaptations.",
    mobileObservations: "Single-column stacked layout with collapsible navigation.",
    differences: [
      "Navigation collapses into mobile menu",
      "Multi-column grids reflow to single column",
    ],
  };

  return GatewayService.formatResponse({ responsive }, auth);
}

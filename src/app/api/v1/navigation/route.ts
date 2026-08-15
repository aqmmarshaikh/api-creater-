import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.NAVIGATION_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);
  const pages = await SnapshotDataService.getPages(snapshotId, 20);

  const navigation = knowledge?.navigation || {
    primaryMenu: pages.map((p) => ({
      label: p.title?.slice(0, 30) || "Page",
      url: p.url,
      isExternal: false,
    })),
    hasBreadcrumbs: false,
    hasSearch: false,
  };

  return GatewayService.formatResponse({ navigation }, auth);
}

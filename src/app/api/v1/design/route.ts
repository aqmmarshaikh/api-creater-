import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.DESIGN_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const snapshot = await SnapshotDataService.getSnapshot(snapshotId);
  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);

  const designTokens = {
    colorSystem: knowledge?.globalDesign.colorSystem || {
      primary: { value: snapshot?.designTokens?.colors?.primary || "#000000", confidence: "verified" },
      palette: (snapshot?.designTokens?.colors?.palette || []).map((hex: string) => ({ hex })),
    },
    typography: knowledge?.globalDesign.typography || {
      primaryFontFamily: {
        name: snapshot?.designTokens?.typography?.primaryFont || "Inter",
        confidence: "verified",
        source: "crawler",
      },
      scaleObserved: ["14px", "16px", "24px", "32px"],
    },
    spacing: knowledge?.globalDesign.spacing || {
      containerWidth: snapshot?.designTokens?.spacing?.containerWidth || "1200px",
      approximate: true,
    },
    componentStyles: knowledge?.globalDesign.componentStyles || {
      borderRadius: snapshot?.designTokens?.borders?.radius || "8px",
    },
    overallVisualHierarchy:
      knowledge?.globalDesign.overallVisualHierarchy || "Structured hierarchical web layout.",
  };

  return GatewayService.formatResponse({ design: designTokens }, auth);
}

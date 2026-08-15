import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.KNOWLEDGE_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const typeFilter = searchParams.get("type");

  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);
  let facts = knowledge?.knowledge || [];

  if (typeFilter) {
    facts = facts.filter((f) => f.type === typeFilter);
  }

  return GatewayService.formatResponse(
    {
      knowledge: facts,
      limitations: knowledge?.limitations || [],
      completeness: knowledge?.crawlCompleteness || "full",
      totalFacts: facts.length,
    },
    auth
  );
}

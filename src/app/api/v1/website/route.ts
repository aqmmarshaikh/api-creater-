import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SNAPSHOT_UNAVAILABLE",
          message: "This API key is not bound to a website snapshot.",
        },
        meta: { requestId: auth.context.requestId },
      },
      { status: 404 }
    );
  }

  const snapshot = await SnapshotDataService.getSnapshot(snapshotId);
  if (!snapshot) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SNAPSHOT_UNAVAILABLE",
          message: "The bound website snapshot could not be found or has been purged.",
        },
        meta: { requestId: auth.context.requestId },
      },
      { status: 404 }
    );
  }

  const knowledge = await SnapshotDataService.getKnowledgeDataset(snapshotId);

  const websiteData = {
    website: {
      id: snapshot.websiteId,
      url: snapshot.url,
      domain: snapshot.domain,
      title: snapshot.title,
      description: snapshot.description,
      pageCount: snapshot.pageCount,
      crawlStatus: snapshot.status,
      technologies: snapshot.technologies || [],
      createdAt: snapshot.createdAt,
    },
    summary: knowledge?.websiteUnderstanding || {
      websiteName: snapshot.businessProfile?.brandName || snapshot.title || snapshot.domain,
      websitePurpose: snapshot.businessProfile?.description || snapshot.description || "Public website.",
      brandDescription: snapshot.businessProfile?.tagline || `Brand associated with ${snapshot.domain}`,
      primaryCTAs: [],
      mainServices: snapshot.extractedServices?.map((s) => s.name) || [],
      mainProducts: snapshot.extractedProducts?.map((p) => p.name) || [],
      contentThemes: snapshot.businessProfile?.uniqueSellingPoints || [],
    },
    businessProfile: snapshot.businessProfile,
    products: snapshot.extractedProducts,
    services: snapshot.extractedServices,
    pricingPlans: snapshot.extractedPricingPlans,
    reviews: snapshot.extractedReviews,
    discoveredApis: snapshot.discoveredApis,
    detectedIntegrations: snapshot.detectedIntegrations,
    richMediaMatrix: snapshot.richMediaMatrix,
    securityPosture: snapshot.securityPosture,
    completenessReport: snapshot.completenessReport,
    dataConflicts: snapshot.dataConflicts,
    pagesOverview: {
      totalDiscovered: snapshot.pageCount || 1,
      completeness: snapshot.status === "completed" ? "full" : "partial",
    },
  };

  return GatewayService.formatResponse(websiteData, auth, {
    snapshotCreatedAt: snapshot.createdAt,
  });
}

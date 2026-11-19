import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.CONTENT_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const pages = await SnapshotDataService.getPages(snapshotId, 50);

  const allHeadings = pages.flatMap((p) =>
    (p.content?.headings || []).map((h: { level: number; text: string }) => ({ ...h, pageId: p.pageId, pageUrl: p.url }))
  );
  const allParagraphs = pages.flatMap((p) =>
    (p.content?.paragraphs || []).slice(0, 10).map((para: string) => ({ text: para, pageId: p.pageId, pageUrl: p.url }))
  );
  const allButtons = pages.flatMap((p) =>
    (p.content?.buttons || []).map((b: { text: string; href?: string }) => ({ ...b, pageId: p.pageId, pageUrl: p.url }))
  );
  const allFaqs = pages.flatMap((p) =>
    (p.content?.faqs || []).map((f: { question: string; answer: string }) => ({ ...f, pageId: p.pageId, pageUrl: p.url }))
  );
  const allForms = pages.flatMap((p) =>
    (p.content?.forms || []).map((form: { formId?: string; fields?: Array<{ name: string }> }) => ({ ...form, pageId: p.pageId, pageUrl: p.url }))
  );
  const allProducts = pages.flatMap((p) => p.products || []);
  const allServices = pages.flatMap((p) => p.services || []);
  const allPricingPlans = pages.flatMap((p) => p.pricingPlans || []);
  const allReviews = pages.flatMap((p) => p.reviews || []);
  const allDiscoveredApis = pages.flatMap((p) => p.discoveredApis || []);
  const allVideos = pages.flatMap((p) => p.videos || []);
  const allAudios = pages.flatMap((p) => p.audios || []);

  return GatewayService.formatResponse(
    {
      headings: allHeadings.slice(0, 50),
      paragraphs: allParagraphs.slice(0, 50),
      buttons: allButtons.slice(0, 30),
      faqs: allFaqs,
      forms: allForms,
      products: allProducts,
      services: allServices,
      pricingPlans: allPricingPlans,
      reviews: allReviews,
      discoveredApis: allDiscoveredApis,
      videos: allVideos,
      audios: allAudios,
      stats: {
        totalHeadings: allHeadings.length,
        totalParagraphs: allParagraphs.length,
        totalButtons: allButtons.length,
        totalFaqs: allFaqs.length,
        totalProducts: allProducts.length,
        totalServices: allServices.length,
        totalPricingPlans: allPricingPlans.length,
        totalReviews: allReviews.length,
        totalDiscoveredApis: allDiscoveredApis.length,
        totalVideos: allVideos.length,
        totalAudios: allAudios.length,
      },
    },
    auth
  );
}

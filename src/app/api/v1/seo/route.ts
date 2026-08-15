import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.SEO_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const pages = await SnapshotDataService.getPages(snapshotId, 50);

  const seoEntries = pages.map((p) => ({
    pageId: p.pageId,
    url: p.url,
    title: p.title,
    description: p.description,
    canonical: p.seo?.canonicalUrl || p.url,
    robots: p.seo?.robotsDirective || "index, follow",
    openGraph: {
      title: p.seo?.ogTitle || p.title,
      description: p.seo?.ogDescription || p.description,
      image: p.seo?.ogImage,
      type: p.seo?.ogType || "website",
    },
    twitter: {
      card: p.seo?.twitterCard || "summary_large_image",
      title: p.seo?.twitterTitle || p.title,
      description: p.seo?.twitterDescription || p.description,
      image: p.seo?.twitterImage,
    },
    schemaTypes: p.seo?.schemaOrgTypes || [],
  }));

  return GatewayService.formatResponse({ seo: seoEntries }, auth);
}

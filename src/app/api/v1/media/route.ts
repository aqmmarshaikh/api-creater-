import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.MEDIA_READ);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a snapshot." } },
      { status: 404 }
    );
  }

  const pages = await SnapshotDataService.getPages(snapshotId, 50);

  const images = pages.flatMap((p) =>
    (p.media?.images || []).map((img: { url: string; alt?: string; width?: number; height?: number }) => ({
      ...img,
      pageId: p.pageId,
      pageUrl: p.url,
    }))
  );
  const svgs = pages.flatMap((p) =>
    (p.media?.svgs || []).map((svg: { content?: string; name?: string }) => ({
      ...svg,
      pageId: p.pageId,
      pageUrl: p.url,
    }))
  );
  const videos = pages.flatMap((p) => {
    const list: any[] = [];
    if (p.videos && p.videos.length > 0) {
      list.push(...p.videos.map((v) => ({ ...v, pageId: p.pageId, pageUrl: p.url })));
    } else if (p.media?.videos && p.media.videos.length > 0) {
      list.push(...p.media.videos.map((vid: { url: string; type?: string }) => ({ ...vid, pageId: p.pageId, pageUrl: p.url })));
    }
    return list;
  });

  const audios = pages.flatMap((p) =>
    (p.audios || []).map((aud) => ({
      ...aud,
      pageId: p.pageId,
      pageUrl: p.url,
    }))
  );

  return GatewayService.formatResponse(
    {
      images: images.slice(0, 50),
      svgs: svgs.slice(0, 30),
      videos: videos.slice(0, 30),
      audios: audios.slice(0, 20),
      totalAssets: images.length + svgs.length + videos.length + audios.length,
    },
    auth
  );
}

import { NextRequest } from "next/server";
import { GET as handleMobileDownload } from "../download-mobile/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return handleMobileDownload(req);
}

import { NextRequest, NextResponse } from "next/server";
import { WebhookService } from "@/services/webhook.service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const endpointId = params.id;
  try {
    const logs = await WebhookService.getDeliveryLogs(endpointId, 25);
    return NextResponse.json({
      success: true,
      data: logs,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "LOGS_FAILED", message: err?.message } },
      { status: 500 }
    );
  }
}

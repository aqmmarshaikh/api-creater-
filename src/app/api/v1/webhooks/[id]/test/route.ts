import { NextRequest, NextResponse } from "next/server";
import { WebhookService } from "@/services/webhook.service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * POST /api/v1/webhooks/[id]/test
 * Sends a live sample test event to verify the endpoint is reachable
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const endpointId = params.id;
  try {
    const body = await request.json();
    const userId = body.userId;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "userId is required to test webhook." } },
        { status: 401 }
      );
    }

    const deliveryLog = await WebhookService.testEndpoint(endpointId, userId);

    return NextResponse.json({
      success: deliveryLog.success,
      message: deliveryLog.success
        ? "Test event delivered successfully!"
        : `Delivery failed with status ${deliveryLog.statusCode}: ${deliveryLog.error}`,
      data: deliveryLog,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "TEST_FAILED", message: err?.message } },
      { status: 500 }
    );
  }
}

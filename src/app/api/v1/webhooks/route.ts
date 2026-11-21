import { NextRequest, NextResponse } from "next/server";
import { WebhookService } from "@/services/webhook.service";
import { GatewayService } from "@/services/gateway.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/webhooks?userId=<uid>
 * List all configured webhook endpoints
 */
export async function GET(request: NextRequest) {
  let userId: string | null = null;
  const requestId = `wh_${Date.now()}`;

  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");
  if (apiKeyHeader && apiKeyHeader.startsWith("TB_live_")) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    userId = auth.context.user?.uid || auth.context.apiKey.userId;
  } else {
    const { searchParams } = new URL(request.url);
    userId = searchParams.get("userId");
  }

  if (!userId) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "userId or valid API key is required." },
        meta: { requestId },
      },
      { status: 401 }
    );
  }

  try {
    const endpoints = await WebhookService.getUserEndpoints(userId);
    return NextResponse.json({
      success: true,
      data: endpoints,
      meta: {
        total: endpoints.length,
        requestId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "FETCH_FAILED", message: err?.message || "Failed to retrieve webhook endpoints." },
        meta: { requestId },
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/webhooks
 * Register a new webhook endpoint (Discord, Slack, or Custom)
 */
export async function POST(request: NextRequest) {
  let userId: string | null = null;
  const requestId = `wh_${Date.now()}`;

  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");
  if (apiKeyHeader && apiKeyHeader.startsWith("TB_live_")) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    userId = auth.context.user?.uid || auth.context.apiKey.userId;
  }

  try {
    const body = await request.json();
    if (!userId) {
      userId = body.userId;
    }

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "userId is required to create a webhook." },
          meta: { requestId },
        },
        { status: 401 }
      );
    }

    if (!body.url || typeof body.url !== "string") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Webhook destination URL is required." },
          meta: { requestId },
        },
        { status: 400 }
      );
    }

    if (body.url.length > 2048) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Webhook URL exceeds maximum safety limit of 2,048 characters." },
          meta: { requestId },
        },
        { status: 400 }
      );
    }

    if (body.name && typeof body.name === "string" && body.name.length > 100) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Webhook Name exceeds maximum safety limit of 100 characters." },
          meta: { requestId },
        },
        { status: 400 }
      );
    }

    const endpoint = await WebhookService.createEndpoint(userId, {
      name: body.name,
      url: body.url,
      type: body.type,
      events: body.events,
      websiteFilter: body.websiteFilter,
      enabled: body.enabled !== false,
    });

    return NextResponse.json(
      {
        success: true,
        data: endpoint,
        meta: {
          requestId,
          timestamp: new Date().toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "CREATION_FAILED", message: err?.message || "Failed to create webhook endpoint." },
        meta: { requestId },
      },
      { status: 400 }
    );
  }
}

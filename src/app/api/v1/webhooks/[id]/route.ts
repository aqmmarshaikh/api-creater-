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
    const endpoint = await WebhookService.getEndpointById(endpointId);
    if (!endpoint) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: `Webhook '${endpointId}' not found.` } },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: endpoint });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "FETCH_FAILED", message: err?.message } },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const endpointId = params.id;
  try {
    const body = await request.json();
    const userId = body.userId;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "userId is required." } },
        { status: 401 }
      );
    }

    const updated = await WebhookService.updateEndpoint(endpointId, userId, {
      name: body.name,
      url: body.url,
      type: body.type,
      events: body.events,
      websiteFilter: body.websiteFilter,
      enabled: body.enabled,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "UPDATE_FAILED", message: err?.message } },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const endpointId = params.id;
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "userId query parameter is required." } },
        { status: 401 }
      );
    }

    const deleted = await WebhookService.deleteEndpoint(endpointId, userId);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: `Webhook '${endpointId}' not found or unauthorized.` } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Webhook '${endpointId}' has been deleted.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "DELETE_FAILED", message: err?.message } },
      { status: 500 }
    );
  }
}

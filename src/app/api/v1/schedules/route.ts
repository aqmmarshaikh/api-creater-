import { NextRequest, NextResponse } from "next/server";
import { ScheduleService } from "@/services/schedule.service";
import { GatewayService } from "@/services/gateway.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/schedules?userId=<uid>
 * Fetch all automated crawl schedules for a user
 */
export async function GET(request: NextRequest) {
  let userId: string | null = null;
  let requestId = `sched_${Date.now()}`;

  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");
  if (apiKeyHeader && apiKeyHeader.startsWith("TB_live_")) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    userId = auth.context.user?.uid || auth.context.apiKey.userId;
    requestId = auth.context.requestId;
  } else {
    const { searchParams } = new URL(request.url);
    userId = searchParams.get("userId");
  }

  if (!userId) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "A valid userId or API key is required to view schedules.",
        },
        meta: { requestId },
      },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const includeRuns = searchParams.get("includeRuns") === "true";

  try {
    const schedules = await ScheduleService.getUserSchedules(userId);
    const runs = includeRuns ? await ScheduleService.getUserRuns(userId) : undefined;

    return NextResponse.json({
      success: true,
      data: schedules,
      runs,
      meta: {
        total: schedules.length,
        requestId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SCHEDULE_FETCH_FAILED",
          message: err?.message || "Failed to retrieve schedules.",
        },
        meta: { requestId },
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/schedules
 * Create a new automated recurring crawl schedule
 */
export async function POST(request: NextRequest) {
  let userId: string | null = null;
  let requestId = `sched_${Date.now()}`;

  const apiKeyHeader = request.headers.get("x-api-key") || request.headers.get("authorization");
  if (apiKeyHeader && apiKeyHeader.startsWith("TB_live_")) {
    const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.WEBSITE_READ);
    if (!auth.authorized) return auth.response;
    userId = auth.context.user?.uid || auth.context.apiKey.userId;
    requestId = auth.context.requestId;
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
          error: {
            code: "UNAUTHORIZED",
            message: "userId is required to create a crawl schedule.",
          },
          meta: { requestId },
        },
        { status: 401 }
      );
    }

    if (!body.targetUrl || typeof body.targetUrl !== "string") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Field 'targetUrl' is required.",
          },
          meta: { requestId },
        },
        { status: 400 }
      );
    }

    if (body.targetUrl.length > 2048) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Field 'targetUrl' exceeds maximum limit of 2,048 characters.",
          },
          meta: { requestId },
        },
        { status: 400 }
      );
    }

    if (body.name && typeof body.name === "string" && body.name.length > 100) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Field 'name' exceeds maximum limit of 100 characters.",
          },
          meta: { requestId },
        },
        { status: 400 }
      );
    }

    const schedule = await ScheduleService.createSchedule(userId, {
      targetUrl: body.targetUrl,
      frequency: body.frequency || "every_24h",
      maxPages: body.maxPages || 25,
      autoDiffEnabled: body.autoDiffEnabled !== false,
      alertOnDrift: body.alertOnDrift !== false,
      driftThreshold: typeof body.driftThreshold === "number" ? body.driftThreshold : 10,
      websiteId: body.websiteId,
    });

    return NextResponse.json(
      {
        success: true,
        data: schedule,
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
        error: {
          code: "SCHEDULE_CREATION_FAILED",
          message: err?.message || "Failed to create schedule.",
        },
        meta: { requestId },
      },
      { status: 400 }
    );
  }
}

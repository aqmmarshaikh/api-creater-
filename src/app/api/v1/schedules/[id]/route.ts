import { NextRequest, NextResponse } from "next/server";
import { ScheduleService } from "@/services/schedule.service";
import { GatewayService } from "@/services/gateway.service";
import { API_PERMISSIONS } from "@/types/permissions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const scheduleId = params.id;
  try {
    const schedule = await ScheduleService.getScheduleById(scheduleId);
    if (!schedule) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: `Schedule '${scheduleId}' not found.` },
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: schedule,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "FETCH_FAILED", message: err?.message } },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const scheduleId = params.id;
  try {
    const body = await request.json();
    const userId = body.userId;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "userId is required." } },
        { status: 401 }
      );
    }

    const updated = await ScheduleService.updateSchedule(scheduleId, userId, {
      status: body.status,
      frequency: body.frequency,
      maxPages: body.maxPages,
      autoDiffEnabled: body.autoDiffEnabled,
      alertOnDrift: body.alertOnDrift,
      driftThreshold: body.driftThreshold,
    });

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "UPDATE_FAILED", message: err?.message } },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const scheduleId = params.id;
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "userId query parameter is required." } },
        { status: 401 }
      );
    }

    const deleted = await ScheduleService.deleteSchedule(scheduleId, userId);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: `Schedule '${scheduleId}' not found or unauthorized.` } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Schedule '${scheduleId}' has been deleted.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "DELETE_FAILED", message: err?.message } },
      { status: 500 }
    );
  }
}

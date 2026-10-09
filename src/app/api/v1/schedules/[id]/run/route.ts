import { NextRequest, NextResponse } from "next/server";
import { ScheduleService } from "@/services/schedule.service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * POST /api/v1/schedules/[id]/run
 * Immediately execute a crawl for the given schedule and compute diff
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const scheduleId = params.id;
  const requestId = `run_${Date.now()}`;

  try {
    const result = await ScheduleService.executeSchedule(scheduleId, "manual");

    return NextResponse.json({
      success: true,
      message: `Schedule '${scheduleId}' executed successfully.`,
      data: {
        schedule: result.schedule,
        runRecord: result.runRecord,
        diffMetrics: result.diffReport?.metrics || null,
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "EXECUTION_FAILED",
          message: err?.message || "Failed to execute scheduled crawl.",
        },
        meta: { requestId },
      },
      { status: 500 }
    );
  }
}

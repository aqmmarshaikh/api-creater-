import { NextRequest, NextResponse } from "next/server";
import { ScheduleService } from "@/services/schedule.service";

export const dynamic = "force-dynamic";

/**
 * GET & POST /api/v1/schedules/cron
 * Background Cron Worker Endpoint
 * Triggered by scheduled runners (Vercel Cron, external monitoring bot, or admin)
 */
async function handleCron(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronKeyQuery = new URL(request.url).searchParams.get("key");
  const configuredSecret = process.env.CRON_SECRET;

  if (!configuredSecret && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CRON_NOT_CONFIGURED",
          message: "CRON_SECRET environment variable is required in production.",
        },
      },
      { status: 500 }
    );
  }

  const effectiveSecret = configuredSecret || "tb_cron_sec_89f02c61e43b1790";
  const isAuthorized =
    authHeader === `Bearer ${effectiveSecret}` ||
    cronKeyQuery === effectiveSecret;

  if (!isAuthorized) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED_CRON",
          message: "Valid CRON_SECRET authorization required.",
        },
      },
      { status: 401 }
    );
  }

  const startTime = performance.now();

  try {
    const summary = await ScheduleService.processDueSchedules();
    const durationMs = Math.round(performance.now() - startTime);

    return NextResponse.json({
      success: true,
      message: `Processed ${summary.processed} scheduled crawls.`,
      data: summary,
      meta: {
        durationMs,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CRON_PROCESS_FAILED",
          message: err?.message || "Encountered error while running scheduled cron jobs.",
        },
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}

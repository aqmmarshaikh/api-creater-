import { NextRequest, NextResponse } from "next/server";
import { CrawlJobService } from "@/services/crawler/crawl-job.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;
    if (!jobId) {
      return NextResponse.json({ success: false, error: "Job ID is required" }, { status: 400 });
    }

    const job = await CrawlJobService.getJob(jobId);
    if (!job) {
      return NextResponse.json({ success: false, error: "Crawl job not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: job,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;
    if (!jobId) {
      return NextResponse.json({ success: false, error: "Job ID is required" }, { status: 400 });
    }

    const cancelled = CrawlJobService.cancelJob(jobId);
    return NextResponse.json({
      success: true,
      cancelled,
      message: cancelled ? "Crawl job cancelled successfully." : "Job was not actively running.",
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

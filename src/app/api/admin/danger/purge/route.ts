import { NextRequest, NextResponse } from "next/server";
import { AdminAuthService } from "@/services/admin-auth.service";
import { AdminDataService } from "@/services/admin-data.service";
import { AdminAuditRepository } from "@/repositories/admin-audit.repository";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await AdminAuthService.verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: { message: auth.error } },
      { status: auth.status || 403 }
    );
  }

  try {
    const body = await req.json();
    const { confirmationPhrase, categories } = body;

    if (!confirmationPhrase || typeof confirmationPhrase !== "string" || confirmationPhrase.length > 50 || confirmationPhrase !== "DELETE EVERYTHING") {
      return NextResponse.json(
        {
          success: false,
          error: { message: "Invalid confirmation phrase. You must type 'DELETE EVERYTHING' to proceed." },
        },
        { status: 400 }
      );
    }

    if (!Array.isArray(categories) || categories.length === 0) {
      return NextResponse.json(
        { success: false, error: { message: "No purge categories specified." } },
        { status: 400 }
      );
    }

    const { results, totalDeleted } = await AdminDataService.purgePlatformData(
      categories,
      auth.uid || "admin"
    );

    await AdminAuditRepository.logAction({
      adminUid: auth.uid || "admin",
      adminEmail: auth.email || "admin@techyboy.dev",
      action: "MASTER_DANGER_PURGE",
      target: "PLATFORM_DATA",
      metadata: { categories, results, totalDeleted },
      timestamp: Date.now(),
    });

    return NextResponse.json({
      success: true,
      data: {
        results,
        totalDeleted,
        message: `Platform data purge completed (${totalDeleted} records removed). Admin account preserved.`,
      },
    });
  } catch (err: any) {
    console.error("[POST /api/admin/danger/purge] Error:", err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to execute purge." } },
      { status: 500 }
    );
  }
}

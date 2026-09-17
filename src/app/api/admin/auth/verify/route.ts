import { NextRequest, NextResponse } from "next/server";
import { AdminAuthService } from "@/services/admin-auth.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await AdminAuthService.verifyAdminRequest(req);

  if (!auth.authorized) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED_ADMIN",
          message: auth.error || "Access denied. You are not authorized to access the Admin Panel.",
        },
      },
      { status: auth.status || 403 }
    );
  }

  return NextResponse.json({
    success: true,
    data: {
      authorized: true,
      uid: auth.uid,
      email: auth.email,
      displayName: auth.displayName,
      role: "admin",
    },
  });
}

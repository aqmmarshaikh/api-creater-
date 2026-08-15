import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { API_PERMISSIONS } from "@/types/permissions";
import { maskApiKey } from "@/lib/utils/formatters";
import { RequestLogRepository } from "@/repositories/request-log.repository";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Execute complete gateway authorization & quota decrement pipeline
  const authResult = await GatewayService.verifyRequest(
    request,
    API_PERMISSIONS.GENERIC_READ
  );

  if (!authResult.authorized) {
    return authResult.response;
  }

  const { context, quota } = authResult;
  const maskedKey = maskApiKey(context.apiKey.keyPrefix, context.apiKey.keyLastFour);
  const latencyMs = Math.max(1, Date.now() - context.timestamp);

  // Record safe audit log
  RequestLogRepository.logRequest({
    requestId: context.requestId,
    userId: context.user.uid,
    apiKeyId: context.apiKey.id,
    apiKeyPrefix: context.apiKey.keyPrefix,
    apiKeyLastFour: context.apiKey.keyLastFour,
    endpoint: context.endpoint || "/api/v1/test/auth",
    method: context.method || "GET",
    statusCode: 200,
    success: true,
    latencyMs,
    timestamp: context.timestamp,
    errorCode: null,
  }).catch(() => {});

  return NextResponse.json(
    {
      success: true,
      message: "Gateway authorization and quota verification successful.",
      data: {
        api: {
          id: context.apiKey.id,
          name: context.apiKey.name,
          type: context.apiKey.type,
          key: maskedKey,
          status: context.apiKey.status,
          permissions: context.apiKey.permissions,
        },
        user: {
          displayName: context.user.displayName,
          role: context.user.role,
          status: context.user.status,
        },
        quota: {
          requestLimit: quota.limit,
          requestsUsed: quota.count,
          requestsRemaining: quota.remaining,
        },
      },
      meta: {
        requestId: context.requestId,
        timestamp: new Date().toISOString(),
        service: "gateway-auth-verification",
      },
    },
    {
      status: 200,
      headers: {
        "X-Request-ID": context.requestId,
        "X-API-Quota-Limit": quota.limit.toString(),
        "X-API-Quota-Used": quota.count.toString(),
        "X-API-Quota-Remaining": quota.remaining.toString(),
      },
    }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "X-API-Key, Content-Type, Authorization",
    },
  });
}

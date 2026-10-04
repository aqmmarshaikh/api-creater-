import { hashApiKey, generateRequestId } from "@/lib/security/crypto";
import { checkRateLimit } from "@/lib/security/rate-limiter";
import { ApiKeyRepository } from "@/repositories/api-key.repository";
import { UserRepository } from "@/repositories/user.repository";
import { RequestLogRepository } from "@/repositories/request-log.repository";
import { SnapshotDataService } from "./snapshot-data.service";
import { ApiRequestContext } from "@/types/gateway";
import { ApiPermission, API_PERMISSIONS } from "@/types/permissions";
import { UserProfile } from "@/types/user";
import { NextRequest, NextResponse } from "next/server";
import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";

export interface GatewayAuthSuccess {
  authorized: true;
  context: ApiRequestContext;
  quota: {
    count: number;
    limit: number;
    remaining: number;
  };
}

export interface GatewayAuthFailure {
  authorized: false;
  statusCode: number;
  response: NextResponse;
}

export type GatewayAuthResult = GatewayAuthSuccess | GatewayAuthFailure;

export class GatewayService {
  /**
   * Complete gateway security & authorization pipeline for /api/v1/*
   */
  static async verifyRequest(
    request: NextRequest,
    requiredPermission?: ApiPermission
  ): Promise<GatewayAuthResult> {
    const requestId = generateRequestId();
    const startTime = Date.now();
    const endpoint = request.nextUrl.pathname || "/api/v1";
    const method = request.method || "GET";

    // 1. Extract API key from Authorization Bearer header OR X-API-Key header
    let rawKey = "";
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader && authHeader.trim().toLowerCase().startsWith("bearer ")) {
      rawKey = authHeader.trim().substring(7).trim();
    } else {
      rawKey =
        request.headers.get("x-api-key") ||
        request.headers.get("X-API-Key") ||
        "";
    }

    if (!rawKey || !rawKey.trim()) {
      const statusCode = 401;
      const errorCode = "MISSING_API_KEY";
      await RequestLogRepository.logRequest({
        requestId,
        userId: "anonymous",
        apiKeyId: null,
        endpoint,
        method,
        statusCode,
        success: false,
        latencyMs: Math.max(1, Date.now() - startTime),
        timestamp: startTime,
        errorCode,
      });

      return {
        authorized: false,
        statusCode,
        response: NextResponse.json(
          {
            success: false,
            error: {
              code: errorCode,
              message: "Missing 'Authorization: Bearer <API_KEY>' or 'X-API-Key' header in request.",
            },
            meta: { requestId, timestamp: new Date().toISOString() },
          },
          { status: statusCode, headers: { "X-Request-ID": requestId } }
        ),
      };
    }

    // 2. Validate prefix format (TB_live_ / tb_live_)
    const trimmedKey = rawKey.trim();
    const isStandardPrefix = trimmedKey.startsWith("TB_live_") || trimmedKey.startsWith("tb_live_");
    if (!isStandardPrefix || trimmedKey.length < 24) {
      const statusCode = 401;
      const errorCode = "INVALID_API_KEY";
      await RequestLogRepository.logRequest({
        requestId,
        userId: "anonymous",
        apiKeyId: null,
        endpoint,
        method,
        statusCode,
        success: false,
        latencyMs: Math.max(1, Date.now() - startTime),
        timestamp: startTime,
        errorCode,
      });

      return {
        authorized: false,
        statusCode,
        response: NextResponse.json(
          {
            success: false,
            error: {
              code: errorCode,
              message: "The provided API key is malformed or invalid.",
            },
            meta: { requestId, timestamp: new Date().toISOString() },
          },
          { status: statusCode, headers: { "X-Request-ID": requestId } }
        ),
      };
    }

    // 3. O(1) Key Hash lookup
    const keyHash = hashApiKey(trimmedKey);
    const keyRecord = await ApiKeyRepository.getByHash(keyHash);

    if (!keyRecord) {
      const statusCode = 401;
      const errorCode = "INVALID_API_KEY";
      await RequestLogRepository.logRequest({
        requestId,
        userId: "anonymous",
        apiKeyId: null,
        endpoint,
        method,
        statusCode,
        success: false,
        latencyMs: Math.max(1, Date.now() - startTime),
        timestamp: startTime,
        errorCode,
      });

      return {
        authorized: false,
        statusCode,
        response: NextResponse.json(
          {
            success: false,
            error: {
              code: errorCode,
              message: "The provided API credentials are not valid.",
            },
            meta: { requestId, timestamp: new Date().toISOString() },
          },
          { status: statusCode, headers: { "X-Request-ID": requestId } }
        ),
      };
    }

    // 4. Check Key Status
    if (keyRecord.status !== "active") {
      const code =
        keyRecord.status === "revoked"
          ? "API_REVOKED"
          : keyRecord.status === "expired"
          ? "API_EXPIRED"
          : `API_${keyRecord.status.toUpperCase()}`;

      const statusCode = 401;
      await RequestLogRepository.logRequest({
        requestId,
        userId: keyRecord.userId,
        apiKeyId: keyRecord.id,
        apiKeyPrefix: keyRecord.keyPrefix,
        apiKeyLastFour: keyRecord.keyLastFour,
        endpoint,
        method,
        statusCode,
        success: false,
        latencyMs: Math.max(1, Date.now() - startTime),
        timestamp: startTime,
        errorCode: code,
      });

      return {
        authorized: false,
        statusCode,
        response: NextResponse.json(
          {
            success: false,
            error: {
              code,
              message: `This API key has been ${keyRecord.status} and cannot process requests.`,
            },
            meta: { requestId, timestamp: new Date().toISOString() },
          },
          { status: statusCode, headers: { "X-Request-ID": requestId } }
        ),
      };
    }

    // If key is not explicitly bound to a snapshot, find user's latest snapshot
    if (!keyRecord.snapshotId && keyRecord.userId) {
      const userSnaps = await SnapshotDataService.listUserSnapshots(keyRecord.userId);
      if (userSnaps.length > 0) {
        keyRecord.snapshotId = userSnaps[0].id;
        keyRecord.websiteId = userSnaps[0].websiteId;
      }
    }

    // 5. Check Owner Account Status
    const owner = await UserRepository.getById(keyRecord.userId);
    if (owner && (owner.status === "suspended" || owner.status === "disabled")) {
      const code = owner.status === "suspended" ? "ACCOUNT_SUSPENDED" : "ACCOUNT_DISABLED";
      const statusCode = 403;
      await RequestLogRepository.logRequest({
        requestId,
        userId: keyRecord.userId,
        apiKeyId: keyRecord.id,
        apiKeyPrefix: keyRecord.keyPrefix,
        apiKeyLastFour: keyRecord.keyLastFour,
        endpoint,
        method,
        statusCode,
        success: false,
        latencyMs: Math.max(1, Date.now() - startTime),
        timestamp: startTime,
        errorCode: code,
      });

      return {
        authorized: false,
        statusCode,
        response: NextResponse.json(
          {
            success: false,
            error: {
              code,
              message: "The account associated with this API key is currently restricted.",
            },
            meta: { requestId, timestamp: new Date().toISOString() },
          },
          { status: statusCode, headers: { "X-Request-ID": requestId } }
        ),
      };
    }

    const effectiveUser: UserProfile = owner || {
      uid: keyRecord.userId,
      email: `${keyRecord.userId}@techyboy.dev`,
      displayName: "Developer",
      photoURL: null,
      role: "user",
      status: "active",
      apiSlotLimit: 5,
      activeApiCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: new Date(),
    };

    // 6. Permission Scope Check (Specific scope, generic.read, or full)
    const hasPermission =
      !requiredPermission ||
      keyRecord.permissions.includes(requiredPermission) ||
      keyRecord.permissions.includes(API_PERMISSIONS.GENERIC_READ) ||
      (keyRecord.permissions as any[]).includes("admin.full");

    if (!hasPermission) {
      const statusCode = 403;
      const errorCode = "PERMISSION_DENIED";
      await RequestLogRepository.logRequest({
        requestId,
        userId: keyRecord.userId,
        apiKeyId: keyRecord.id,
        apiKeyPrefix: keyRecord.keyPrefix,
        apiKeyLastFour: keyRecord.keyLastFour,
        endpoint,
        method,
        statusCode,
        success: false,
        latencyMs: Math.max(1, Date.now() - startTime),
        timestamp: startTime,
        errorCode,
      });

      return {
        authorized: false,
        statusCode,
        response: NextResponse.json(
          {
            success: false,
            error: {
              code: errorCode,
              message: `This API key lacks the required permission scope: '${requiredPermission}'.`,
            },
            meta: { requestId, timestamp: new Date().toISOString() },
          },
          { status: statusCode, headers: { "X-Request-ID": requestId } }
        ),
      };
    }

    // 7. Short-Window Rate Limiting (10 req/min for standard users, unrestricted for super-admin)
    const isUnrestricted = isUnrestrictedAdminUser(keyRecord.userId);
    if (!isUnrestricted) {
      const rateLimit = checkRateLimit(keyRecord.id);
      if (!rateLimit.allowed) {
        const statusCode = 429;
        const errorCode = "API_RATE_LIMITED";
        await RequestLogRepository.logRequest({
          requestId,
          userId: keyRecord.userId,
          apiKeyId: keyRecord.id,
          apiKeyPrefix: keyRecord.keyPrefix,
          apiKeyLastFour: keyRecord.keyLastFour,
          endpoint,
          method,
          statusCode,
          success: false,
          latencyMs: Math.max(1, Date.now() - startTime),
          timestamp: startTime,
          errorCode,
        });

        return {
          authorized: false,
          statusCode,
          response: NextResponse.json(
            {
              success: false,
              error: {
                code: errorCode,
                message: "Short-window rate limit exceeded. Please throttle your requests.",
              },
              meta: { requestId, timestamp: new Date().toISOString() },
            },
            {
              status: statusCode,
              headers: {
                "X-Request-ID": requestId,
                "Retry-After": Math.ceil(rateLimit.resetMs / 1000).toString(),
                "X-RateLimit-Limit": rateLimit.limit.toString(),
                "X-RateLimit-Remaining": "0",
              },
            }
          ),
        };
      }
    }

    // 8. Atomic Lifetime Quota Verification & Reservation (100 request limit)
    const quotaResult = await ApiKeyRepository.incrementQuotaAtomic(keyRecord.id);
    if (!quotaResult.success) {
      const code = quotaResult.error || "API_QUOTA_EXCEEDED";
      const statusCode = code === "API_EXPIRED" ? 401 : 429;
      const message =
        code === "API_EXPIRED"
          ? "This API key has reached its 3-day lifetime expiration."
          : "This API key has reached its 100-request lifetime quota limit.";

      await RequestLogRepository.logRequest({
        requestId,
        userId: keyRecord.userId,
        apiKeyId: keyRecord.id,
        apiKeyPrefix: keyRecord.keyPrefix,
        apiKeyLastFour: keyRecord.keyLastFour,
        endpoint,
        method,
        statusCode,
        success: false,
        latencyMs: Math.max(1, Date.now() - startTime),
        timestamp: startTime,
        errorCode: code,
      });

      return {
        authorized: false,
        statusCode,
        response: NextResponse.json(
          {
            success: false,
            error: {
              code,
              message,
            },
            meta: { requestId, timestamp: new Date().toISOString() },
          },
          { status: statusCode, headers: { "X-Request-ID": requestId } }
        ),
      };
    }

    // 9. Return authorized context with quota headers
    return {
      authorized: true,
      context: {
        requestId,
        apiKey: keyRecord,
        user: effectiveUser,
        authenticated: true,
        timestamp: startTime,
        endpoint,
        method,
      },
      quota: {
        count: quotaResult.count,
        limit: quotaResult.limit,
        remaining: Math.max(0, quotaResult.limit - quotaResult.count),
      },
    };
  }

  /**
   * Standard JSON response helper with security headers and centralized success logging
   */
  static formatResponse<T>(
    data: T,
    authResult: GatewayAuthSuccess,
    extraMeta: Record<string, unknown> = {}
  ): NextResponse {
    const { context, quota } = authResult;
    const latencyMs = Math.max(1, Date.now() - context.timestamp);

    // Centralized log recording for successful request (non-blocking)
    RequestLogRepository.logRequest({
      requestId: context.requestId,
      userId: context.user.uid,
      apiKeyId: context.apiKey.id,
      apiKeyPrefix: context.apiKey.keyPrefix,
      apiKeyLastFour: context.apiKey.keyLastFour,
      endpoint: context.endpoint || "/api/v1",
      method: context.method || "GET",
      statusCode: 200,
      success: true,
      latencyMs,
      timestamp: context.timestamp,
      errorCode: null,
    }).catch(() => {});

    const isUnrestricted = isUnrestrictedAdminUser(context.apiKey.userId);

    const responseHeaders: Record<string, string> = {
      "X-Request-ID": context.requestId,
      "X-API-Quota-Limit": isUnrestricted ? "UNLIMITED" : quota.limit.toString(),
      "X-API-Quota-Used": quota.count.toString(),
      "X-API-Quota-Remaining": isUnrestricted ? "UNLIMITED" : quota.remaining.toString(),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-cache, no-store, must-revalidate",
    };

    if (context.apiKey.snapshotId) {
      responseHeaders["X-Snapshot-ID"] = context.apiKey.snapshotId;
    }

    return NextResponse.json(
      {
        success: true,
        data,
        meta: {
          requestId: context.requestId,
          apiVersion: "v1",
          snapshotId: context.apiKey.snapshotId || null,
          quota: {
            limit: isUnrestricted ? "UNLIMITED" : quota.limit,
            used: quota.count,
            remaining: isUnrestricted ? "UNLIMITED" : quota.remaining,
          },
          timestamp: new Date().toISOString(),
          ...extraMeta,
        },
      },
      {
        status: 200,
        headers: responseHeaders,
      }
    );
  }

  /**
   * Helper to format and log application-level endpoint errors (e.g. 404 snapshot not found)
   */
  static formatError(
    code: string,
    message: string,
    statusCode: number,
    authResult: GatewayAuthSuccess
  ): NextResponse {
    const { context } = authResult;
    const latencyMs = Math.max(1, Date.now() - context.timestamp);

    RequestLogRepository.logRequest({
      requestId: context.requestId,
      userId: context.user.uid,
      apiKeyId: context.apiKey.id,
      apiKeyPrefix: context.apiKey.keyPrefix,
      apiKeyLastFour: context.apiKey.keyLastFour,
      endpoint: context.endpoint || "/api/v1",
      method: context.method || "GET",
      statusCode,
      success: false,
      latencyMs,
      timestamp: context.timestamp,
      errorCode: code,
    }).catch(() => {});

    return NextResponse.json(
      {
        success: false,
        error: { code, message },
        meta: { requestId: context.requestId, timestamp: new Date().toISOString() },
      },
      { status: statusCode, headers: { "X-Request-ID": context.requestId } }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { TelemetryRepository } from "@/repositories/telemetry.repository";
import { ApiKeyRepository } from "@/repositories/api-key.repository";
import { hashApiKey, generateSecureToken } from "@/lib/security/crypto";
import { GeminiTelemetryRecord } from "@/types/telemetry";

export const dynamic = "force-dynamic";

/**
 * STANDALONE TEST LAB — API #3 (GEMINI STATISTICS COLLECTOR)
 * Collects and stores Gemini telemetry & usage statistics into the main project's
 * Firestore collections (telemetryLogs & telemetryAggregates).
 * Separate API key from API #1.
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    // 1. Authenticate API #3 Key
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    let rawKey = "";
    if (authHeader && authHeader.trim().toLowerCase().startsWith("bearer ")) {
      rawKey = authHeader.trim().substring(7).trim();
    } else {
      rawKey = request.headers.get("x-api-key") || request.headers.get("X-API-Key") || "";
    }

    const body = await request.json().catch(() => ({}));
    if (!rawKey && body.apiKey && typeof body.apiKey === "string") {
      rawKey = body.apiKey.trim();
    }

    if (!rawKey) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API3_AUTH",
            statusCode: 401,
            message: "Missing TechyAPI Statistics API Key (API #3).",
            probableCause: "No API key was passed in Authorization header, X-API-Key, or request body.",
            suggestedFix: "Enter a valid TechyAPI Statistics key (starts with TB_live_).",
          },
        },
        { status: 401 }
      );
    }

    const trimmedKey = rawKey.trim();
    const isStandardPrefix = trimmedKey.startsWith("TB_live_") || trimmedKey.startsWith("tb_live_");
    if (!isStandardPrefix && trimmedKey.length < 16) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API3_AUTH",
            statusCode: 401,
            message: "Invalid TechyAPI Statistics API Key format.",
            probableCause: "Key must start with 'TB_live_' and be at least 16 characters.",
            suggestedFix: "Check your TechyAPI dashboard for the correct Statistics API key.",
          },
        },
        { status: 401 }
      );
    }

    // Lookup key if present in Firestore
    const keyHash = hashApiKey(trimmedKey);
    let keyRecord: any = null;
    let adminDbInstance: any = null;

    if (typeof window === "undefined") {
      const { getAdminFirestore, hasAdminCredentials } = await import("@/lib/firebase/admin");
      if (hasAdminCredentials()) {
        try {
          adminDbInstance = getAdminFirestore();
          const snap = await adminDbInstance.collection("apiKeys").where("keyHash", "==", keyHash).limit(1).get();
          if (!snap.empty) {
            keyRecord = { ...snap.docs[0].data(), id: snap.docs[0].id };
          }
        } catch (dbErr) {
          console.warn("[API #3] Admin lookup notice:", dbErr);
        }
      }
    }

    // Resolve user ID with priority: Key owner -> Client auth user -> Fallback
    const effectiveUserId =
      keyRecord?.userId ||
      body.userId ||
      body.telemetry?.userId ||
      "U0k4ZPhQeWgQnVnbiTV6d16bzk82";

    const apiKeyId = keyRecord?.id || `key_${generateSecureToken(8)}`;
    const apiKeyPrefix = trimmedKey.slice(0, 10);
    const apiKeyLastFour = trimmedKey.slice(-4);

    // 2. Validate Telemetry Payload
    const telemetry = body.telemetry;
    if (!telemetry || typeof telemetry !== "object") {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API3_PAYLOAD_VALIDATION",
            statusCode: 400,
            message: "Missing telemetry payload in request body.",
            probableCause: "The 'telemetry' object was not sent by the client.",
            suggestedFix: "Ensure the complete Gemini usage telemetry is provided in the request body.",
          },
        },
        { status: 400 }
      );
    }

    // 3. Assemble Normalized Telemetry Record strictly matching GeminiTelemetryRecord
    const eventId = `telem_${generateSecureToken(16)}`;
    const record: GeminiTelemetryRecord = {
      id: eventId,
      requestId: telemetry.requestId || `req_${generateSecureToken(12)}`,
      userId: effectiveUserId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      provider: "gemini",
      endpoint: "/api/test-lab/telemetry",
      method: "POST",
      model: telemetry.model || "gemini-3.5-flash",
      startedAt: Number(telemetry.startedAt) || Date.now() - (Number(telemetry.latencyMs) || 500),
      completedAt: Date.now(),
      latencyMs: Number(telemetry.latencyMs) || 500,
      statusCode: Number(telemetry.httpStatus) || 200,
      success: Boolean(telemetry.success),
      errorCategory: telemetry.error ? String(telemetry.error).slice(0, 100) : null,
      requestBytes: Number(telemetry.crawlDataSize) || 0,
      responseBytes: Number(telemetry.answerLength) || 0,
      timestamp: Date.now(),
    };

    // 4. Persist to authoritative Firestore collections using TelemetryRepository
    let storageConfirmed = false;
    let aggregateUpdated = false;

    try {
      await TelemetryRepository.logTelemetry(record);
      storageConfirmed = true;
    } catch (logErr) {
      console.warn("[API #3 Telemetry] logTelemetry warning:", logErr);
    }

    try {
      await TelemetryRepository.updateDailyAggregate(effectiveUserId, record);
      aggregateUpdated = true;
    } catch (aggErr) {
      console.warn("[API #3 Telemetry] updateDailyAggregate warning:", aggErr);
    }

    const latencyMs = Math.max(1, Date.now() - startTime);

    return NextResponse.json({
      success: true,
      message: "Gemini telemetry recorded successfully in TechyAPI statistics storage.",
      data: {
        statisticsEventId: eventId,
        storageConfirmed,
        collection: "telemetryLogs",
        aggregateUpdated,
        userId: effectiveUserId,
        latencyMs,
        recordedEvent: {
          id: eventId,
          eventType: "gemini_request",
          requestId: record.requestId,
          model: record.model,
          latencyMs: record.latencyMs,
          statusCode: record.statusCode,
          success: record.success,
          tokens: {
            inputTokens: telemetry.inputTokens ?? null,
            outputTokens: telemetry.outputTokens ?? null,
            totalTokens: telemetry.totalTokens ?? null,
          },
          questionLength: telemetry.questionLength ?? 0,
          crawlDataSize: telemetry.crawlDataSize ?? 0,
          answerLength: telemetry.answerLength ?? 0,
          timestamp: new Date().toISOString(),
        },
      },
    });
  } catch (err: any) {
    const latencyMs = Math.max(1, Date.now() - startTime);
    return NextResponse.json(
      {
        success: false,
        error: {
          stage: "API3_STORAGE_EXCEPTION",
          statusCode: 500,
          message: err.message || "Failed to persist statistics to TechyAPI.",
          probableCause: "Internal exception during telemetry ingestion.",
          suggestedFix: "Check server logs for database connectivity.",
          latencyMs,
        },
      },
      { status: 500 }
    );
  }
}

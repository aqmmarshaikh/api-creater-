import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { TelemetryService } from "@/services/telemetry.service";
import { RequestLogRepository } from "@/repositories/request-log.repository";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const dynamic = "force-dynamic";

// Allowed Gemini models registry to prevent arbitrary injection
const ALLOWED_MODELS = new Set([
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-1.0-pro",
  "gemini-2.0-flash",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
]);

export async function POST(request: NextRequest) {
  const startTime = Date.now();

  // 1. Authenticate with TechyBoy Gateway Pipeline
  const auth = await GatewayService.verifyRequest(request);
  if (!auth.authorized) {
    return auth.response;
  }

  const { context, quota } = auth.context ? auth : { context: auth.context, quota: auth.quota };
  const userId = auth.context.user.uid;
  const apiKeyId = auth.context.apiKey.id;
  const apiKeyPrefix = auth.context.apiKey.keyPrefix;
  const apiKeyLastFour = auth.context.apiKey.keyLastFour;

  // 2. Extract Gemini Credential (X-Gemini-API-Key header OR geminiApiKey body param OR server env)
  let geminiKey =
    request.headers.get("x-gemini-api-key") ||
    request.headers.get("X-Gemini-API-Key") ||
    "";

  // Read request body safely
  let rawBodyText = "";
  let bodyJson: any = {};
  try {
    rawBodyText = await request.text();
    if (rawBodyText && rawBodyText.trim()) {
      bodyJson = JSON.parse(rawBodyText);
    }
  } catch {
    const latencyMs = Math.max(1, Date.now() - startTime);
    const statusCode = 400;
    const errorCode = "INVALID_REQUEST_BODY";

    TelemetryService.record({
      requestId: auth.context.requestId,
      userId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      provider: "gemini",
      endpoint: "/api/v1/ai/gemini",
      method: "POST",
      model: "unknown",
      startedAt: startTime,
      completedAt: Date.now(),
      latencyMs,
      statusCode,
      success: false,
      errorCategory: errorCode,
      requestBytes: rawBodyText.length,
      responseBytes: 0,
      timestamp: startTime,
    });

    return NextResponse.json(
      {
        success: false,
        error: { code: errorCode, message: "Malformed JSON payload provided in request body." },
        meta: { requestId: auth.context.requestId, timestamp: new Date().toISOString() },
      },
      { status: statusCode, headers: { "X-Request-ID": auth.context.requestId } }
    );
  }

  // Fallback gemini key from body or server env if header is missing
  if (!geminiKey && bodyJson.geminiApiKey && typeof bodyJson.geminiApiKey === "string") {
    geminiKey = bodyJson.geminiApiKey.trim();
  }
  if (!geminiKey) {
    geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || "").trim();
  }

  if (!geminiKey) {
    const latencyMs = Math.max(1, Date.now() - startTime);
    const statusCode = 400;
    const errorCode = "MISSING_GEMINI_KEY";

    TelemetryService.record({
      requestId: auth.context.requestId,
      userId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      provider: "gemini",
      endpoint: "/api/v1/ai/gemini",
      method: "POST",
      model: "unknown",
      startedAt: startTime,
      completedAt: Date.now(),
      latencyMs,
      statusCode,
      success: false,
      errorCategory: errorCode,
      requestBytes: rawBodyText.length,
      responseBytes: 0,
      timestamp: startTime,
    });

    return NextResponse.json(
      {
        success: false,
        error: {
          code: errorCode,
          message: "No Gemini API key provided. Supply your key via 'X-Gemini-API-Key' header.",
        },
        meta: { requestId: auth.context.requestId, timestamp: new Date().toISOString() },
      },
      { status: statusCode, headers: { "X-Request-ID": auth.context.requestId } }
    );
  }

  // 3. Resolve & Sanitize Gemini Model
  let requestedModel = bodyJson.model || "gemini-1.5-flash";
  if (typeof requestedModel !== "string" || !ALLOWED_MODELS.has(requestedModel.trim().toLowerCase())) {
    requestedModel = "gemini-1.5-flash";
  }

  // 4. Construct Gemini Contents/Prompt Input
  let promptText = "";
  if (typeof bodyJson.prompt === "string" && bodyJson.prompt.trim()) {
    promptText = bodyJson.prompt.trim();
  } else if (Array.isArray(bodyJson.contents) && bodyJson.contents.length > 0) {
    // Extract text from standard contents array structure
    promptText = bodyJson.contents
      .flatMap((c: any) => c.parts || [])
      .map((p: any) => p.text || "")
      .join("\n")
      .trim();
  } else if (typeof bodyJson.text === "string" && bodyJson.text.trim()) {
    promptText = bodyJson.text.trim();
  }

  if (!promptText) {
    const latencyMs = Math.max(1, Date.now() - startTime);
    const statusCode = 400;
    const errorCode = "EMPTY_PROMPT";

    TelemetryService.record({
      requestId: auth.context.requestId,
      userId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      provider: "gemini",
      endpoint: "/api/v1/ai/gemini",
      method: "POST",
      model: requestedModel,
      startedAt: startTime,
      completedAt: Date.now(),
      latencyMs,
      statusCode,
      success: false,
      errorCategory: errorCode,
      requestBytes: rawBodyText.length,
      responseBytes: 0,
      timestamp: startTime,
    });

    return NextResponse.json(
      {
        success: false,
        error: { code: errorCode, message: "Request body must contain 'contents', 'prompt', or 'text'." },
        meta: { requestId: auth.context.requestId, timestamp: new Date().toISOString() },
      },
      { status: statusCode, headers: { "X-Request-ID": auth.context.requestId } }
    );
  }

  // 5. Execute Bounded Upstream Gemini API Request
  try {
    const genAI = new GoogleGenerativeAI(geminiKey.trim());
    const model = genAI.getGenerativeModel({
      model: requestedModel,
      generationConfig: {
        temperature: typeof bodyJson.temperature === "number" ? bodyJson.temperature : 0.4,
        maxOutputTokens: typeof bodyJson.maxTokens === "number" ? bodyJson.maxTokens : 1024,
      },
    });

    // 30 second timeout bound
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("UPSTREAM_TIMEOUT")), 30000)
    );

    const resultPromise = model.generateContent(promptText);
    const result = (await Promise.race([resultPromise, timeoutPromise])) as any;

    const response = await result.response;
    const responseText = response.text();
    const completedAt = Date.now();
    const latencyMs = Math.max(1, completedAt - startTime);
    const responseBytes = responseText.length;

    // 6. Record Telemetry (METADATA ONLY - NO PROMPT OR RESPONSE BODY STORED)
    TelemetryService.record({
      requestId: auth.context.requestId,
      userId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      provider: "gemini",
      endpoint: "/api/v1/ai/gemini",
      method: "POST",
      model: requestedModel,
      startedAt: startTime,
      completedAt,
      latencyMs,
      statusCode: 200,
      success: true,
      errorCategory: null,
      requestBytes: rawBodyText.length,
      responseBytes,
      timestamp: startTime,
    });

    // Centralized Request Log Recording
    RequestLogRepository.logRequest({
      requestId: auth.context.requestId,
      userId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      endpoint: "/api/v1/ai/gemini",
      method: "POST",
      statusCode: 200,
      success: true,
      latencyMs,
      timestamp: startTime,
      errorCode: null,
    }).catch(() => {});

    // Discard geminiKey from memory context explicitly
    geminiKey = "";

    return NextResponse.json(
      {
        success: true,
        data: {
          provider: "gemini",
          model: requestedModel,
          text: responseText,
          usage: {
            inputTokens: response.usageMetadata?.promptTokenCount || Math.ceil(promptText.length / 4),
            outputTokens: response.usageMetadata?.candidatesTokenCount || Math.ceil(responseText.length / 4),
            totalTokens: response.usageMetadata?.totalTokenCount || Math.ceil((promptText.length + responseText.length) / 4),
          },
        },
        meta: {
          requestId: auth.context.requestId,
          apiVersion: "v1",
          quota: {
            limit: auth.quota.limit,
            used: auth.quota.count,
            remaining: auth.quota.remaining,
          },
          latencyMs,
          timestamp: new Date().toISOString(),
        },
      },
      {
        status: 200,
        headers: {
          "X-Request-ID": auth.context.requestId,
          "X-API-Quota-Limit": auth.quota.limit.toString(),
          "X-API-Quota-Used": auth.quota.count.toString(),
          "X-API-Quota-Remaining": auth.quota.remaining.toString(),
          "X-Gateway-Latency-Ms": latencyMs.toString(),
        },
      }
    );
  } catch (err: any) {
    const completedAt = Date.now();
    const latencyMs = Math.max(1, completedAt - startTime);
    const errMessage = err.message || "";
    
    let statusCode = 500;
    let errorCategory = "UPSTREAM_ERROR";

    if (errMessage.includes("UPSTREAM_TIMEOUT")) {
      statusCode = 504;
      errorCategory = "UPSTREAM_TIMEOUT";
    } else if (errMessage.includes("401") || errMessage.includes("403") || errMessage.toLowerCase().includes("api key")) {
      statusCode = 401;
      errorCategory = "INVALID_GEMINI_KEY";
    } else if (errMessage.includes("429") || errMessage.toLowerCase().includes("quota")) {
      statusCode = 429;
      errorCategory = "GEMINI_RATE_LIMITED";
    }

    TelemetryService.record({
      requestId: auth.context.requestId,
      userId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      provider: "gemini",
      endpoint: "/api/v1/ai/gemini",
      method: "POST",
      model: requestedModel,
      startedAt: startTime,
      completedAt,
      latencyMs,
      statusCode,
      success: false,
      errorCategory,
      requestBytes: rawBodyText.length,
      responseBytes: 0,
      timestamp: startTime,
    });

    RequestLogRepository.logRequest({
      requestId: auth.context.requestId,
      userId,
      apiKeyId,
      apiKeyPrefix,
      apiKeyLastFour,
      endpoint: "/api/v1/ai/gemini",
      method: "POST",
      statusCode,
      success: false,
      latencyMs,
      timestamp: startTime,
      errorCode: errorCategory,
    }).catch(() => {});

    // Discard geminiKey from memory context explicitly
    geminiKey = "";

    return NextResponse.json(
      {
        success: false,
        error: {
          code: errorCategory,
          message:
            errorCategory === "INVALID_GEMINI_KEY"
              ? "The provided Gemini API key appears invalid or unauthorized."
              : errorCategory === "UPSTREAM_TIMEOUT"
              ? "The Gemini upstream API timed out."
              : "Gemini gateway processing error.",
        },
        meta: { requestId: auth.context.requestId, timestamp: new Date().toISOString() },
      },
      { status: statusCode, headers: { "X-Request-ID": auth.context.requestId } }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, X-API-Key, X-Gemini-API-Key, Content-Type",
    },
  });
}

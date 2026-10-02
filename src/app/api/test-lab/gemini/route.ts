import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasEnvKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY);
  return NextResponse.json({
    hasEnvKey,
    defaultModel: "gemini-3.5-flash",
    candidateModels: ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash"],
  });
}

/**
 * STANDALONE TEST LAB — API #2 (GEMINI AI ANALYSIS)
 * Answers user question strictly using TechyAPI #1 crawl data.
 * Captures authentic usage metadata (tokens, finish reason, latency).
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const body = await request.json().catch(() => ({}));
    const { geminiApiKey, question, crawlData, model: requestedModel } = body;

    const effectiveKey =
      (geminiApiKey && typeof geminiApiKey === "string" && geminiApiKey.trim()) ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENAI_API_KEY;

    if (!effectiveKey) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API2_VALIDATION",
            statusCode: 400,
            message: "Gemini API key is required. (Provide in field or configure in .env.local)",
            probableCause: "Gemini API key was empty and no server key was detected.",
            suggestedFix: "Provide a valid Gemini API key from Google AI Studio (starts with AIza...).",
          },
        },
        { status: 400 }
      );
    }

    if (!crawlData || typeof crawlData !== "object") {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "API2_VALIDATION",
            statusCode: 400,
            message: "Crawled website data from API #1 is missing.",
            probableCause: "API #1 was not executed or returned no crawl data.",
            suggestedFix: "Run Step 1 (Fetch Crawled Data from API #1) before querying Gemini.",
          },
        },
        { status: 400 }
      );
    }

    const trimmedQuestion = (question && typeof question === "string" ? question : "").trim() ||
      "What is this website about, who are the key people/authors, and what are the main topics?";

    // Formulate strict grounding prompt
    const promptText = `You are answering a question about a website using data retrieved through TechyAPI API #1.

User Question:
${trimmedQuestion}

CRAWLED DATA RETRIEVED FROM TECHYAPI #1:
${JSON.stringify(crawlData, null, 2)}

STRICT RULES:
1. Answer the question using ONLY the supplied TechyAPI crawl data above.
2. Do NOT invent, assume, or hallucinate facts that are not present in the crawl data.
3. If the requested information is not available in the crawled data, clearly state: "The available crawl data does not contain enough information to answer this question."`;

    const candidateModels = requestedModel
      ? [requestedModel, "gemini-3.5-flash", "gemini-3.5-flash-lite"]
      : ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash"];

    const genAI = new GoogleGenerativeAI(effectiveKey.trim());
    let successfulResult: any = null;
    let lastError: any = null;

    for (const modelCandidate of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelCandidate });
        const result = await model.generateContent(promptText);
        const response = await result.response;
        const answer = response.text();

        if (answer) {
          // Extract real usage metadata if returned by Google Gemini
          const usage = response.usageMetadata;
          const candidate = response.candidates?.[0];

          successfulResult = {
            answer,
            model: modelCandidate,
            usageMetadata: usage
              ? {
                  promptTokenCount: usage.promptTokenCount ?? null,
                  candidatesTokenCount: usage.candidatesTokenCount ?? null,
                  totalTokenCount: usage.totalTokenCount ?? null,
                }
              : null,
            candidateCount: response.candidates?.length ?? 1,
            finishReason: candidate?.finishReason || "STOP",
            rawResponse: {
              model: modelCandidate,
              candidates: response.candidates,
              usageMetadata: response.usageMetadata,
            },
          };
          break;
        }
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || "";
        if (errMsg.includes("404") || errMsg.includes("503") || errMsg.includes("not found")) {
          continue; // Try next fallback model
        } else {
          break; // Key invalid or quota error
        }
      }
    }

    if (!successfulResult) {
      throw lastError || new Error("Failed to generate content with available Gemini models.");
    }

    const latencyMs = Math.max(1, Date.now() - startTime);

    return NextResponse.json({
      success: true,
      data: {
        answer: successfulResult.answer,
        model: successfulResult.model,
        latencyMs,
        statusCode: 200,
        usage: successfulResult.usageMetadata,
        candidateCount: successfulResult.candidateCount,
        finishReason: successfulResult.finishReason,
        answerLength: successfulResult.answer.length,
        questionLength: trimmedQuestion.length,
        crawlDataSize: JSON.stringify(crawlData).length,
        rawResponse: successfulResult.rawResponse,
      },
    });
  } catch (err: any) {
    const latencyMs = Math.max(1, Date.now() - startTime);
    const errorMessage = err?.message || String(err);
    let statusCode = 500;
    let probableCause = "Unexpected error communicating with Google Gemini API.";
    let suggestedFix = "Check your internet connection and verify the Gemini API key.";

    if (errorMessage.includes("API key not valid") || errorMessage.includes("API_KEY_INVALID")) {
      statusCode = 401;
      probableCause = "The provided Gemini API key is invalid or has expired.";
      suggestedFix = "Generate a new Gemini API key from Google AI Studio (https://aistudio.google.com).";
    } else if (errorMessage.includes("quota") || errorMessage.includes("RATE_LIMIT") || errorMessage.includes("429")) {
      statusCode = 429;
      probableCause = "Google Gemini rate limit or quota exceeded.";
      suggestedFix = "Wait a few seconds or check your quota on Google Cloud Console.";
    } else if (errorMessage.includes("PERMISSION_DENIED")) {
      statusCode = 403;
      probableCause = "Permission denied for this Gemini model or API key.";
      suggestedFix = "Ensure the Generative Language API is enabled in your Google Cloud project.";
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          stage: "API2_GEMINI_REQUEST",
          statusCode,
          message: errorMessage,
          probableCause,
          suggestedFix,
          latencyMs,
        },
      },
      { status: statusCode }
    );
  }
}

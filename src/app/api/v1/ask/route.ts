import { NextRequest, NextResponse } from "next/server";
import { GatewayService } from "@/services/gateway.service";
import { AiAnalysisService } from "@/services/ai-analysis.service";
import { API_PERMISSIONS } from "@/types/permissions";
import { AskQuestionInputSchema } from "@/schemas/ai-analysis.schema";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await GatewayService.verifyRequest(request, API_PERMISSIONS.QNA_USE);
  if (!auth.authorized) return auth.response;

  const snapshotId = auth.context.apiKey.snapshotId;
  if (!snapshotId) {
    return NextResponse.json(
      { success: false, error: { code: "SNAPSHOT_UNAVAILABLE", message: "API key is not bound to a website snapshot." } },
      { status: 404 }
    );
  }

  // Parse JSON Body
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_REQUEST", message: "Malformed JSON body." } },
      { status: 400 }
    );
  }

  const parsed = AskQuestionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_REQUEST",
          message: parsed.error.issues[0]?.message || "Invalid question input.",
        },
      },
      { status: 400 }
    );
  }

  // Execute Grounded Q&A against Snapshot Knowledge
  const qnaResult = await AiAnalysisService.askQuestion(
    snapshotId,
    parsed.data.question
  );

  return GatewayService.formatResponse(
    {
      question: parsed.data.question,
      answer: qnaResult.answer,
      sources: qnaResult.sources,
      confidence: qnaResult.confidence,
      disclaimer: qnaResult.disclaimer,
    },
    auth
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, X-API-Key, Content-Type",
    },
  });
}

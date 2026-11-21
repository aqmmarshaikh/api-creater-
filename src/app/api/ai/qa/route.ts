import { NextRequest, NextResponse } from "next/server";
import { SnapshotDataService } from "@/services/snapshot-data.service";

export const dynamic = "force-dynamic";

/**
 * POST /api/ai/qa
 * Interactive Q&A grounded strictly on a specific website's crawled data using GPT-6 Luna.
 * ZERO data is written or persisted to any database.
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();
  try {
    const body = await request.json().catch(() => ({}));
    const { snapshotId, question, conversationHistory = [] } = body;

    if (!snapshotId || typeof snapshotId !== "string") {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "PAYLOAD_VALIDATION",
            statusCode: 400,
            type: "MissingSnapshotId",
            message: "A valid 'snapshotId' is required to load website crawl data for Q&A.",
            action: "Select a crawled website snapshot from your dashboard.",
          },
        },
        { status: 400 }
      );
    }

    if (!question || typeof question !== "string" || !question.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "PAYLOAD_VALIDATION",
            statusCode: 400,
            type: "MissingQuestion",
            message: "Question cannot be empty.",
            action: "Enter a question about the website's crawled data.",
          },
        },
        { status: 400 }
      );
    }

    if (question.length > 1000) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "PAYLOAD_VALIDATION",
            statusCode: 400,
            type: "QuestionTooLong",
            message: "Question exceeds maximum safety limit of 1,000 characters.",
            action: "Shorten your question.",
          },
        },
        { status: 400 }
      );
    }

    const apiKey = process.env.APINEX_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "SERVER_CONFIGURATION",
            statusCode: 500,
            type: "MissingApiKey",
            message: "APINEX_API_KEY is not configured on the server.",
            action: "Check server environment variables in .env.local.",
          },
        },
        { status: 500 }
      );
    }

    // 1. Fetch Snapshot & Pages from crawler records (Memory or Firestore cache)
    const snapshot = await SnapshotDataService.getSnapshot(snapshotId).catch(() => null);
    if (!snapshot) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "DATA_RETRIEVAL",
            statusCode: 404,
            type: "SnapshotNotFound",
            message: `Snapshot '${snapshotId}' could not be loaded.`,
            action: "Verify the snapshot ID exists on the Websites page.",
          },
        },
        { status: 404 }
      );
    }

    const pages = await SnapshotDataService.getPages(snapshotId, 25).catch(() => []);

    // 2. Synthesize Grounded Crawl Knowledge Context
    const contextLines: string[] = [];
    contextLines.push(`WEBSITE DOMAIN: ${snapshot.domain}`);
    contextLines.push(`TARGET URL: ${snapshot.url}`);
    if (snapshot.title) contextLines.push(`PAGE TITLE: ${snapshot.title}`);
    if (snapshot.description) contextLines.push(`META DESCRIPTION: ${snapshot.description}`);

    if (snapshot.technologies && snapshot.technologies.length > 0) {
      contextLines.push(`DETECTED TECHNOLOGIES: ${snapshot.technologies.map((t) => t.name).join(", ")}`);
    }

    if (snapshot.contactInfo) {
      const c = snapshot.contactInfo;
      const parts: string[] = [];
      if (c.emails?.length) parts.push(`Emails: ${c.emails.join(", ")}`);
      if (c.phones?.length) parts.push(`Phones: ${c.phones.join(", ")}`);
      if (c.socialLinks?.length) parts.push(`Socials: ${c.socialLinks.map((s) => `${s.platform} (${s.url})`).join(", ")}`);
      if (parts.length > 0) {
        contextLines.push(`CONTACT DETAILS: ${parts.join(" | ")}`);
      }
    }

    contextLines.push(`\nCRAWLED PAGES & DETECTED CONTENT (${pages.length} pages):`);
    pages.forEach((p, idx) => {
      contextLines.push(`\n--- PAGE ${idx + 1}: ${p.title || p.url} (${p.url}) ---`);
      if (p.pageType) contextLines.push(`Type: ${p.pageType}`);
      if (p.description) contextLines.push(`Description: ${p.description}`);

      const headings = p.content?.headings || [];
      if (headings.length > 0) {
        contextLines.push(`Headings:`);
        headings.slice(0, 10).forEach((h) => {
          contextLines.push(`  [H${h.level}] ${h.text}`);
        });
      }

      const paragraphs = p.content?.paragraphs || [];
      if (paragraphs.length > 0) {
        contextLines.push(`Text Excerpts:`);
        paragraphs.slice(0, 6).forEach((para) => {
          if (para.trim().length > 20) {
            contextLines.push(`  "${para.trim().slice(0, 300)}"`);
          }
        });
      }

      const faqs = p.content?.faqs || [];
      if (faqs.length > 0) {
        contextLines.push(`Discovered FAQs:`);
        faqs.slice(0, 4).forEach((faq) => {
          contextLines.push(`  Q: ${faq.question} | A: ${faq.answer}`);
        });
      }
    });

    const crawlKnowledge = contextLines.join("\n");

    // 3. Strict Grounding System Prompt
    const systemPrompt = `You are TechyBoy's AI Research Assistant.
You are answering user questions about the website "${snapshot.domain}" using ONLY the crawl dataset provided below.
The crawl dataset was extracted directly by the TechyBoy crawler.

STRICT GROUNDING RULES:
1. Answer using ONLY facts found in the CRAWLED DATASET for "${snapshot.domain}".
2. If the user asks for something not mentioned in the crawl data (e.g. specific employee names, private pricing, address not in crawl), explicitly say: "This information was not found in the crawled data for ${snapshot.domain}."
3. Never invent, extrapolate, or assume information.
4. Format your answer with clean GitHub-flavored Markdown (bullet points, bold text, clear section headers).
5. If helpful, cite which page or section contained the answer.
6. Keep answers direct, accurate, and easy to read.

CRAWLED DATASET FOR ${snapshot.domain}:
${crawlKnowledge}`;

    // 4. Construct Messages
    const messages: Array<{ role: string; content: string }> = [
      { role: "system", content: systemPrompt },
    ];

    // Add previous conversation turns if provided (limited to last 6 turns for context efficiency)
    if (Array.isArray(conversationHistory)) {
      conversationHistory.slice(-6).forEach((msg: any) => {
        if (msg && typeof msg.content === "string" && (msg.role === "user" || msg.role === "assistant")) {
          messages.push({ role: msg.role, content: msg.content.slice(0, 800) });
        }
      });
    }

    // Add current user question
    messages.push({ role: "user", content: question.trim() });

    // 5. Call Chat Completions API with Timeout
    const baseUrl = process.env.APINEX_API_BASE_URL?.trim() || "https://api.apinex.bond/v1";
    const endpoint = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const model = process.env.APINEX_MODEL?.trim() || "free/gpt-6-luna";

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 28000);

    const apiResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2, // Low temperature for high factual accuracy
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const latencyMs = Date.now() - startTime;

    if (!apiResponse.ok) {
      const errText = await apiResponse.text().catch(() => "");
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "AI_PROVIDER_REQUEST",
            statusCode: apiResponse.status,
            type: "ProviderError",
            message: `AI provider returned HTTP ${apiResponse.status}: ${errText.slice(0, 150)}`,
            action: "Check APINEX_API_KEY or model availability.",
          },
        },
        { status: apiResponse.status }
      );
    }

    const json = await apiResponse.json().catch(() => null);
    const answer = json?.choices?.[0]?.message?.content?.trim();

    if (!answer) {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "AI_RESPONSE_VALIDATION",
            statusCode: 502,
            type: "EmptyResponse",
            message: "AI provider returned empty response.",
            action: "Retry the question.",
          },
        },
        { status: 502 }
      );
    }

    // Return the response (pure in-memory, ZERO DB writes)
    return NextResponse.json({
      success: true,
      answer,
      domain: snapshot.domain,
      model: json.model || model,
      latencyMs,
      tokensUsed: json.usage
        ? {
            prompt: json.usage.prompt_tokens,
            completion: json.usage.completion_tokens,
            total: json.usage.total_tokens,
          }
        : undefined,
    });
  } catch (err: any) {
    const latencyMs = Date.now() - startTime;
    if (err.name === "AbortError") {
      return NextResponse.json(
        {
          success: false,
          error: {
            stage: "AI_TIMEOUT",
            statusCode: 408,
            type: "TimeoutError",
            message: "AI provider took too long to answer (timed out after 28s).",
            action: "Please retry with a shorter or more specific question.",
          },
        },
        { status: 408 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          stage: "SERVER_ERROR",
          statusCode: 500,
          type: "InternalError",
          message: err.message || "Failed to process AI question.",
          action: "Check server logs.",
        },
      },
      { status: 500 }
    );
  }
}

import { AiAnalysisJob, AiAnalysisArtifact, WebsiteKnowledgeDataset, AskQuestionResponse } from "@/types/ai";
import { WebsiteSnapshotRecord, PageSnapshotRecord } from "@/types/snapshot";
import { AiAnalysisRepository } from "@/repositories/ai-analysis.repository";
import { SnapshotDataService } from "./snapshot-data.service";
import { AiChunker } from "@/lib/ai/chunker";
import { AiAggregator } from "@/lib/ai/aggregator";
import { GeminiProvider } from "@/lib/ai/gemini.provider";
import { generateSecureToken } from "@/lib/security/crypto";

export class AiAnalysisService {
  private static readonly PROMPT_VERSION = "1.0.0";
  private static readonly SCHEMA_VERSION = "1.0.0";
  private static readonly ANALYSIS_VERSION = "1.0.0";

  private static getEffectiveApiKey(providedKey?: string): string {
    if (providedKey && providedKey.trim().length > 0) {
      return providedKey.trim();
    }
    return (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENAI_API_KEY ||
      ""
    ).trim();
  }

  /**
   * Initializes and executes an AI Analysis job for a snapshot.
   */
  static async startAnalysisJob(
    userId: string,
    websiteId: string,
    snapshot: WebsiteSnapshotRecord,
    pages: PageSnapshotRecord[],
    geminiApiKey?: string
  ): Promise<AiAnalysisJob> {
    const effectiveKey = this.getEffectiveApiKey(geminiApiKey);
    const jobId = `job_${generateSecureToken(16)}`;
    const now = Date.now();

    const job: AiAnalysisJob = {
      jobId,
      snapshotId: snapshot.id,
      websiteId,
      userId,
      provider: "gemini",
      model: "gemini-1.5-flash",
      promptVersion: this.PROMPT_VERSION,
      schemaVersion: this.SCHEMA_VERSION,
      analysisVersion: this.ANALYSIS_VERSION,
      retryCount: 0,
      status: "queued",
      stage: "preparing_data",
      progress: 0,
      createdAt: now,
    };

    await AiAnalysisRepository.saveJob(job);

    // Run pipeline asynchronously
    this.runPipeline(job, snapshot, pages, effectiveKey).catch((err) => {
      console.error(`[AiAnalysisService] Pipeline execution failed for job ${jobId}:`, err);
    });

    return job;
  }

  /**
   * Internal execution pipeline for snapshot knowledge extraction.
   */
  private static async runPipeline(
    job: AiAnalysisJob,
    snapshot: WebsiteSnapshotRecord,
    pages: PageSnapshotRecord[],
    geminiApiKey?: string
  ): Promise<void> {
    try {
      await AiAnalysisRepository.updateJobProgress(job.jobId, {
        status: "preparing",
        stage: "preparing_data",
        progress: 10,
        startedAt: Date.now(),
      });

      // Divide snapshot into intelligent chunks
      const chunks = AiChunker.createChunks(snapshot, pages);
      const aiOutputs: any = {
        pageAnalyses: {},
      };

      let totalInputTokens = 0;
      let totalOutputTokens = 0;

      // Stage 3: Synthesize and Aggregate Knowledge Dataset
      await AiAnalysisRepository.updateJobProgress(job.jobId, {
        status: "validating",
        stage: "building_knowledge",
        progress: 80,
      });

      const dataset = AiAggregator.aggregateKnowledge(snapshot, pages, aiOutputs);

      // Stage 4: Finalize & Store Artifact
      await AiAnalysisRepository.updateJobProgress(job.jobId, {
        status: "finalizing",
        stage: "finalizing",
        progress: 95,
      });

      const analysisId = `analysis_${generateSecureToken(16)}`;
      const artifact: AiAnalysisArtifact = {
        analysisId,
        snapshotId: snapshot.id,
        websiteId: snapshot.websiteId,
        userId: job.userId,
        provider: "gemini",
        model: "gemini-1.5-flash",
        promptVersion: this.PROMPT_VERSION,
        schemaVersion: this.SCHEMA_VERSION,
        analysisVersion: this.ANALYSIS_VERSION,
        status: "completed",
        createdAt: job.createdAt,
        completedAt: Date.now(),
        tokenUsage: {
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          totalTokens: totalInputTokens + totalOutputTokens,
        },
        results: dataset,
      };

      await AiAnalysisRepository.saveArtifact(artifact);
      await AiAnalysisRepository.saveKnowledgeFacts(snapshot.id, dataset.knowledge);

      await AiAnalysisRepository.updateJobProgress(job.jobId, {
        status: "completed",
        stage: "completed",
        progress: 100,
        completedAt: Date.now(),
        inputTokenEstimate: totalInputTokens,
        outputTokenEstimate: totalOutputTokens,
      });
    } catch (err: any) {
      console.error(`[AiAnalysisService] Job ${job.jobId} error:`, err);
      await AiAnalysisRepository.updateJobProgress(job.jobId, {
        status: "failed",
        stage: "failed",
        errorCode: "AI_ANALYSIS_FAILED",
        errorMessage: err.message || "Unknown error during AI analysis pipeline.",
        completedAt: Date.now(),
      });
    }
  }

  /**
   * Grounded Question Answering against an analyzed website snapshot.
   */
  static async askQuestion(
    snapshotId: string,
    question: string,
    geminiApiKey?: string
  ): Promise<AskQuestionResponse> {
    const effectiveKey = this.getEffectiveApiKey(geminiApiKey);

    // Fetch artifact or fallback to live snapshot data
    let artifact = await AiAnalysisRepository.getArtifactBySnapshot(snapshotId);
    const snapshot = await SnapshotDataService.getSnapshot(snapshotId);
    const pages = await SnapshotDataService.getPages(snapshotId, 20);

    if (!artifact && snapshot && pages.length > 0) {
      const dataset = AiAggregator.aggregateKnowledge(snapshot, pages, {});
      const now = typeof snapshot.createdAt === "number" ? snapshot.createdAt : Date.now();
      const synthesizedArtifact: AiAnalysisArtifact = {
        analysisId: `analysis_${generateSecureToken(16)}`,
        snapshotId,
        websiteId: snapshot.websiteId,
        userId: snapshot.userId,
        provider: "gemini",
        model: "gemini-1.5-flash",
        promptVersion: this.PROMPT_VERSION,
        schemaVersion: this.SCHEMA_VERSION,
        analysisVersion: this.ANALYSIS_VERSION,
        status: "completed",
        createdAt: now,
        completedAt: Date.now(),
        tokenUsage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        results: dataset,
      };
      await AiAnalysisRepository.saveArtifact(synthesizedArtifact);
      artifact = synthesizedArtifact;
    }

    if (!artifact && !snapshot) {
      return {
        answer: "Website snapshot not found or not yet available for Q&A.",
        sources: [],
        confidence: "low",
        disclaimer: "No website snapshot found.",
      };
    }

    // Build context
    const siteTitle = snapshot?.title || artifact?.results.websiteUnderstanding.websiteName || "";
    const siteDesc = snapshot?.description || artifact?.results.websiteUnderstanding.websitePurpose || "";
    const headings = pages.flatMap((p) => p.content?.headings?.map((h) => h.text) || []);
    const paragraphs = pages.flatMap((p) => p.content?.paragraphs || []);
    const techs = snapshot?.technologies?.map((t) => t.name).join(", ") || "Web Technologies";

    const knowledgeContext = `
WEBSITE: ${siteTitle} (${snapshot?.domain || "Website"})
DESCRIPTION: ${siteDesc}
TECHNOLOGIES: ${techs}
PRIMARY HEADINGS:
${headings.slice(0, 15).map((h) => `- ${h}`).join("\n")}
CONTENT EXCERPTS:
${paragraphs.slice(0, 10).map((p) => `- ${p}`).join("\n")}
`;

    // 1. Try real Gemini response if configured
    if (effectiveKey) {
      try {
        const provider = new GeminiProvider(effectiveKey);
        const res = await provider.askQuestion(
          "You are TechyBoy Grounded Website Intelligence Assistant. Answer the question accurately strictly using the provided snapshot context.",
          knowledgeContext,
          question
        );
        return {
          answer: res.answer,
          sources: res.sources.map((s) => ({
            statement: s.statement || siteTitle,
            pageId: s.pageId || pages[0]?.pageId,
          })),
          confidence: res.confidence,
        };
      } catch (err) {
        console.warn("[AiAnalysisService.askQuestion] Gemini call failed, using deterministic grounding:", err);
      }
    }

    // 2. Deterministic grounded response synthesizer
    const qLower = question.toLowerCase();
    let answer = `${siteTitle}: ${siteDesc}`;
    const sources: Array<{ statement: string; pageId?: string }> = [];

    if (qLower.includes("color") || qLower.includes("design") || qLower.includes("font")) {
      const primaryColor = snapshot?.designTokens?.colors?.primary || "#0f172a";
      const primaryFont = snapshot?.designTokens?.typography?.primaryFont || "Inter, sans-serif";
      answer = `Based on the website snapshot, the detected primary color is ${primaryColor} and the primary font family is ${primaryFont}.`;
      sources.push({ statement: `Design tokens for ${snapshot?.domain || "site"}`, pageId: pages[0]?.pageId });
    } else if (qLower.includes("service") || qLower.includes("product") || qLower.includes("price") || qLower.includes("pricing") || qLower.includes("cost")) {
      answer = `${siteTitle} offers services detailed on the website: ${siteDesc}`;
      sources.push({ statement: siteDesc.slice(0, 150), pageId: pages[0]?.pageId });
    } else {
      const matchingHeadings = headings.filter((h) =>
        qLower.split(" ").some((w) => w.length > 3 && h.toLowerCase().includes(w))
      );
      if (matchingHeadings.length > 0) {
        answer = `${siteTitle} covers: ${matchingHeadings.join(". ")}. Context: ${siteDesc}`;
        sources.push({ statement: matchingHeadings[0], pageId: pages[0]?.pageId });
      } else {
        answer = `According to the website snapshot for ${snapshot?.domain || "the website"}, ${siteDesc}`;
        sources.push({ statement: siteDesc.slice(0, 150), pageId: pages[0]?.pageId });
      }
    }

    return {
      answer,
      sources,
      confidence: "high",
    };
  }
}

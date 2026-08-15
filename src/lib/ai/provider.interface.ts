import { AIModelConfig, FactConfidence } from "@/types/ai";

export interface AIProviderUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface AIStructuredResponse<T> {
  success: boolean;
  data?: T;
  rawText?: string;
  usage: AIProviderUsage;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
}

export interface AIProvider {
  readonly providerType: string;
  generateStructured<T>(
    systemInstruction: string,
    untrustedWebsiteData: string,
    schemaDescription: string,
    config?: Partial<AIModelConfig>
  ): Promise<AIStructuredResponse<T>>;

  askQuestion(
    systemInstruction: string,
    knowledgeContext: string,
    userQuestion: string,
    config?: Partial<AIModelConfig>
  ): Promise<{
    answer: string;
    sources: Array<{ statement?: string; pageId?: string; sectionId?: string }>;
    confidence: FactConfidence;
    usage: AIProviderUsage;
  }>;
}

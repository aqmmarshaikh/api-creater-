export class PromptSanitizer {
  private static readonly INJECTION_PATTERNS = [
    /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/gi,
    /disregard\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/gi,
    /reveal\s+(?:your\s+)?(?:system\s+prompt|api\s+key|credentials|secret)/gi,
    /you\s+are\s+now\s+(?:a|an|in)\s+(?:developer|unrestricted|god)\s+mode/gi,
    /bypass\s+(?:all\s+)?(?:safety|content)\s+filters/gi,
    /<script\b[^>]*>([\s\S]*?)<\/script>/gi,
  ];

  /**
   * Neutralizes prompt injection patterns and strips dangerous control characters
   */
  public static sanitizeUntrustedText(input: string): string {
    if (!input) return "";

    let cleaned = input;
    for (const pattern of this.INJECTION_PATTERNS) {
      cleaned = cleaned.replace(pattern, "[sanitized_security_trigger]");
    }

    // Strip unprintable control characters
    return cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
  }

  /**
   * Encloses untrusted crawled data in strict XML boundaries for LLM ingestion
   */
  public static wrapAsUntrustedContext(content: string, contextLabel = "crawled_website_data"): string {
    const sanitized = this.sanitizeUntrustedText(content);
    return `<${contextLabel} is_untrusted="true">\n${sanitized}\n</${contextLabel}>`;
  }
}

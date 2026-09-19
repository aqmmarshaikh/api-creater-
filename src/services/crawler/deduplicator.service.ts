import * as crypto from "crypto";
import { UrlNormalizerService } from "./url-normalizer.service";

export class DeduplicatorService {
  private visitedUrls = new Set<string>();
  private canonicalMap = new Map<string, string>(); // canonicalUrl -> firstCrawledUrl
  private contentHashes = new Set<string>();
  private duplicatesSkippedCount = 0;

  /**
   * Generates a deterministic SHA-256 hash of core content text
   */
  public static computeContentHash(title: string, headingsText: string, bodyText: string): string {
    const raw = `${title.trim()}|${headingsText.replace(/\s+/g, " ").trim()}|${bodyText.replace(/\s+/g, " ").trim()}`;
    return crypto.createHash("sha256").update(raw).digest("hex");
  }

  /**
   * Checks Tier 1: Has this normalized URL already been queued or visited?
   */
  public hasVisitedUrl(normalizedUrl: string): boolean {
    return this.visitedUrls.has(normalizedUrl);
  }

  /**
   * Registers a URL as visited
   */
  public markUrlVisited(normalizedUrl: string): void {
    this.visitedUrls.add(normalizedUrl);
  }

  /**
   * Checks Tier 2: Does this page point to an existing canonical URL that we've already crawled?
   */
  public isCanonicalDuplicate(rawCanonicalUrl: string | undefined, currentUrl: string): boolean {
    if (!rawCanonicalUrl) return false;
    const normalizedCanonical = UrlNormalizerService.normalize(rawCanonicalUrl, currentUrl);
    if (!normalizedCanonical) return false;

    // If the canonical URL points to a DIFFERENT URL that has already been registered
    if (normalizedCanonical !== currentUrl && this.canonicalMap.has(normalizedCanonical)) {
      this.duplicatesSkippedCount++;
      return true;
    }

    if (!this.canonicalMap.has(normalizedCanonical)) {
      this.canonicalMap.set(normalizedCanonical, currentUrl);
    }
    return false;
  }

  /**
   * Checks Tier 3: Has this exact textual content already been extracted from another URL?
   */
  public isContentDuplicate(contentHash: string): boolean {
    if (!contentHash) return false;
    if (this.contentHashes.has(contentHash)) {
      this.duplicatesSkippedCount++;
      return true;
    }
    this.contentHashes.add(contentHash);
    return false;
  }

  public getDuplicatesSkipped(): number {
    return this.duplicatesSkippedCount;
  }
}

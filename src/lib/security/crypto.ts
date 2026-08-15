import crypto from "crypto";

export interface GeneratedKeyData {
  rawSecret: string;
  keyPrefix: string;
  keyLastFour: string;
  keyHash: string;
}

/**
 * Generates a cryptographically secure API key with 256 bits of entropy.
 * Format: TB_live_<64_hex_chars>
 */
export function generateSecureApiKey(prefix: string = "TB_live_"): GeneratedKeyData {
  const randomHex = crypto.randomBytes(32).toString("hex");
  const rawSecret = `${prefix}${randomHex}`;
  const keyLastFour = rawSecret.slice(-4);
  const keyHash = hashApiKey(rawSecret);

  return {
    rawSecret,
    keyPrefix: prefix,
    keyLastFour,
    keyHash,
  };
}

/**
 * Computes deterministic SHA-256 hash for O(1) indexed lookup in database.
 */
export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey.trim()).digest("hex");
}

/**
 * Computes SHA-256 hash for arbitrary secrets or payloads.
 */
export function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret.trim()).digest("hex");
}

/**
 * Generates a standard cryptographically secure random token.
 */
export function generateSecureToken(bytes: number = 16): string {
  return crypto.randomBytes(bytes).toString("hex");
}

/**
 * Generates a standard request ID: req_01HX...
 */
export function generateRequestId(): string {
  return `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

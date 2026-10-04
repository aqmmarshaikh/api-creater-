/**
 * Single Source of Truth for Super Admin / Unrestricted Privileges
 * Specifically for: ammarshaikh6100@gmail.com
 *
 * Provides:
 * - Unlimited API key creation (no 5-slot constraint)
 * - Unlimited API requests (no 100 quota constraint)
 * - Permanent lifetime (no 3-day expiration constraint)
 *
 * Does NOT affect standard users who remain strictly bound to:
 * - 5 active slots
 * - 100 lifetime quota
 * - 3 days TTL
 */

export const SUPER_ADMIN_EMAILS = [
  "ammarshaikh6100@gmail.com",
  "ammar@techyboy.live",
  "admin@techyboy.dev",
];

export const SUPER_ADMIN_UIDS = [
  "U0k4ZPhQeWgQnVnbiTV6d16bzk82", // ammarshaikh6100@gmail.com exact Firebase Auth UID
];

/**
 * Checks if an email or UID belongs to the unrestricted super-admin
 */
export function isUnrestrictedAdminUser(identifier?: string | null): boolean {
  if (!identifier) return false;
  const normalized = identifier.trim().toLowerCase();

  // Check email match
  if (SUPER_ADMIN_EMAILS.some((e) => e.toLowerCase() === normalized)) {
    return true;
  }

  // Check exact UID match (case-insensitive for safety)
  if (SUPER_ADMIN_UIDS.some((u) => u.toLowerCase() === normalized)) {
    return true;
  }

  return false;
}

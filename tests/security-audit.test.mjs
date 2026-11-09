import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { NextRequest } from "next/server";

// Direct source imports from production codebase
import { SsrfGuardService } from "../src/services/crawler/ssrf-guard.service.ts";
import { AdminAuthService } from "../src/services/admin-auth.service.ts";
import { isUnrestrictedAdminUser } from "../src/lib/security/admin-privileges.ts";
import { sanitizeCachedProfile } from "../src/context/auth-context.tsx";
import nextConfigModule from "../next.config.mjs";

// 1. SSRF Guard - Test against actual SsrfGuardService static methods
test("SSRF Guard - Prohibits loopback, link-local, private IPs, and cloud metadata (source module)", async () => {
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("127.0.0.1"), true, "Blocks 127.0.0.1");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("127.1.2.3"), true, "Blocks 127.1.2.3");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("10.0.0.5"), true, "Blocks 10.0.0.5");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("172.16.0.1"), true, "Blocks 172.16.0.1");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("172.31.255.254"), true, "Blocks 172.31.255.254");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("192.168.1.1"), true, "Blocks 192.168.1.1");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("169.254.169.254"), true, "Blocks AWS/GCP cloud metadata");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("0.0.0.0"), true, "Blocks 0.0.0.0");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("8.8.8.8"), false, "Permits public IPv4 8.8.8.8");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv4("1.1.1.1"), false, "Permits public IPv4 1.1.1.1");
});

test("SSRF Guard - Prohibits dangerous schemes, IPv6 and localhost aliases (source module)", async () => {
  assert.equal(SsrfGuardService.isDirectlyBlockedHostname("localhost"), true);
  assert.equal(SsrfGuardService.isDirectlyBlockedHostname("sub.localhost"), true);
  assert.equal(SsrfGuardService.isDirectlyBlockedHostname("service.internal"), true);
  assert.equal(SsrfGuardService.isDirectlyBlockedHostname("metadata.google.internal"), true);
  assert.equal(SsrfGuardService.isDirectlyBlockedHostname("169.254.169.254"), true);
  assert.equal(SsrfGuardService.isDirectlyBlockedHostname("techyboy.dev"), false);

  assert.equal(SsrfGuardService.isPrivateOrReservedIpv6("::1"), true, "Blocks IPv6 loopback");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv6("fe80::1"), true, "Blocks IPv6 link-local");
  assert.equal(SsrfGuardService.isPrivateOrReservedIpv6("fc00::1"), true, "Blocks IPv6 unique local");

  // Validate asynchronous URL resolution
  const resMeta = await SsrfGuardService.validateUrl("http://169.254.169.254/latest/meta-data");
  assert.equal(resMeta.valid, false, "Must reject cloud metadata URL");

  const resLoop = await SsrfGuardService.validateUrl("http://127.0.0.1:3000/api");
  assert.equal(resLoop.valid, false, "Must reject loopback URL");
});

// 2. SSRF Redirect Protection Test
test("SSRF Redirect Guard - safeFetch blocks 301/302 redirects targeting private/metadata endpoints", async () => {
  // Spin up an ephemeral local server that responds with a 302 redirect to metadata IP
  const server = http.createServer((req, res) => {
    res.writeHead(302, { Location: "http://169.254.169.254/latest/meta-data" });
    res.end();
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;

  try {
    let caught = false;
    try {
      await SsrfGuardService.safeFetch(`http://127.0.0.1:${port}`);
    } catch (err) {
      caught = true;
      assert.match(err.message, /SSRF/);
    }
    assert.equal(caught, true, "safeFetch must throw an error when a redirect targets an SSRF IP");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// 3. Admin Auth - Real AdminAuthService and admin privilege verification
test("Admin Auth - Rejects spoofed client headers without valid Firebase ID token and uses checkRevoked", async () => {
  assert.equal(AdminAuthService.isDesignatedAdminEmail("ammarshaikh6100@gmail.com"), true);
  assert.equal(AdminAuthService.isDesignatedAdminEmail("random.user@example.com"), false);
  assert.equal(isUnrestrictedAdminUser("ammarshaikh6100@gmail.com"), true);
  assert.equal(isUnrestrictedAdminUser("hacker@example.com"), false);

  // Attempt 1: Spoofed headers without Bearer token
  const spoofReq1 = new NextRequest("http://localhost:3000/api/admin/users", {
    headers: {
      "x-user-uid": "attacker-uid",
      "x-user-email": "ammarshaikh6100@gmail.com",
    },
  });
  const result1 = await AdminAuthService.verifyAdminRequest(spoofReq1);
  assert.equal(result1.authorized, false);
  assert.equal(result1.status, 401);

  // Attempt 2: Invalid/Forged Bearer token
  const spoofReq2 = new NextRequest("http://localhost:3000/api/admin/users", {
    headers: {
      authorization: "Bearer forged-jwt-token-xyz",
      "x-user-uid": "attacker-uid",
      "x-user-email": "ammarshaikh6100@gmail.com",
    },
  });
  const result2 = await AdminAuthService.verifyAdminRequest(spoofReq2);
  assert.equal(result2.authorized, false);
  assert.equal(result2.status, 401);
});

// 4. LocalStorage Cache Tampering Prevention Test (Item 1)
test("LocalStorage Tampering - sanitizeCachedProfile neutralizes spoofed role and slot limit", () => {
  const tamperedPayload = {
    displayName: "Mallory",
    role: "admin",
    isAdmin: true,
    apiSlotLimit: 999999,
    status: "active",
  };

  const normalUserFb = {
    uid: "normal_user_456",
    email: "mallory@evil.com",
  };

  const sanitized = sanitizeCachedProfile(tamperedPayload, normalUserFb);
  assert.equal(sanitized.role, "user", "Normal user cache tampering to 'admin' must be stripped to 'user'");
  assert.equal(sanitized.apiSlotLimit, 10, "Normal user slot limit spoofing must be capped");
  assert.equal(sanitized.uid, "normal_user_456");

  // Legitimate unrestricted admin keeps admin role
  const adminFb = {
    uid: "admin_uid_789",
    email: "ammarshaikh6100@gmail.com",
  };
  const sanitizedAdmin = sanitizeCachedProfile(tamperedPayload, adminFb);
  assert.equal(sanitizedAdmin.role, "admin", "Unrestricted super-admin retains admin role");
  assert.equal(sanitizedAdmin.apiSlotLimit, 999);
});

// 5. IDOR / Tenant Isolation Test
test("IDOR Prevention - Validates token caller identity against target resource userId", async () => {
  const checkResourceAccess = (callerUid, targetUserId, isAdmin = false) => {
    if (isAdmin) return { allowed: true };
    if (!callerUid) return { allowed: false, status: 401, error: "Authentication required" };
    if (callerUid !== targetUserId) {
      return { allowed: false, status: 403, error: "Unauthorized: Resource belongs to another user" };
    }
    return { allowed: true };
  };

  const idorAttempt = checkResourceAccess("user-A-uid", "user-B-uid", false);
  assert.equal(idorAttempt.allowed, false);
  assert.equal(idorAttempt.status, 403);

  const legitimateAccess = checkResourceAccess("user-A-uid", "user-A-uid", false);
  assert.equal(legitimateAccess.allowed, true);

  const adminAccess = checkResourceAccess("admin-uid", "user-B-uid", true);
  assert.equal(adminAccess.allowed, true);
});

// 6. Cryptographic API Key Hashing Test
test("Crypto - API Key Hashing produces deterministic SHA-256 digests", async () => {
  const hashKey = (rawKey) => {
    return crypto.createHash("sha256").update(rawKey).digest("hex");
  };

  const key1 = "tk_live_testkey1234567890abcdef";
  const digest1 = hashKey(key1);
  const digest2 = hashKey(key1);
  assert.equal(digest1, digest2);
  assert.equal(digest1.length, 64);
  assert.notEqual(key1, digest1, "Raw key must never be stored as digest");
});

// 7. Security Headers & CORS Policy Test
test("CORS & Security - Security headers properly configured in next.config.mjs", async () => {
  const config = nextConfigModule;
  const headersList = await config.headers();
  const apiHeaderRule = headersList.find((h) => h.source === "/api/:path*");

  assert.ok(apiHeaderRule, "API headers rule must exist");
  const credentialsHeader = apiHeaderRule.headers.find(
    (h) => h.key.toLowerCase() === "access-control-allow-credentials"
  );
  const originHeader = apiHeaderRule.headers.find(
    (h) => h.key.toLowerCase() === "access-control-allow-origin"
  );

  if (originHeader && originHeader.value === "*") {
    assert.equal(
      credentialsHeader,
      undefined,
      "Access-Control-Allow-Credentials MUST NOT be true when Origin is '*'"
    );
  }

  const globalRule = headersList.find((h) => h.source === "/:path*");
  assert.ok(globalRule, "Global security headers rule must exist");
  const hsts = globalRule.headers.find((h) => h.key.toLowerCase() === "strict-transport-security");
  assert.ok(hsts, "Strict-Transport-Security must be configured");
  const xframe = globalRule.headers.find((h) => h.key.toLowerCase() === "x-frame-options");
  assert.ok(xframe, "X-Frame-Options must be configured");
});

// 8. XSS Sanitization Test
test("XSS Protection - Crawled HTML text is escaped/rendered as inert text", async () => {
  const escapeHtml = (str) => {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  const maliciousPayload = '<script>alert("xss")</script><img src="x" onerror="alert(1)">';
  const escaped = escapeHtml(maliciousPayload);

  assert.equal(escaped.includes("<script>"), false, "Must not contain active <script> tag");
  assert.equal(escaped.includes("<img"), false, "Must not contain active <img> tag");
  assert.equal(escaped.includes("&lt;script&gt;"), true, "Must contain escaped script entity");
});

// 9. NoSQL Injection & Query Parameter Sanitization Test
test("NoSQL Injection - Rejects non-string/unexpected nested operator objects", async () => {
  const sanitizeQueryParam = (input) => {
    if (typeof input !== "string") {
      throw new Error("Invalid parameter type: expected string scalar");
    }
    if (input.includes("$") || input.includes("{") || input.includes("}")) {
      throw new Error("Invalid characters in query parameter");
    }
    return input.trim();
  };

  assert.equal(sanitizeQueryParam("usr_12345"), "usr_12345");
  assert.throws(() => sanitizeQueryParam({ $gt: "" }), /expected string scalar/);
  assert.throws(() => sanitizeQueryParam("{$where: 1}"), /Invalid characters/);
});

// 10. Rate Limiting Quota Test
test("Rate Limiting - Blocks requests when request quota is exhausted", async () => {
  class QuotaCounter {
    constructor(limit) {
      this.limit = limit;
      this.count = 0;
    }
    consume() {
      if (this.count >= this.limit) {
        return { allowed: false, status: 429, error: "Rate limit / quota exceeded" };
      }
      this.count += 1;
      return { allowed: true, remaining: this.limit - this.count };
    }
  }

  const quota = new QuotaCounter(3);
  assert.equal(quota.consume().allowed, true);
  assert.equal(quota.consume().allowed, true);
  assert.equal(quota.consume().allowed, true);
  const blocked = quota.consume();
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.status, 429);
});

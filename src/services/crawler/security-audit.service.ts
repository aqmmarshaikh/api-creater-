import { SecurityPostureAudit } from "@/types/snapshot";

export class SecurityAuditService {
  /**
   * Evaluates the transport security and HTTP response protection headers of the target website.
   */
  public static evaluate(targetUrl: string, headers: Headers): SecurityPostureAudit {
    const isHttps = targetUrl.startsWith("https://");
    const hstsHeader = headers.get("strict-transport-security");
    const cspHeader = headers.get("content-security-policy");
    const frameOptions = headers.get("x-frame-options");
    const contentTypeOptions = headers.get("x-content-type-options");

    const hstsHeaderPresent = Boolean(hstsHeader);
    const contentSecurityPolicyPresent = Boolean(cspHeader);
    const antiClickjackingPresent = Boolean(frameOptions || (cspHeader && cspHeader.includes("frame-ancestors")));
    const nosniffPresent = Boolean(contentTypeOptions && contentTypeOptions.toLowerCase().includes("nosniff"));

    let score = 0;
    const recommendations: string[] = [];

    if (isHttps) score += 35;
    else recommendations.push("Enable HTTPS encryption across all routes.");

    if (hstsHeaderPresent) score += 25;
    else recommendations.push("Configure Strict-Transport-Security (HSTS) with long max-age.");

    if (contentSecurityPolicyPresent) score += 20;
    else recommendations.push("Implement a Content-Security-Policy (CSP) to mitigate XSS and injection.");

    if (antiClickjackingPresent) score += 10;
    else recommendations.push("Add X-Frame-Options: SAMEORIGIN or CSP frame-ancestors to block clickjacking.");

    if (nosniffPresent) score += 10;
    else recommendations.push("Add X-Content-Type-Options: nosniff to prevent MIME confusion.");

    return {
      isHttps,
      hstsHeaderPresent,
      contentSecurityPolicyPresent,
      antiClickjackingPresent,
      nosniffPresent,
      securityScore: Math.min(100, Math.max(0, score)),
      recommendations,
    };
  }
}

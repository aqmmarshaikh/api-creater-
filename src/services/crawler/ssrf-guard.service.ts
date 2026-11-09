import * as dns from "dns";
import * as net from "net";

export interface SsrfValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  resolvedIps?: string[];
  error?: string;
}

export class SsrfGuardService {
  private static readonly BLOCKED_HOSTNAMES = new Set([
    "localhost",
    "metadata.google.internal",
    "metadata",
    "instance-data",
  ]);

  /**
   * Checks if an IPv4 address falls within private, loopback, or cloud-metadata CIDRs
   */
  public static isPrivateOrReservedIpv4(ip: string): boolean {
    if (net.isIP(ip) !== 4) return false;

    const parts = ip.split(".").map((p) => parseInt(p, 10));
    if (parts.length !== 4 || parts.some(isNaN)) return true;

    const [a, b] = parts;

    // 127.0.0.0/8 (Loopback)
    if (a === 127) return true;
    // 10.0.0.0/8 (Private)
    if (a === 10) return true;
    // 172.16.0.0/12 (Private)
    if (a === 172 && b >= 16 && b <= 31) return true;
    // 192.168.0.0/16 (Private)
    if (a === 192 && b === 168) return true;
    // 169.254.0.0/16 (Link-local, AWS/GCP/Azure Cloud Metadata: 169.254.169.254)
    if (a === 169 && b === 254) return true;
    // 0.0.0.0/8 (Broadcast/Local)
    if (a === 0) return true;
    // 100.64.0.0/10 (Carrier-grade NAT)
    if (a === 100 && b >= 64 && b <= 127) return true;
    // 224.0.0.0/4 (Multicast)
    if (a >= 224 && a <= 239) return true;
    // 240.0.0.0/4 (Reserved)
    if (a >= 240) return true;

    return false;
  }

  /**
   * Checks if an IPv6 address falls within private, loopback, or link-local ranges
   */
  public static isPrivateOrReservedIpv6(ip: string): boolean {
    if (net.isIP(ip) !== 6) return false;
    const normalized = ip.toLowerCase().trim();

    // Loopback ::1 or empty
    if (normalized === "::1" || normalized === "::") return true;

    // IPv4-mapped IPv6 (::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (normalized.startsWith("::ffff:")) {
      const ipv4Part = normalized.replace("::ffff:", "");
      if (ipv4Part.includes(".")) {
        return this.isPrivateOrReservedIpv4(ipv4Part);
      }
    }

    // Unique Local Addresses (fc00::/7 - fc00 to fdff)
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;

    // Link-Local (fe80::/10)
    if (normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) return true;

    return false;
  }

  /**
   * Validates target URL against SSRF attacks (pre-request syntax + post-DNS IP resolution)
   */
  public static async validateUrl(inputUrl: string): Promise<SsrfValidationResult> {
    try {
      let target = (inputUrl || "").trim();
      if (!target) {
        return { valid: false, error: "URL cannot be empty." };
      }

      if (!target.startsWith("http://") && !target.startsWith("https://")) {
        target = `https://${target}`;
      }

      let parsed: URL;
      try {
        parsed = new URL(target);
      } catch {
        return { valid: false, error: "Invalid URL structure." };
      }

      // 1. Enforce HTTP/HTTPS only
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { valid: false, error: "Protocol not allowed. Only HTTP and HTTPS are permitted." };
      }

      const hostname = parsed.hostname.toLowerCase().trim();

      // 2. Block direct localhost / reserved strings
      if (
        this.BLOCKED_HOSTNAMES.has(hostname) ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        hostname.endsWith(".internal")
      ) {
        return { valid: false, error: "Target hostname is restricted (SSRF protection)." };
      }

      // 3. If hostname is raw IPv4 or IPv6
      const ipVersion = net.isIP(hostname);
      if (ipVersion === 4 && this.isPrivateOrReservedIpv4(hostname)) {
        return { valid: false, error: "Direct private/reserved IP access is prohibited (SSRF protection)." };
      }
      if (ipVersion === 6 && this.isPrivateOrReservedIpv6(hostname)) {
        return { valid: false, error: "Direct private/reserved IPv6 access is prohibited (SSRF protection)." };
      }

      // 4. DNS resolution validation (Prevents DNS rebinding and private aliases)
      try {
        const lookups = await dns.promises.lookup(hostname, { all: true });
        if (!lookups || lookups.length === 0) {
          return { valid: false, error: "DNS lookup failed for hostname." };
        }

        const resolvedIps: string[] = [];
        for (const addr of lookups) {
          resolvedIps.push(addr.address);
          if (addr.family === 4 && this.isPrivateOrReservedIpv4(addr.address)) {
            return {
              valid: false,
              error: `Hostname resolves to prohibited IP address (${addr.address}).`,
            };
          }
          if (addr.family === 6 && this.isPrivateOrReservedIpv6(addr.address)) {
            return {
              valid: false,
              error: `Hostname resolves to prohibited IPv6 address (${addr.address}).`,
            };
          }
        }

        return {
          valid: true,
          normalizedUrl: parsed.origin + parsed.pathname + (parsed.search || ""),
          resolvedIps,
        };
      } catch (dnsErr: any) {
        return { valid: false, error: `DNS resolution failed: ${dnsErr.message || "Unreachable host"}` };
      }
    } catch (err: any) {
      return { valid: false, error: err.message || "SSRF validation failed." };
    }
  }

  /**
   * Synchronous sanity check for rapid early exit
   */
  public static isDirectlyBlockedHostname(hostname: string): boolean {
    const lower = hostname.toLowerCase().trim();
    if (
      this.BLOCKED_HOSTNAMES.has(lower) ||
      lower.endsWith(".localhost") ||
      lower.endsWith(".local") ||
      lower.endsWith(".internal") ||
      lower === "127.0.0.1" ||
      lower === "0.0.0.0" ||
      lower === "::1" ||
      lower === "169.254.169.254"
    ) {
      return true;
    }
    const ipVersion = net.isIP(lower);
    if (ipVersion === 4) return this.isPrivateOrReservedIpv4(lower);
    if (ipVersion === 6) return this.isPrivateOrReservedIpv6(lower);
    return false;
  }

  /**
   * Validates whether a hostname or IP is safe to connect to (pre-connection DNS check).
   * Performs real DNS resolution on domain names to prevent DNS-rebinding attacks in headless browsers.
   */
  public static async isHostnameSafe(hostname: string, cache?: Map<string, boolean>): Promise<boolean> {
    const lower = (hostname || "").toLowerCase().trim();
    if (!lower) return false;

    if (cache && cache.has(lower)) {
      return cache.get(lower)!;
    }

    if (this.isDirectlyBlockedHostname(lower)) {
      if (cache) cache.set(lower, false);
      return false;
    }

    const ipVersion = net.isIP(lower);
    if (ipVersion === 4) {
      const safe = !this.isPrivateOrReservedIpv4(lower);
      if (cache) cache.set(lower, safe);
      return safe;
    }
    if (ipVersion === 6) {
      const safe = !this.isPrivateOrReservedIpv6(lower);
      if (cache) cache.set(lower, safe);
      return safe;
    }

    // Hostname resolution to detect DNS rebinding or private A/AAAA records
    try {
      const lookups = await dns.promises.lookup(lower, { all: true });
      if (!lookups || lookups.length === 0) {
        if (cache) cache.set(lower, false);
        return false;
      }

      for (const addr of lookups) {
        if (addr.family === 4 && this.isPrivateOrReservedIpv4(addr.address)) {
          if (cache) cache.set(lower, false);
          return false;
        }
        if (addr.family === 6 && this.isPrivateOrReservedIpv6(addr.address)) {
          if (cache) cache.set(lower, false);
          return false;
        }
      }

      if (cache) cache.set(lower, true);
      return true;
    } catch {
      if (cache) cache.set(lower, false);
      return false;
    }
  }

  /**
   * Executes an HTTP request while strictly enforcing SSRF validation across all redirect hops.
   * Prevents 301/302 redirect bypass attacks to 169.254.169.254, internal networks, or localhost.
   */
  public static async safeFetch(
    initialUrl: string,
    options: RequestInit = {},
    maxRedirects = 4
  ): Promise<Response> {
    let currentUrl = initialUrl;
    let redirects = 0;

    while (true) {
      const ssrfCheck = await this.validateUrl(currentUrl);
      if (!ssrfCheck.valid) {
        throw new Error(`SSRF blocked: ${ssrfCheck.error || "Prohibited target URL"}`);
      }

      const fetchOptions: RequestInit = {
        ...options,
        redirect: "manual",
      };

      const res = await fetch(currentUrl, fetchOptions);

      if ([301, 302, 303, 307, 308].includes(res.status)) {
        redirects++;
        if (redirects > maxRedirects) {
          throw new Error("SSRF safeFetch: Exceeded maximum allowed redirects");
        }
        const location = res.headers.get("location");
        if (!location) {
          throw new Error("SSRF safeFetch: Redirect response missing Location header");
        }
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = nextUrl;
        continue;
      }

      return res;
    }
  }
}

export class UrlNormalizerService {
  private static readonly TRACKING_PARAMS = new Set([
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "gclid",
    "gclsrc",
    "dclid",
    "msclkid",
    "twclid",
    "yclid",
    "ref",
    "ref_src",
    "source",
    "mc_eid",
    "mc_cid",
    "_ga",
    "_gl",
  ]);

  /**
   * Fully normalizes a URL string relative to an optional base URL
   */
  public static normalize(rawUrl: string, baseUrl?: string): string | null {
    try {
      let target = (rawUrl || "").trim();
      if (!target || target.startsWith("#") || target.startsWith("javascript:") || target.startsWith("mailto:") || target.startsWith("tel:")) {
        return null;
      }

      let parsed: URL;
      if (baseUrl) {
        parsed = new URL(target, baseUrl);
      } else {
        if (!target.startsWith("http://") && !target.startsWith("https://")) {
          target = `https://${target}`;
        }
        parsed = new URL(target);
      }

      // Only allow http and https
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }

      // 1. Lowercase protocol & host
      const protocol = parsed.protocol.toLowerCase();
      const hostname = parsed.hostname.toLowerCase();

      // 2. Strip standard port numbers
      let port = parsed.port;
      if ((protocol === "http:" && port === "80") || (protocol === "https:" && port === "443")) {
        port = "";
      }
      const host = port ? `${hostname}:${port}` : hostname;

      // 3. Normalize pathname (remove duplicate slashes, remove trailing slash if not root)
      let pathname = parsed.pathname.replace(/\/{2,}/g, "/");
      if (pathname.length > 1 && pathname.endsWith("/")) {
        pathname = pathname.slice(0, -1);
      }
      if (!pathname) {
        pathname = "/";
      }

      // 4. Strip marketing/tracking query parameters & sort remaining query keys
      const searchParams = new URLSearchParams(parsed.search);
      const cleanedParams = new URLSearchParams();

      const sortedKeys = Array.from(searchParams.keys()).sort();
      for (const key of sortedKeys) {
        if (!this.TRACKING_PARAMS.has(key.toLowerCase())) {
          const values = searchParams.getAll(key);
          for (const val of values) {
            cleanedParams.append(key, val);
          }
        }
      }

      const queryString = cleanedParams.toString();
      const search = queryString ? `?${queryString}` : "";

      // 5. Explicitly discard fragment (#hash)
      return `${protocol}//${host}${pathname}${search}`;
    } catch {
      return null;
    }
  }

  /**
   * Checks whether a discovered link belongs to the internal site domain
   */
  public static isInternalDomain(targetUrl: string, rootDomain: string): boolean {
    try {
      const parsed = new URL(targetUrl);
      const targetHost = parsed.hostname.toLowerCase().replace(/^www\./, "");
      const cleanRoot = rootDomain.toLowerCase().replace(/^www\./, "");

      return targetHost === cleanRoot || targetHost.endsWith(`.${cleanRoot}`);
    } catch {
      return false;
    }
  }

  /**
   * Extracts clean domain string
   */
  public static extractDomain(url: string): string {
    try {
      const parsed = new URL(url);
      return parsed.hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return url;
    }
  }
}

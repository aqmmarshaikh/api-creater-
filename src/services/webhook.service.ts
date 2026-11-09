import crypto from "crypto";
import {
  WebhookEndpoint,
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookPayload,
  WebhookDeliveryLog,
  WebhookEventType,
} from "@/types/webhook";
import { SnapshotDiffReport, DetectedPriceChange } from "@/types/snapshot-diff";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { SsrfGuardService } from "./crawler/ssrf-guard.service";
import { generateSecureToken } from "@/lib/security/crypto";
import { getAdminFirestore, hasAdminCredentials } from "@/lib/firebase/admin";
import { db } from "@/lib/firebase/client";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
} from "firebase/firestore";

function sanitizePayload<T>(obj: T): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) return obj.map(sanitizePayload);
  if (typeof obj === "object" && !(obj instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) {
        clean[k] = sanitizePayload(v);
      }
    }
    return clean;
  }
  return obj;
}

const memoryEndpoints = new Map<string, WebhookEndpoint>();
const memoryLogs = new Map<string, WebhookDeliveryLog[]>();

export class WebhookService {
  /**
   * Create a new webhook endpoint with SSRF validation and signing secret
   */
  public static async createEndpoint(userId: string, input: CreateWebhookInput): Promise<WebhookEndpoint> {
    const trimmedUrl = (input.url || "").trim();
    if (!trimmedUrl) {
      throw new Error("Webhook destination URL is required.");
    }

    // 1. SSRF Guard Check on destination URL
    const ssrfCheck = await SsrfGuardService.validateUrl(trimmedUrl);
    if (!ssrfCheck.valid) {
      throw new Error(ssrfCheck.error || "Webhook destination points to a restricted or private network (SSRF).");
    }

    const endpointId = `whk_${generateSecureToken(12)}`;
    const secret = `whsec_${generateSecureToken(24)}`;
    const now = Date.now();

    // Auto-detect destination type if not specified
    let type = input.type || "custom";
    if (trimmedUrl.includes("discord.com/api/webhooks")) {
      type = "discord";
    } else if (trimmedUrl.includes("hooks.slack.com/services")) {
      type = "slack";
    }

    const endpoint: WebhookEndpoint = {
      id: endpointId,
      userId,
      name: input.name || `Webhook ${new URL(trimmedUrl).hostname}`,
      url: ssrfCheck.normalizedUrl || trimmedUrl,
      type,
      secret,
      events: Array.isArray(input.events) && input.events.length > 0 ? input.events : ["all"],
      enabled: input.enabled !== false,
      websiteFilter: input.websiteFilter || [],
      totalDeliveries: 0,
      failedDeliveries: 0,
      createdAt: now,
      updatedAt: now,
    };

    memoryEndpoints.set(endpointId, endpoint);

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("webhook_endpoints").doc(endpointId).set(sanitizePayload(endpoint));
      } catch (err) {
        console.warn("[WebhookService.createEndpoint] Admin write error:", err);
      }
    } else if (db) {
      try {
        await setDoc(doc(db, "webhook_endpoints", endpointId), sanitizePayload(endpoint));
      } catch (err) {
        console.warn("[WebhookService.createEndpoint] Client write error:", err);
      }
    }

    return endpoint;
  }

  /**
   * Retrieve all webhook endpoints for a specific user
   */
  public static async getUserEndpoints(userId: string): Promise<WebhookEndpoint[]> {
    const list: WebhookEndpoint[] = [];

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("webhook_endpoints")
          .where("userId", "==", userId)
          .get();

        snap.forEach((d) => {
          list.push(d.data() as WebhookEndpoint);
        });
      } catch (err) {
        console.warn("[WebhookService.getUserEndpoints] Admin read error:", err);
      }
    } else if (db) {
      try {
        const q = query(collection(db, "webhook_endpoints"), where("userId", "==", userId));
        const snap = await getDocs(q);
        snap.forEach((d) => {
          list.push(d.data() as WebhookEndpoint);
        });
      } catch (err) {
        console.warn("[WebhookService.getUserEndpoints] Client read error:", err);
      }
    }

    if (list.length === 0) {
      for (const ep of memoryEndpoints.values()) {
        if (ep.userId === userId) {
          list.push(ep);
        }
      }
    }

    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Get an endpoint by ID
   */
  public static async getEndpointById(endpointId: string): Promise<WebhookEndpoint | null> {
    if (memoryEndpoints.has(endpointId)) {
      return memoryEndpoints.get(endpointId)!;
    }

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const docSnap = await adminDb.collection("webhook_endpoints").doc(endpointId).get();
        if (docSnap.exists) {
          const data = docSnap.data() as WebhookEndpoint;
          memoryEndpoints.set(endpointId, data);
          return data;
        }
      } catch (err) {
        console.warn("[WebhookService.getEndpointById] Admin error:", err);
      }
    } else if (db) {
      try {
        const docSnap = await getDoc(doc(db, "webhook_endpoints", endpointId));
        if (docSnap.exists()) {
          const data = docSnap.data() as WebhookEndpoint;
          memoryEndpoints.set(endpointId, data);
          return data;
        }
      } catch (err) {
        console.warn("[WebhookService.getEndpointById] Client error:", err);
      }
    }

    return null;
  }

  /**
   * Update an endpoint
   */
  public static async updateEndpoint(
    endpointId: string,
    userId: string,
    updates: UpdateWebhookInput
  ): Promise<WebhookEndpoint> {
    const existing = await this.getEndpointById(endpointId);
    if (!existing) {
      throw new Error(`Webhook endpoint '${endpointId}' not found.`);
    }

    if (existing.userId !== userId) {
      throw new Error("Unauthorized to modify this webhook endpoint.");
    }

    if (updates.url && updates.url !== existing.url) {
      const ssrfCheck = await SsrfGuardService.validateUrl(updates.url);
      if (!ssrfCheck.valid) {
        throw new Error(ssrfCheck.error || "Restricted URL target (SSRF).");
      }
      updates.url = ssrfCheck.normalizedUrl || updates.url;
    }

    const updated: WebhookEndpoint = {
      ...existing,
      ...updates,
      updatedAt: Date.now(),
    };

    memoryEndpoints.set(endpointId, updated);

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("webhook_endpoints").doc(endpointId).update(sanitizePayload(updates));
      } catch (err) {
        console.warn("[WebhookService.updateEndpoint] Admin update error:", err);
      }
    } else if (db) {
      try {
        await setDoc(doc(db, "webhook_endpoints", endpointId), sanitizePayload(updated), { merge: true });
      } catch (err) {
        console.warn("[WebhookService.updateEndpoint] Client update error:", err);
      }
    }

    return updated;
  }

  /**
   * Delete a webhook endpoint
   */
  public static async deleteEndpoint(endpointId: string, userId: string): Promise<boolean> {
    const existing = await this.getEndpointById(endpointId);
    if (!existing) return false;

    if (existing.userId !== userId) {
      throw new Error("Unauthorized to delete this webhook endpoint.");
    }

    memoryEndpoints.delete(endpointId);

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("webhook_endpoints").doc(endpointId).delete();
      } catch (err) {
        console.warn("[WebhookService.deleteEndpoint] Admin delete error:", err);
      }
    } else if (db) {
      try {
        await deleteDoc(doc(db, "webhook_endpoints", endpointId));
      } catch (err) {
        console.warn("[WebhookService.deleteEndpoint] Client delete error:", err);
      }
    }

    return true;
  }

  /**
   * Dispatches a webhook payload to a single endpoint with signature and formatting
   */
  public static async deliverPayload(
    endpoint: WebhookEndpoint,
    payload: WebhookPayload
  ): Promise<WebhookDeliveryLog> {
    const logId = `whlog_${generateSecureToken(12)}`;
    const startTime = performance.now();

    // 1. SSRF Safety check before outgoing socket creation
    const ssrfCheck = await SsrfGuardService.validateUrl(endpoint.url);
    if (!ssrfCheck.valid) {
      const failedLog: WebhookDeliveryLog = {
        id: logId,
        endpointId: endpoint.id,
        userId: endpoint.userId,
        event: payload.event,
        targetUrl: endpoint.url,
        statusCode: 0,
        durationMs: 0,
        success: false,
        error: "SSRF_BLOCKED: Destination resolved to private network",
        deliveredAt: Date.now(),
      };
      await this.recordDeliveryLog(failedLog, endpoint);
      return failedLog;
    }

    // 2. Prepare payload body based on target type
    let bodyString = "";
    const headers: Record<string, string> = {};

    if (endpoint.type === "discord") {
      headers["Content-Type"] = "application/json";
      const color =
        payload.event === "price.changed"
          ? 0x10b981 // Green
          : payload.event === "drift.detected"
          ? 0xf59e0b // Amber
          : 0x6366f1; // Indigo

      const fields: Array<{ name: string; value: string; inline?: boolean }> = [
        { name: "Website", value: payload.domain, inline: true },
        { name: "Event", value: payload.event, inline: true },
      ];

      if (typeof payload.volatilityScore === "number") {
        fields.push({ name: "Volatility", value: `${payload.volatilityScore}%`, inline: true });
      }

      if (payload.priceChanges && payload.priceChanges.length > 0) {
        const priceList = payload.priceChanges
          .slice(0, 3)
          .map((p) => `• \`${p.oldPrice || ""}\` ➔ **\`${p.newPrice || ""}\`** (${(p.itemOrContext || p.difference || "").slice(0, 40)})`)
          .join("\n");
        fields.push({ name: "Detected Price Shifts", value: priceList, inline: false });
      }

      if (payload.metrics) {
        fields.push({
          name: "Page Changes",
          value: `+${payload.metrics.pagesAdded} Added | -${payload.metrics.pagesRemoved} Removed | ~${payload.metrics.pagesModified} Modified`,
          inline: false,
        });
      }

      const discordPayload = {
        username: "TechyBoy Intelligence",
        avatar_url: "https://techyboy.dev/icons/icon-192.png",
        embeds: [
          {
            title: `🚀 Intelligence Alert: ${payload.event.toUpperCase()} on ${payload.domain}`,
            url: payload.targetUrl,
            description: payload.aiSummary || `Automated drift detected by TechyBoy Website Intelligence Engine.`,
            color,
            fields,
            footer: { text: "TechyBoy Platform v2.0 • Live Webhook" },
            timestamp: new Date().toISOString(),
          },
        ],
      };
      bodyString = JSON.stringify(discordPayload);
    } else if (endpoint.type === "slack") {
      headers["Content-Type"] = "application/json";
      const slackPayload = {
        text: `*TechyBoy Alert:* \`${payload.event}\` on *${payload.domain}*`,
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*TechyBoy Intelligence Alert: \`${payload.event}\`*\nWebsite: <${payload.targetUrl}|${payload.domain}>\n${
                payload.aiSummary || ""
              }`,
            },
          },
        ],
      };
      bodyString = JSON.stringify(slackPayload);
    } else {
      // Custom webhook: Raw signed JSON
      bodyString = JSON.stringify(payload);
      headers["Content-Type"] = "application/json";

      // HMAC-SHA256 signature
      const timestamp = Date.now().toString();
      const signature = crypto
        .createHmac("sha256", endpoint.secret)
        .update(`${timestamp}.${bodyString}`)
        .digest("hex");

      headers["X-TechyBoy-Signature"] = `t=${timestamp},v1=${signature}`;
      headers["X-TechyBoy-Timestamp"] = timestamp;
      headers["X-TechyBoy-Event"] = payload.event;
      headers["X-TechyBoy-Delivery"] = logId;
    }

    // 3. Dispatch with strict 6s timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await SsrfGuardService.safeFetch(endpoint.url, {
        method: "POST",
        headers,
        body: bodyString,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const durationMs = Math.round(performance.now() - startTime);
      const isSuccess = response.ok;

      const logRecord: WebhookDeliveryLog = {
        id: logId,
        endpointId: endpoint.id,
        userId: endpoint.userId,
        event: payload.event,
        targetUrl: endpoint.url,
        statusCode: response.status,
        durationMs,
        success: isSuccess,
        error: isSuccess ? undefined : `HTTP error: ${response.status} ${response.statusText}`,
        deliveredAt: Date.now(),
      };

      await this.recordDeliveryLog(logRecord, endpoint);
      return logRecord;
    } catch (err: any) {
      clearTimeout(timeoutId);
      const durationMs = Math.round(performance.now() - startTime);
      const isAbort = err.name === "AbortError";

      const logRecord: WebhookDeliveryLog = {
        id: logId,
        endpointId: endpoint.id,
        userId: endpoint.userId,
        event: payload.event,
        targetUrl: endpoint.url,
        statusCode: 0,
        durationMs,
        success: false,
        error: isAbort ? "Delivery timed out after 6 seconds" : err?.message || "Delivery failed",
        deliveredAt: Date.now(),
      };

      await this.recordDeliveryLog(logRecord, endpoint);
      return logRecord;
    }
  }

  /**
   * Internal helper to record delivery result and update endpoint delivery metrics
   */
  private static async recordDeliveryLog(log: WebhookDeliveryLog, endpoint: WebhookEndpoint): Promise<void> {
    const updated: WebhookEndpoint = {
      ...endpoint,
      totalDeliveries: (endpoint.totalDeliveries || 0) + 1,
      failedDeliveries: (endpoint.failedDeliveries || 0) + (log.success ? 0 : 1),
      lastDeliveryAt: log.deliveredAt,
      lastStatusCode: log.statusCode,
      updatedAt: Date.now(),
    };

    memoryEndpoints.set(endpoint.id, updated);

    // In-memory logs
    const currentLogs = memoryLogs.get(endpoint.id) || [];
    currentLogs.unshift(log);
    if (currentLogs.length > 50) currentLogs.pop();
    memoryLogs.set(endpoint.id, currentLogs);

    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("webhook_endpoints").doc(endpoint.id).update(sanitizePayload({
          totalDeliveries: updated.totalDeliveries,
          failedDeliveries: updated.failedDeliveries,
          lastDeliveryAt: updated.lastDeliveryAt,
          lastStatusCode: updated.lastStatusCode,
        }));
        await adminDb.collection("webhook_logs").doc(log.id).set(sanitizePayload(log));
      } catch (err) {
        console.warn("[WebhookService] Admin save log notice:", err);
      }
    }
  }

  /**
   * Dispatch webhooks when drift or price movements are detected after a crawl or diff
   */
  public static async dispatchWebhooksForDrift(
    snapshot: WebsiteSnapshotRecord,
    diffReport?: SnapshotDiffReport | null,
    previousSnapshotId?: string
  ): Promise<WebhookDeliveryLog[]> {
    const userId = snapshot.userId;
    if (!userId) return [];

    const endpoints = await this.getUserEndpoints(userId);
    const activeEndpoints = endpoints.filter((e) => e.enabled);

    if (activeEndpoints.length === 0) return [];

    // Determine triggered events
    const triggeredEvents: WebhookEventType[] = ["crawl.completed"];

    const allPriceChanges: DetectedPriceChange[] = diffReport
      ? (diffReport.pageDiffs || []).flatMap((p) => p.priceChanges || [])
      : [];

    if (diffReport) {
      if (diffReport.metrics.priceChangesDetectedCount > 0) {
        triggeredEvents.push("price.changed");
      }
      if (diffReport.metrics.volatilityScorePct >= 10) {
        triggeredEvents.push("drift.detected");
      }
      if (diffReport.metrics.pagesAdded > 0 || diffReport.metrics.pagesRemoved > 0) {
        triggeredEvents.push("pages.mutated");
      }
      if (diffReport.techDiff && (diffReport.techDiff.added.length > 0 || diffReport.techDiff.removed.length > 0)) {
        triggeredEvents.push("tech.changed");
      }
    }

    const logs: WebhookDeliveryLog[] = [];

    for (const endpoint of activeEndpoints) {
      // Check website filter if set
      if (endpoint.websiteFilter && endpoint.websiteFilter.length > 0) {
        const matchesDomain = endpoint.websiteFilter.includes(snapshot.domain);
        const matchesId = endpoint.websiteFilter.includes(snapshot.websiteId || "");
        if (!matchesDomain && !matchesId) continue;
      }

      // Check if endpoint is subscribed to any of the triggered events
      const matchingEvents = triggeredEvents.filter(
        (ev) => endpoint.events.includes("all") || endpoint.events.includes(ev)
      );

      for (const event of matchingEvents) {
        const payload: WebhookPayload = {
          id: `evt_${generateSecureToken(12)}`,
          event,
          timestamp: new Date().toISOString(),
          domain: snapshot.domain,
          targetUrl: snapshot.url,
          snapshotId: snapshot.id,
          previousSnapshotId: previousSnapshotId || diffReport?.oldSnapshotId,
          volatilityScore: diffReport?.metrics.volatilityScorePct,
          priceChanges: allPriceChanges,
          metrics: diffReport
            ? {
                pagesAdded: diffReport.metrics.pagesAdded,
                pagesRemoved: diffReport.metrics.pagesRemoved,
                pagesModified: diffReport.metrics.pagesModified,
                pagesUnchanged: diffReport.metrics.pagesUnchanged,
              }
            : undefined,
          aiSummary: diffReport?.executiveSummary || `Website snapshot created for ${snapshot.domain}`,
        };

        const delivery = await this.deliverPayload(endpoint, payload);
        logs.push(delivery);
      }
    }

    return logs;
  }

  /**
   * Test ping an endpoint with a sample payload
   */
  public static async testEndpoint(endpointId: string, userId: string): Promise<WebhookDeliveryLog> {
    const endpoint = await this.getEndpointById(endpointId);
    if (!endpoint) {
      throw new Error(`Webhook endpoint '${endpointId}' not found.`);
    }

    if (endpoint.userId !== userId) {
      throw new Error("Unauthorized to test this webhook endpoint.");
    }

    const testPayload: WebhookPayload = {
      id: `evt_test_${generateSecureToken(8)}`,
      event: "price.changed",
      timestamp: new Date().toISOString(),
      domain: "techyboy.dev",
      targetUrl: "https://techyboy.dev",
      snapshotId: "snap_test_sample",
      volatilityScore: 18,
      priceChanges: [
        {
          itemOrContext: "TechyBoy Pro Plan",
          oldPrice: "$49.00",
          newPrice: "$29.00",
          difference: "-$20.00",
        },
      ],
      metrics: {
        pagesAdded: 2,
        pagesRemoved: 0,
        pagesModified: 3,
        pagesUnchanged: 15,
      },
      aiSummary: "Test verification ping from TechyBoy Instant Webhook Dispatcher.",
    };

    return await this.deliverPayload(endpoint, testPayload);
  }

  /**
   * Get delivery logs for an endpoint
   */
  public static async getDeliveryLogs(endpointId: string, limitCount = 20): Promise<WebhookDeliveryLog[]> {
    if (hasAdminCredentials()) {
      try {
        const adminDb = getAdminFirestore();
        const snap = await adminDb
          .collection("webhook_logs")
          .where("endpointId", "==", endpointId)
          .limit(limitCount)
          .get();

        const logs: WebhookDeliveryLog[] = [];
        snap.forEach((d) => logs.push(d.data() as WebhookDeliveryLog));
        if (logs.length > 0) {
          return logs.sort((a, b) => b.deliveredAt - a.deliveredAt);
        }
      } catch (err) {
        console.warn("[WebhookService.getDeliveryLogs] Admin error:", err);
      }
    }

    const memoryLogList = memoryLogs.get(endpointId) || [];
    return memoryLogList.slice(0, limitCount);
  }
}

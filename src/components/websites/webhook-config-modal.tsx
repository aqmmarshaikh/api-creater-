"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { WebhookEndpoint, WebhookEventType, WebhookDestinationType } from "@/types/webhook";
import {
  Bell,
  Plus,
  Send,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Layers,
  Sparkles,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils/time";

interface WebhookConfigModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  defaultDomain?: string;
}

export function WebhookConfigModal({
  open,
  onClose,
  userId,
  defaultDomain,
}: WebhookConfigModalProps) {
  const { success, error } = useToast();
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  // New webhook form states
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [destType, setDestType] = useState<WebhookDestinationType>("custom");
  const [selectedEvents, setSelectedEvents] = useState<WebhookEventType[]>([
    "price.changed",
    "drift.detected",
    "crawl.completed",
  ]);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [copiedSecretId, setCopiedSecretId] = useState<string | null>(null);

  // Auto-detect destination type when URL changes
  const handleUrlChange = (val: string) => {
    setUrl(val);
    if (val.includes("discord.com/api/webhooks")) {
      setDestType("discord");
    } else if (val.includes("hooks.slack.com/services")) {
      setDestType("slack");
    }
  };

  const fetchEndpoints = React.useCallback(() => {
    if (!userId) return;
    setLoading(true);
    fetch(`/api/v1/webhooks?userId=${encodeURIComponent(userId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data)) {
          setEndpoints(data.data);
        }
      })
      .catch((err) => {
        console.warn("[WebhookConfigModal] Fetch error:", err);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    if (open && userId) {
      fetchEndpoints();
    }
  }, [open, userId, fetchEndpoints]);

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !userId) {
      error("Webhook destination URL is required.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/v1/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          name: name.trim() || `${destType.toUpperCase()} Alert Webhook`,
          url: url.trim(),
          type: destType,
          events: selectedEvents.length > 0 ? selectedEvents : ["all"],
          websiteFilter: defaultDomain ? [defaultDomain] : [],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to create webhook.");
      }

      success("Webhook endpoint registered successfully!");
      setName("");
      setUrl("");
      setShowAddForm(false);
      fetchEndpoints();
    } catch (err: any) {
      error(err.message || "Failed to create webhook.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestPing = async (endpoint: WebhookEndpoint) => {
    setTestingId(endpoint.id);
    try {
      const res = await fetch(`/api/v1/webhooks/${endpoint.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || data.message || "Ping failed.");
      }
      success(`Test event delivered! HTTP ${data.data?.statusCode || 200}`);
      fetchEndpoints();
    } catch (err: any) {
      error(err.message || "Test ping failed.");
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteEndpoint = async (endpointId: string) => {
    try {
      const res = await fetch(`/api/v1/webhooks/${endpointId}?userId=${encodeURIComponent(userId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Delete failed.");
      }
      setEndpoints((prev) => prev.filter((e) => e.id !== endpointId));
      success("Webhook deleted.");
    } catch (err: any) {
      error(err.message || "Failed to delete webhook.");
    }
  };

  const handleCopySecret = (endpoint: WebhookEndpoint) => {
    navigator.clipboard.writeText(endpoint.secret);
    setCopiedSecretId(endpoint.id);
    setTimeout(() => setCopiedSecretId(null), 2000);
    success("Webhook HMAC secret copied to clipboard.");
  };

  const toggleEventSelection = (ev: WebhookEventType) => {
    setSelectedEvents((prev) =>
      prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]
    );
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()} className="max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
      <div className="p-6 border-b border-border bg-gradient-to-r from-background via-secondary/20 to-background">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  Live Webhooks & Instant Alerts
                  <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                    v2.0
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Receive instant notifications on Discord, Slack, or your custom API when price drops or content drift occur.
                </DialogDescription>
              </div>
            </div>
            {!showAddForm && (
              <Button size="sm" onClick={() => setShowAddForm(true)} className="h-8 text-xs">
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Webhook
              </Button>
            )}
          </div>
        </DialogHeader>
      </div>

      <div className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
        {/* Add Webhook Form */}
        {showAddForm && (
          <form onSubmit={handleCreateWebhook} className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <Radio className="h-4 w-4 text-primary" />
                Configure New Webhook
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowAddForm(false)}
                className="h-6 text-xs text-muted-foreground"
              >
                Cancel
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Friendly Name</label>
                <input
                  type="text"
                  placeholder="e.g., Discord Price Alert Channel"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Destination Format</label>
                <select
                  value={destType}
                  onChange={(e) => setDestType(e.target.value as WebhookDestinationType)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="custom">Custom HTTP Endpoint (Signed HMAC-SHA256)</option>
                  <option value="discord">Discord Webhook (Rich Embed Cards)</option>
                  <option value="slack">Slack Webhook (BlockKit Format)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">Webhook Target URL</label>
              <input
                type="url"
                required
                placeholder="https://discord.com/api/webhooks/... or https://your-domain.com/webhook"
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                maxLength={2048}
                className="w-full px-3 py-1.5 rounded-lg border border-border bg-background font-mono text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {/* Event Subscriptions */}
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1.5">Subscribe to Events</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "price.changed", label: "Price Shifts & Discounts", desc: "Detected e-commerce price drops" },
                  { id: "drift.detected", label: "Major Content Drift", desc: "Volatility score > 10%" },
                  { id: "pages.mutated", label: "Pages Added / Removed", desc: "Sitemap expansions or 404 deletions" },
                  { id: "crawl.completed", label: "Crawl Completed", desc: "Finished snapshot event" },
                ].map((item) => (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition-all ${
                      selectedEvents.includes(item.id as WebhookEventType)
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border/60 bg-background/50 text-muted-foreground"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedEvents.includes(item.id as WebhookEventType)}
                      onChange={() => toggleEventSelection(item.id as WebhookEventType)}
                      className="mt-0.5 h-3.5 w-3.5 rounded accent-primary"
                    />
                    <div>
                      <div className="font-medium text-xs">{item.label}</div>
                      <div className="text-[10px] text-muted-foreground">{item.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" size="sm" loading={saving} className="h-8 text-xs">
                Save Webhook Endpoint
              </Button>
            </div>
          </form>
        )}

        {/* Existing Endpoints List */}
        {loading ? (
          <div className="space-y-2">
            <div className="h-16 rounded-lg bg-secondary/30 animate-pulse" />
            <div className="h-16 rounded-lg bg-secondary/30 animate-pulse" />
          </div>
        ) : endpoints.length === 0 && !showAddForm ? (
          <div className="text-center py-8 rounded-xl border border-dashed border-border/70 p-6 space-y-2">
            <Bell className="h-8 w-8 text-muted-foreground mx-auto" />
            <h4 className="font-semibold text-foreground">No Webhooks Registered</h4>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Add a Discord, Slack, or custom URL to receive automated alerts whenever websites change or drop prices.
            </p>
            <Button size="sm" onClick={() => setShowAddForm(true)} className="mt-2 text-xs">
              <Plus className="h-3.5 w-3.5 mr-1" />
              Configure First Webhook
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {endpoints.map((ep) => (
              <div
                key={ep.id}
                className="p-3.5 rounded-xl border border-border/70 bg-card/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-border transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground text-sm">{ep.name}</span>
                    <Badge variant="outline" className="text-[10px] uppercase font-mono">
                      {ep.type}
                    </Badge>
                    <Badge variant={ep.enabled ? "success" : "secondary"} className="text-[10px]">
                      {ep.enabled ? "Active" : "Paused"}
                    </Badge>
                  </div>
                  <div className="text-[11px] font-mono text-muted-foreground truncate max-w-md">
                    {ep.url}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground pt-1">
                    <span>Events: <strong>{ep.events.join(", ")}</strong></span>
                    <span>•</span>
                    <span>Deliveries: <strong className="text-foreground">{ep.totalDeliveries}</strong></span>
                    {ep.lastStatusCode && (
                      <>
                        <span>•</span>
                        <span className={ep.lastStatusCode < 400 ? "text-emerald-400" : "text-destructive"}>
                          Last HTTP {ep.lastStatusCode}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopySecret(ep)}
                    className="h-7 text-xs"
                    title="Copy HMAC Secret"
                  >
                    {copiedSecretId === ep.id ? (
                      <Check className="h-3 w-3 text-emerald-400 mr-1" />
                    ) : (
                      <Copy className="h-3 w-3 mr-1" />
                    )}
                    Secret
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestPing(ep)}
                    disabled={testingId === ep.id}
                    className="h-7 text-xs border-primary/30 text-primary hover:bg-primary/10"
                  >
                    <Send className={`h-3 w-3 mr-1 ${testingId === ep.id ? "animate-pulse" : ""}`} />
                    {testingId === ep.id ? "Pinging..." : "Test Ping"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteEndpoint(ep.id)}
                    className="h-7 text-xs text-destructive hover:bg-destructive/10 border-destructive/30"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <DialogFooter className="p-4 border-t border-border/60 flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Outbound SSRF Guards & HMAC-SHA256 Signatures active.
        </span>
        <Button variant="outline" size="sm" onClick={onClose} className="h-7 text-xs">
          Close
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

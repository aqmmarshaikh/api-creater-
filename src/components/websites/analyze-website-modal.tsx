"use client";

import React, { useState, useRef } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { Globe, Key, CheckCircle2, Copy, Play, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CrawlProgressEvent } from "@/types/snapshot";
import { CrawlProgressView } from "./crawl-progress-view";
import { PermissionSelector } from "@/components/apis/permission-group";
import { DEFAULT_TEMPORARY_API_PERMISSIONS } from "@/types/permissions";

interface AnalyzeWebsiteModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (snapshot: any) => void;
}

export function AnalyzeWebsiteModal({ open, onClose, onSuccess }: AnalyzeWebsiteModalProps) {
  const { user } = useAuth();
  const { success, error } = useToast();

  const [url, setUrl] = useState("");
  const [generateKey, setGenerateKey] = useState(true);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(DEFAULT_TEMPORARY_API_PERMISSIONS);
  const [maxPages, setMaxPages] = useState(5);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [crawlEvent, setCrawlEvent] = useState<CrawlProgressEvent | null>(null);
  const [createdResult, setCreatedResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const handleCancelCrawl = async () => {
    if (abortControllerRef.current) {
      setCancelling(true);
      abortControllerRef.current.abort();
      if (crawlEvent?.crawlJobId) {
        try {
          await fetch(`/api/websites/crawl/${crawlEvent.crawlJobId}`, { method: "DELETE" });
        } catch {}
      }
      setCancelling(false);
      setLoading(false);
      error("Crawl operation cancelled by user.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    if (generateKey && selectedPermissions.length === 0) {
      error("Please select at least one permission scope for the API key.");
      return;
    }

    setLoading(true);
    setCreatedResult(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const domainName = (url.startsWith("http") ? url : `https://${url}`).replace(/^https?:\/\//, "").split("/")[0];

    // Initial placeholder event
    const initialEvent: CrawlProgressEvent = {
      type: "crawl_progress",
      crawlJobId: "init",
      targetUrl: url.trim(),
      domain: domainName,
      status: "crawling",
      currentStage: "Connecting to target & initiating crawl...",
      stageName: "initializing",
      currentUrl: url.trim(),
      pagesDiscovered: 1,
      pagesQueued: 1,
      pagesProcessed: 0,
      pagesSuccessful: 0,
      pagesFailed: 0,
      overallProgress: 3,
      analysis: {
        seo: { score: null, passedChecks: 0, totalChecks: 0, label: "SEO", isApplicable: true, checksPassed: [], checksFailed: [] },
        headings: { score: null, passedChecks: 0, totalChecks: 0, label: "Headings", isApplicable: true, checksPassed: [], checksFailed: [] },
        content: { score: null, passedChecks: 0, totalChecks: 0, label: "Content", isApplicable: true, checksPassed: [], checksFailed: [] },
        links: { score: null, passedChecks: 0, totalChecks: 0, label: "Links", isApplicable: true, checksPassed: [], checksFailed: [] },
        images: { score: null, passedChecks: 0, totalChecks: 0, label: "Images", isApplicable: false, checksPassed: [], checksFailed: [] },
        metadata: { score: null, passedChecks: 0, totalChecks: 0, label: "Metadata", isApplicable: true, checksPassed: [], checksFailed: [] },
        technical: { score: null, passedChecks: 0, totalChecks: 0, label: "Technical", isApplicable: true, checksPassed: [], checksFailed: [] },
      },
      updatedAt: Date.now(),
    };

    setCrawlEvent(initialEvent);

    try {
      const res = await fetch("/api/websites/crawl?stream=true", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "text/event-stream",
        },
        body: JSON.stringify({
          url: url.trim(),
          userId: user?.uid || "dev_local_user",
          maxPages,
          generateApiKey: generateKey,
          permissions: generateKey ? selectedPermissions : undefined,
          apiName: `${domainName.replace(/^www\./, "")} API`,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errorJson = await res.json().catch(() => null);
        throw new Error(errorJson?.error || `HTTP ${res.status}: Failed to initiate crawl`);
      }

      if (!res.body) {
        throw new Error("No response stream available.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith("data:")) {
            try {
              const eventData: CrawlProgressEvent & { data?: any } = JSON.parse(trimmed.slice(5).trim());
              setCrawlEvent(eventData);

              if (eventData.type === "crawl_completed" && eventData.data) {
                setCreatedResult(eventData.data);
                success("Website crawled and snapshot generated successfully!");
                onSuccess(eventData.data.snapshot);
              } else if (eventData.type === "crawl_failed") {
                throw new Error(eventData.error || "Crawl operation failed.");
              } else if (eventData.type === "crawl_cancelled") {
                error("Crawl operation was cancelled.");
                setLoading(false);
                return;
              }
            } catch (parseErr: any) {
              if (parseErr.message !== "Unexpected end of JSON input") {
                console.warn("[SSE Parse warning]:", parseErr);
              }
            }
          }
        }
      }
    } catch (err: any) {
      if (err.name === "AbortError") {
        error("Crawl request cancelled.");
      } else {
        error(err.message || "Failed to crawl website.");
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  const copySecret = () => {
    if (!createdResult?.rawSecret) return;
    navigator.clipboard.writeText(createdResult.rawSecret);
    setCopied(true);
    success("API Key copied to clipboard!");
    setTimeout(() => setCopied(false), 3000);
  };

  const handleModalClose = () => {
    if (loading) return;
    setUrl("");
    setCreatedResult(null);
    setCrawlEvent(null);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && handleModalClose()}>
      <DialogClose onClick={handleModalClose} />
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          Analyze Public Website
        </DialogTitle>
        <DialogDescription>
          Enter a public website URL to run deep multi-layer crawling, extract verified design tokens, headings, SEO, and create a temporary API.
        </DialogDescription>
      </DialogHeader>

      {!createdResult ? (
        <form onSubmit={handleSubmit} className="space-y-4 my-2">
          {!loading ? (
            <>
              <div>
                <label className="text-xs font-semibold text-foreground mb-1.5 block">
                  Website URL <span className="text-destructive">*</span>
                </label>
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="e.g. https://stripe.com, https://tailwindcss.com, or example.com"
                  disabled={loading}
                  autoFocus
                  maxLength={2048}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">Max Crawl Pages</label>
                  <select
                    value={maxPages}
                    onChange={(e) => setMaxPages(Number(e.target.value))}
                    disabled={loading}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value={1}>1 Page (Root only)</option>
                    <option value={3}>3 Pages (Quick audit)</option>
                    <option value={5}>5 Pages (Standard)</option>
                    <option value={8}>8 Pages (Deep Intelligence)</option>
                    <option value={12}>12 Pages (Comprehensive)</option>
                  </select>
                </div>

                <div className="flex flex-col justify-end pb-1">
                  <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={generateKey}
                      onChange={(e) => setGenerateKey(e.target.checked)}
                      disabled={loading}
                      className="rounded border-border"
                    />
                    <span>Generate Temporary API Key</span>
                  </label>
                </div>
              </div>

              {generateKey && (
                <div className="rounded-lg border border-border/80 bg-secondary/15 p-3.5 space-y-2.5 transition-all">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-semibold text-foreground block">
                        Website Intelligence Permission Scopes
                      </label>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Select which data layers this website-bound API key will be authorized to access.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setSelectedPermissions(DEFAULT_TEMPORARY_API_PERMISSIONS)}
                        className="text-primary hover:underline font-medium"
                      >
                        Select All
                      </button>
                      <span className="text-muted-foreground">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPermissions([])}
                        className="text-muted-foreground hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <PermissionSelector
                    selectedPermissions={selectedPermissions}
                    onChange={setSelectedPermissions}
                    groupIds={["website_data", "ai_qna"]}
                    maxHeightClass="max-h-[190px]"
                  />
                </div>
              )}

              <div className="rounded-lg bg-secondary/30 border border-border/60 p-3 text-[11px] text-muted-foreground space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Real-Time Quality & Grounding Security</span>
                </div>
                <p>
                  Zero fake metrics. All progress and category scores are calculated deterministically from observable data. SSRF protections active.
                </p>
              </div>
            </>
          ) : (
            /* LIVE PROGRESS VIEW */
            crawlEvent && (
              <CrawlProgressView
                event={crawlEvent}
                onCancel={handleCancelCrawl}
                cancelling={cancelling}
              />
            )
          )}

          <DialogFooter>
            {!loading && (
              <>
                <Button type="button" variant="outline" onClick={handleModalClose} disabled={loading}>
                  Cancel
                </Button>
                <Button type="submit" loading={loading} disabled={!url.trim()}>
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                  Start Website Analysis
                </Button>
              </>
            )}
          </DialogFooter>
        </form>
      ) : (
        /* COMPLETED STATE */
        <div className="space-y-4 my-2 max-h-[75vh] overflow-y-auto pr-1">
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-center space-y-1">
            <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto" />
            <h3 className="text-sm font-semibold text-foreground">Website Snapshot Ready</h3>
            <p className="text-xs text-muted-foreground">
              Analyzed {createdResult.pageCount} page(s) from {createdResult.snapshot.domain}.
            </p>
          </div>

          {/* FINAL CATEGORY ANALYSIS REPORT */}
          {crawlEvent && (
            <CrawlProgressView event={crawlEvent} />
          )}

          {/* Crawled Pages Summary List */}
          {createdResult.pages && createdResult.pages.length > 0 && (
            <div className="rounded-lg border border-border bg-card/60 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  Crawled Pages ({createdResult.pages.length})
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Status: {createdResult.snapshot.status || "completed"}
                </span>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {createdResult.pages.map((p: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between gap-2 p-1.5 rounded bg-background/50 border border-border/50 text-[11px]">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground truncate">{p.title || p.url}</p>
                      <p className="text-[10px] font-mono text-muted-foreground truncate">{p.url}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="outline" className="text-[9px] uppercase px-1 py-0 h-4">
                        {p.pageType || "page"}
                      </Badge>
                      <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/40 px-1 rounded">
                        {p.httpStatus || 200}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {createdResult.rawSecret ? (
            <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <Key className="h-4 w-4 text-primary" />
                  Your Website Intelligence API Key
                </span>
                <Badge variant="outline" className="text-[10px] font-mono border-primary/40 text-primary">
                  100 req / 3 days
                </Badge>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  value={createdResult.rawSecret}
                  readOnly
                  className="font-mono text-xs bg-background/80 border-primary/50 text-foreground selection:bg-primary/20"
                />
                <Button size="sm" onClick={copySecret} variant={copied ? "default" : "outline"} className="shrink-0">
                  {copied ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-1 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1" />
                      Copy Key
                    </>
                  )}
                </Button>
              </div>
              <p className="text-[11px] text-amber-400 font-medium">
                ⚠️ Save this key now! This raw secret key will not be shown again in plain text.
              </p>
            </div>
          ) : createdResult.warning ? (
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-400 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <span>⚠️ API Key Notice</span>
              </div>
              <p>{createdResult.warning}</p>
            </div>
          ) : null}

          <div className="rounded-lg border border-border/80 p-3 bg-card/40 space-y-1 text-xs">
            <div className="text-muted-foreground">Primary Color: <span className="font-mono text-foreground">{createdResult.snapshot.designTokens?.colors?.primary || "#0f172a"}</span></div>
            <div className="text-muted-foreground">Primary Font: <span className="text-foreground">{createdResult.snapshot.designTokens?.typography?.primaryFont || "Inter, sans-serif"}</span></div>
            <div className="text-muted-foreground">Detected Tech: <span className="text-foreground">{createdResult.snapshot.technologies?.map((t: any) => t.name).join(", ") || "Modern Web"}</span></div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            {createdResult.apiKey?.id && (
              <Link
                href={`/dashboard/apis/${createdResult.apiKey.id}${createdResult.rawSecret ? `?key=${encodeURIComponent(createdResult.rawSecret)}` : ""}`}
                className="w-full sm:w-auto"
              >
                <Button className="w-full">
                  <Play className="h-3.5 w-3.5 mr-1.5" />
                  Test in Playground
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </Link>
            )}
            <Button variant="outline" onClick={handleModalClose}>
              Done
            </Button>
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}

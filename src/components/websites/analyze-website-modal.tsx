"use client";

import React, { useState } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { Globe, Key, CheckCircle2, Copy, Play, ArrowRight, ShieldCheck, Sparkles, Loader2 } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { TerminalLoader } from "@/components/ui/terminal-loader";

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
  const [maxPages, setMaxPages] = useState(5);
  const [loading, setLoading] = useState(false);
  const [progressStep, setProgressStep] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setCreatedResult(null);
    setProgressStep("Connecting to target & crawling pages...");

    try {
      const res = await fetch("/api/websites/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          userId: user?.uid || "dev_local_user",
          maxPages,
          generateApiKey: generateKey,
          apiName: `${new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "")} API`,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to analyze website");
      }

      setProgressStep("Finalizing snapshot & Gemini AI analysis...");
      setCreatedResult(data.data);
      success("Website crawled and snapshot generated successfully!");
      onSuccess(data.data.snapshot);
    } catch (err: any) {
      error(err.message || "Failed to crawl website.");
      setProgressStep(null);
    } finally {
      setLoading(false);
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
    setProgressStep(null);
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
          Enter a public website URL to crawl discoverable pages, extract design tokens, headings, SVGs, SEO, and create a temporary API.
        </DialogDescription>
      </DialogHeader>

      {!createdResult ? (
        <form onSubmit={handleSubmit} className="space-y-4 my-2">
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

          {loading && (
            <div className="rounded-lg bg-black/40 border border-primary/20 p-3 space-y-2 flex flex-col items-center">
              <TerminalLoader
                message={progressStep || "Analyzing website..."}
                title="AI Crawler"
                size="sm"
              />
              <p className="text-[11px] text-muted-foreground text-center">
                Extracting DOM elements, computed styles, color palettes, and queuing Gemini AI analysis.
              </p>
            </div>
          )}

          <div className="rounded-lg bg-secondary/30 border border-border/60 p-3 text-[11px] text-muted-foreground space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>SSRF & Grounding Security</span>
            </div>
            <p>
              Private IP ranges and localhost targets are automatically blocked. Crawler facts serve as the authoritative truth for design tokens.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleModalClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" loading={loading} disabled={!url.trim()}>
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Start Website Analysis
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <div className="space-y-4 my-2">
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-4 text-center space-y-1">
            <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto" />
            <h3 className="text-sm font-semibold text-foreground">Website Snapshot Ready</h3>
            <p className="text-xs text-muted-foreground">
              Analyzed {createdResult.pageCount} page(s) from {createdResult.snapshot.domain}.
            </p>
          </div>

          {/* Crawled Pages Summary List */}
          {createdResult.pages && createdResult.pages.length > 0 && (
            <div className="rounded-lg border border-border bg-card/60 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  Crawled Pages ({createdResult.pages.length})
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Status: {createdResult.snapshot.crawlCoverage?.completionStatus || "completed"}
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
              {(createdResult.warning.toLowerCase().includes("slot") || createdResult.warning.toLowerCase().includes("limit")) && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  You have reached your 5 active API key slots limit. Delete or revoke an old key in the API Keys section to create a new one.
                </p>
              )}
            </div>
          ) : null}

          <div className="rounded-lg border border-border/80 p-3 bg-card/40 space-y-1 text-xs">
            <div className="text-muted-foreground">Primary Color: <span className="font-mono text-foreground">{createdResult.snapshot.designTokens?.colors?.primary || "#0f172a"}</span></div>
            <div className="text-muted-foreground">Primary Font: <span className="text-foreground">{createdResult.snapshot.designTokens?.typography?.primaryFont || "Inter, sans-serif"}</span></div>
            <div className="text-muted-foreground">Detected Tech: <span className="text-foreground">{createdResult.snapshot.technologies?.map((t: any) => t.name).join(", ") || "Modern Web"}</span></div>
          </div>

          <DialogFooter className="gap-2">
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

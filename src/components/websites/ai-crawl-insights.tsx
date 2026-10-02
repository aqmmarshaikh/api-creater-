"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AiCrawlExplanationResult,
  AiExplanationError,
} from "@/types/ai-explanation";
import {
  Sparkles,
  RotateCcw,
  Clock,
  ShieldAlert,
  Compass,
  Briefcase,
  Users,
  Layers,
  Cpu,
  CheckCircle2,
  Copy,
  Check,
} from "lucide-react";

interface AiCrawlInsightsProps {
  snapshotId?: string;
  crawlData?: any;
  domain?: string;
  autoLoad?: boolean;
}

export function AiCrawlInsights({
  snapshotId,
  crawlData,
  domain,
  autoLoad = false,
}: AiCrawlInsightsProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  const [data, setData] = useState<AiCrawlExplanationResult | null>(null);
  const [error, setError] = useState<AiExplanationError | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchExplanation = async () => {
    if (status === "loading") return;

    setStatus("loading");
    setError(null);

    try {
      const payload: any = {};
      if (crawlData) {
        payload.crawlData = crawlData;
      } else if (snapshotId) {
        payload.snapshotId = snapshotId;
      } else {
        throw {
          stage: "PAYLOAD_VALIDATION",
          statusCode: 400,
          type: "MissingIdentifier",
          message: "No snapshot ID or crawl data provided for AI explanation.",
          action: "Select a valid website crawl snapshot.",
        };
      }

      const res = await fetch("/api/ai/crawl-explanation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.success) {
        const errPayload: AiExplanationError = json?.error || {
          stage: "SERVER_AI_ROUTE",
          statusCode: res.status,
          type: "RequestFailed",
          message: `Server returned status ${res.status}`,
          action: "Check server logs or retry.",
        };
        setError(errPayload);
        setStatus("error");
        return;
      }

      setData(json.data);
      setStatus("success");
    } catch (err: any) {
      const errPayload: AiExplanationError = {
        stage: err.stage || "CLIENT_NETWORK",
        statusCode: err.statusCode || 0,
        type: err.type || "NetworkError",
        message: err.message || "Failed to communicate with AI explanation service.",
        action: err.action || "Please check internet connectivity and retry.",
      };
      setError(errPayload);
      setStatus("error");
    }
  };

  useEffect(() => {
    if (autoLoad && snapshotId && status === "idle") {
      fetchExplanation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshotId, autoLoad]);

  const handleCopySummary = () => {
    if (!data) return;
    const textToCopy = `AI Website Summary for ${domain || "Site"}:\n\n${data.summary}\n\nAbout:\n${data.about}\n\nCore Offerings:\n${data.coreOfferings.map(o => `- ${o}`).join("\n")}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 1. IDLE STATE: Clean Invitation Banner
  if (status === "idle") {
    return (
      <Card className="bg-card/60 border-border/80">
        <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>AI Website Intelligence Summary</span>
              <Badge variant="outline" className="font-mono text-[10px] text-primary border-primary/30">
                free/gpt-6-luna
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Synthesize raw crawled pages, headings, and structure into a crystal-clear, professional website summary.
            </p>
          </div>

          <Button
            size="sm"
            onClick={fetchExplanation}
            className="shrink-0 flex items-center gap-2 shadow-md shadow-primary/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Generate AI Summary</span>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // 2. LOADING STATE: Clean Terminal Loader
  if (status === "loading") {
    return (
      <Card className="bg-card/60 border-border/80">
        <CardContent className="p-8 flex flex-col items-center justify-center text-center space-y-3">
          <div className="h-10 w-10 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
            <Clock className="h-5 w-5 text-primary animate-spin" />
          </div>
          <div>
            <div className="font-semibold text-sm text-foreground flex items-center justify-center gap-2">
              <span>AI is summarizing crawl data...</span>
              <Badge variant="outline" className="text-[10px] font-mono text-primary border-primary/30">
                free/gpt-6-luna
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Analyzing discovered pages, headings, and content to produce a comprehensive executive summary.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 3. ERROR STATE: Diagnostic Error (Raw Crawl Data Remains Safe)
  if (status === "error" && error) {
    return (
      <Card className="bg-destructive/10 border-destructive/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <ShieldAlert className="h-4 w-4" />
              <span>AI Summary Failed ({error.stage})</span>
            </div>
            {error.statusCode > 0 && (
              <Badge variant="destructive" className="font-mono text-xs">
                HTTP {error.statusCode}
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs text-foreground font-medium mt-1">
            {error.message}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="bg-background/60 p-3 rounded-lg border border-border/70 space-y-1">
            <span className="text-[10px] text-muted-foreground uppercase font-semibold">Recommended Action:</span>
            <p className="text-foreground">{error.action}</p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-muted-foreground">
              Note: Raw crawler data is completely safe and intact.
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchExplanation}
              className="text-xs flex items-center gap-1.5 h-7"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Retry Summary</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 4. SUCCESS STATE: Rich Structured AI Summary
  if (status === "success" && data) {
    return (
      <div className="space-y-4">
        {/* Main Header & Overview Card */}
        <Card className="bg-card/70 border-border/80 shadow-sm overflow-hidden">
          <CardHeader className="pb-3 border-b border-border/40 bg-secondary/15 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <span>AI WEBSITE INTELLIGENCE SUMMARY</span>
                  <Badge variant="outline" className="font-mono text-[10px] text-primary border-primary/30">
                    {data.model}
                  </Badge>
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Synthesized directly from verified crawl data for {domain || "domain"} ({data.latencyMs}ms).
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopySummary}
                className="h-7 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                title="Copy Summary"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={fetchExplanation}
                className="h-7 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                title="Re-run AI summary"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Refresh</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 p-5 text-xs">
            {/* Executive Summary */}
            <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary uppercase tracking-wide">
                <Compass className="h-3.5 w-3.5" />
                <span>Executive Overview</span>
              </div>
              <p className="text-foreground leading-relaxed font-medium text-xs sm:text-sm">
                {data.summary}
              </p>
            </div>

            {/* About the Business/Organization */}
            {data.about && (
              <div className="p-4 rounded-lg bg-secondary/30 border border-border/70 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Briefcase className="h-3.5 w-3.5 text-primary" />
                  <span>About the Organization & Mission</span>
                </div>
                <p className="text-muted-foreground leading-relaxed text-xs">
                  {data.about}
                </p>
              </div>
            )}

            {/* Core Offerings & Discovered Services */}
            {data.coreOfferings && data.coreOfferings.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Core Offerings & Key Services Discovered ({data.coreOfferings.length})</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {data.coreOfferings.map((offering, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-background/60 border border-border/70 flex items-start gap-2.5"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span className="text-foreground font-medium text-xs">{offering}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Target Audience & Structure Highlights in 2 Columns */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {/* Target Audience */}
              {data.targetAudience && (
                <div className="p-3.5 rounded-lg bg-background/60 border border-border/70 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Users className="h-3.5 w-3.5 text-sky-400" />
                    <span>Target Audience & Use Case</span>
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {data.targetAudience}
                  </p>
                </div>
              )}

              {/* Technical & Contact Profile */}
              {data.technicalProfile && (
                <div className="p-3.5 rounded-lg bg-background/60 border border-border/70 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Cpu className="h-3.5 w-3.5 text-purple-400" />
                    <span>Technical & Platform Profile</span>
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {data.technicalProfile}
                  </p>
                </div>
              )}
            </div>

            {/* Discovered Structure & Key Highlights */}
            {data.structureHighlights && data.structureHighlights.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  <span>Site Structure & Key Highlights</span>
                </div>
                <div className="space-y-1.5">
                  {data.structureHighlights.map((highlight, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-md bg-secondary/25 border border-border/50 text-xs flex items-center gap-2 text-foreground"
                    >
                      <span className="text-primary font-mono text-[10px] uppercase font-bold shrink-0">
                        [#{idx + 1}]
                      </span>
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}

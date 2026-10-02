"use client";

import React, { useState } from "react";
import { CrawlProgressEvent, CategoryScoreDetail } from "@/types/snapshot";
import {
  Globe,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Search,
  Heading,
  Link2,
  Image as ImageIcon,
  Code2,
  Activity,
  Layers,
  StopCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface CrawlProgressViewProps {
  event: CrawlProgressEvent;
  onCancel?: () => void;
  cancelling?: boolean;
}

export function CrawlProgressView({ event, onCancel, cancelling }: CrawlProgressViewProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const toggleCategory = (key: string) => {
    setExpandedCategory((prev) => (prev === key ? null : key));
  };

  const isCompleted = event.status === "completed";
  const isFailed = event.status === "failed";
  const isCancelled = event.status === "cancelled";

  const categories = [
    { key: "seo", title: "SEO", icon: Search, detail: event.analysis?.seo },
    { key: "headings", title: "Headings", icon: Heading, detail: event.analysis?.headings },
    { key: "content", title: "Content", icon: FileText, detail: event.analysis?.content },
    { key: "links", title: "Links", icon: Link2, detail: event.analysis?.links },
    { key: "images", title: "Images", icon: ImageIcon, detail: event.analysis?.images },
    { key: "metadata", title: "Metadata", icon: Code2, detail: event.analysis?.metadata },
    { key: "technical", title: "Technical", icon: Activity, detail: event.analysis?.technical },
  ];

  const getScoreBadge = (detail?: CategoryScoreDetail) => {
    if (!detail || !detail.isApplicable || detail.score === null) {
      return (
        <Badge variant="outline" className="text-[10px] font-mono border-border/80 text-muted-foreground bg-secondary/30">
          N/A
        </Badge>
      );
    }
    const score = detail.score;
    if (score >= 80) {
      return (
        <Badge className="text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          {score}%
        </Badge>
      );
    }
    if (score >= 50) {
      return (
        <Badge className="text-[10px] font-mono bg-amber-500/15 text-amber-400 border border-amber-500/30">
          {score}%
        </Badge>
      );
    }
    return (
      <Badge className="text-[10px] font-mono bg-rose-500/15 text-rose-400 border border-rose-500/30">
        {score}%
      </Badge>
    );
  };

  return (
    <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-4 shadow-lg text-foreground">
      {/* Top Header & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            <span className="font-semibold text-sm truncate max-w-xs">{event.domain}</span>
            <Badge
              variant="outline"
              className={`text-[10px] font-mono uppercase ${
                isCompleted
                  ? "border-emerald-500/40 text-emerald-400 bg-emerald-950/20"
                  : isFailed
                  ? "border-rose-500/40 text-rose-400 bg-rose-950/20"
                  : isCancelled
                  ? "border-amber-500/40 text-amber-400 bg-amber-950/20"
                  : "border-primary/40 text-primary bg-primary/10 animate-pulse"
              }`}
            >
              {isCompleted ? "Crawl Completed" : isFailed ? "Crawl Failed" : isCancelled ? "Cancelled" : "Crawling Live"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground truncate">{event.targetUrl}</p>
        </div>

        {/* Cancel Button if running */}
        {!isCompleted && !isFailed && !isCancelled && onCancel && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={cancelling}
            className="h-8 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/20 border-rose-500/30 shrink-0"
          >
            {cancelling ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Stopping...
              </>
            ) : (
              <>
                <StopCircle className="h-3.5 w-3.5 mr-1.5" />
                Cancel Crawl
              </>
            )}
          </Button>
        )}
      </div>

      {/* OVERALL CRAWL PROGRESS BAR */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-foreground flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-primary" />
            Overall Crawl Progress
          </span>
          <span className="font-mono font-bold text-foreground">{event.overallProgress}%</span>
        </div>

        {/* Progress Bar Container */}
        <div
          className="w-full h-2 rounded-full bg-secondary/80 overflow-hidden relative"
          role="progressbar"
          aria-valuenow={event.overallProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Website crawl progress: ${event.overallProgress} percent`}
        >
          <div
            className={`h-full transition-all duration-300 ease-out rounded-full ${
              isCompleted
                ? "bg-emerald-500"
                : isFailed
                ? "bg-rose-500"
                : isCancelled
                ? "bg-amber-500"
                : "bg-primary"
            }`}
            style={{ width: `${Math.min(100, Math.max(2, event.overallProgress))}%` }}
          />
        </div>

        {/* Page Metrics */}
        <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
          <span>
            Pages: <strong className="text-foreground">{event.pagesProcessed}</strong> analyzed
            {event.pagesQueued > 0 && ` (${event.pagesQueued} in queue)`}
          </span>
          <span>
            Success: <strong className="text-emerald-400">{event.pagesSuccessful}</strong>
            {event.pagesFailed > 0 && (
              <span className="text-rose-400 ml-2">
                Failed: <strong>{event.pagesFailed}</strong>
              </span>
            )}
          </span>
        </div>
      </div>

      {/* CURRENT STAGE INDICATOR */}
      <div className="rounded-lg bg-secondary/30 border border-border/60 p-2.5 space-y-1">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {!isCompleted && !isFailed && !isCancelled ? (
              <Loader2 className="h-3.5 w-3.5 text-primary animate-spin shrink-0" />
            ) : isCompleted ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            ) : isCancelled ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            )}
            <span className="font-semibold text-foreground text-xs truncate">{event.currentStage}</span>
          </div>

          <Badge
            variant="outline"
            className={`text-[9px] font-mono shrink-0 uppercase ${
              event.engineStats?.currentEngine === "hybrid_browser"
                ? "border-violet-500/40 text-violet-400 bg-violet-950/20"
                : "border-border text-muted-foreground bg-secondary/40"
            }`}
          >
            {event.engineStats?.currentEngine === "hybrid_browser" ? "Hybrid Browser" : "Fast Static"}
          </Badge>
        </div>

        {event.currentUrl && !isCompleted && (
          <p className="text-[11px] font-mono text-muted-foreground truncate pl-5.5">{event.currentUrl}</p>
        )}
      </div>

      {/* CRAWL ENGINE STATS BREAKDOWN (On completion or live) */}
      {event.engineStats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] p-2.5 rounded-lg bg-secondary/20 border border-border/50">
          <div>
            <span className="text-muted-foreground block text-[10px] uppercase font-mono">Static Engine</span>
            <span className="font-semibold text-foreground">{event.engineStats.staticPages} page(s)</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[10px] uppercase font-mono">Browser Engine</span>
            <span className="font-semibold text-foreground">{event.engineStats.browserRenderedPages} page(s)</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[10px] uppercase font-mono">Network JSON</span>
            <span className="font-semibold text-foreground">{event.engineStats.networkResponsesCaptured} captured</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[10px] uppercase font-mono">Lazy Content</span>
            <span className={`font-semibold ${event.engineStats.lazyContentDetected ? "text-emerald-400" : "text-muted-foreground"}`}>
              {event.engineStats.lazyContentDetected ? "Detected" : "None"}
            </span>
          </div>
        </div>
      )}

      {/* CATEGORY-WISE COMPLETION & QUALITY REPORT */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <span>{isCompleted ? "CRAWL ANALYSIS REPORT" : "LIVE CATEGORY ANALYSIS"}</span>
          </div>
          <span className="text-[10px] text-muted-foreground">Click a category for verified checks</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {categories.map(({ key, title, icon: Icon, detail }) => {
            const isExpanded = expandedCategory === key;
            return (
              <div
                key={key}
                onClick={() => toggleCategory(key)}
                className={`rounded-lg border transition-all cursor-pointer p-2.5 text-xs ${
                  isExpanded
                    ? "bg-secondary/40 border-primary/40 shadow-sm"
                    : "bg-secondary/20 border-border/70 hover:bg-secondary/30 hover:border-border"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="font-medium text-foreground truncate">{title}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {getScoreBadge(detail)}
                    {isExpanded ? (
                      <ChevronUp className="h-3 w-3 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-3 w-3 text-muted-foreground" />
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-muted-foreground mt-1 truncate">
                  {detail?.summaryNote || "Analyzing page data..."}
                </div>

                {/* Expandable Breakdown Checklist */}
                {isExpanded && detail && (
                  <div className="mt-2.5 pt-2 border-t border-border/60 space-y-1.5 text-[11px]">
                    <div className="font-semibold text-foreground text-[10px] uppercase tracking-wider text-muted-foreground">
                      Deterministic Checks ({detail.passedChecks}/{detail.totalChecks})
                    </div>
                    {detail.checksPassed.map((chk, idx) => (
                      <div key={`p-${idx}`} className="flex items-start gap-1.5 text-emerald-400">
                        <CheckCircle2 className="h-3 w-3 shrink-0 mt-0.5" />
                        <span>{chk}</span>
                      </div>
                    ))}
                    {detail.checksFailed.map((chk, idx) => (
                      <div key={`f-${idx}`} className="flex items-start gap-1.5 text-amber-400/90">
                        <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                        <span>{chk}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/context/auth-context";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { SnapshotDiffReport } from "@/types/snapshot-diff";
import {
  GitCompare,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Layers,
  Globe,
  Clock,
  RefreshCw,
  PlusCircle,
  MinusCircle,
  FileText,
  DollarSign,
  Palette,
  Cpu,
  Search,
  Filter,
  Check,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils/time";
import { Progress } from "@/components/ui/progress";

const DIFF_PIPELINE_STAGES = [
  {
    step: 1,
    title: "Parallel Snapshot & Pages Extraction",
    description: "Fetching baseline & target snapshot pages (up to 500 pages) concurrently",
    icon: Layers,
  },
  {
    step: 2,
    title: "Path & Heading Structure Diffing",
    description: "Aligning normalized URL paths and analyzing DOM H1-H6 hierarchy modifications",
    icon: GitCompare,
  },
  {
    step: 3,
    title: "Pricing Movements & Content Delta",
    description: "Detecting price shifts across currencies and computing exact word-level deltas",
    icon: DollarSign,
  },
  {
    step: 4,
    title: "Design Tokens & SEO Drift Audit",
    description: "Evaluating primary color shifts, typography changes, and title/description deltas",
    icon: Palette,
  },
  {
    step: 5,
    title: "Volatility Scoring & Executive Brief",
    description: "Calculating mathematical drift ratio and synthesizing deep intelligence insights",
    icon: Sparkles,
  },
];

function DiffDepartmentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialSnapshotId = searchParams.get("snapshotId");
  const { user } = useAuth();
  const { success, error } = useToast();

  const [snapshots, setSnapshots] = useState<WebsiteSnapshotRecord[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(true);

  const [oldSnapshotId, setOldSnapshotId] = useState<string>("");
  const [newSnapshotId, setNewSnapshotId] = useState<string>("");
  const [comparing, setComparing] = useState(false);
  const [report, setReport] = useState<SnapshotDiffReport | null>(null);

  // Loading bar and multi-stage progress tracker state
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [currentStageIndex, setCurrentStageIndex] = useState<number>(0);
  const [estimatedSeconds, setEstimatedSeconds] = useState<number>(1.8);

  // Tab & Filter states for comprehensive multi-dimensional data
  const [activeTab, setActiveTab] = useState<"pages" | "pricing" | "tech" | "design_seo">("pages");
  const [pageFilter, setPageFilter] = useState<"ALL" | "MODIFIED" | "ADDED" | "REMOVED" | "UNCHANGED">("ALL");

  // Load user snapshots
  useEffect(() => {
    if (!user?.uid) return;
    setLoadingSnapshots(true);
    const unsubscribe = SnapshotDataService.subscribeUserSnapshots(
      user.uid,
      (list) => {
        setSnapshots(list);
        setLoadingSnapshots(false);

        if (list.length >= 2) {
          if (initialSnapshotId) {
            const current = list.find((s) => s.id === initialSnapshotId);
            // Try to find another snapshot of the same domain
            const sameDomainOther = list.find((s) => s.domain === current?.domain && s.id !== initialSnapshotId);
            const other = sameDomainOther || list.find((s) => s.id !== initialSnapshotId) || list[1];

            setNewSnapshotId(initialSnapshotId);
            setOldSnapshotId(other.id);
          } else {
            setNewSnapshotId(list[0].id);
            setOldSnapshotId(list[1].id);
          }
        } else if (list.length === 1) {
          setNewSnapshotId(list[0].id);
          setOldSnapshotId(list[0].id);
        }
      },
      (err) => {
        console.warn("[DiffDepartment] Snapshots load notice:", err);
        setLoadingSnapshots(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid, initialSnapshotId]);

  // Explicit comparison trigger on button click ONLY (no auto-triggering on page load)
  const handleRunComparison = async (oldId = oldSnapshotId, newId = newSnapshotId) => {
    if (!oldId || !newId) {
      error("Please select two website snapshots to compare.");
      return;
    }

    if (oldId === newId) {
      error("Please select two distinct snapshots to compare.");
      return;
    }

    setComparing(true);
    setProgressPercent(12);
    setCurrentStageIndex(0);
    setEstimatedSeconds(1.8);

    let currentProgress = 12;
    const progressTimer = setInterval(() => {
      currentProgress += Math.floor(Math.random() * 8) + 5;
      if (currentProgress > 94) {
        currentProgress = 94; // Hold near finish until server completes
      }
      setProgressPercent(currentProgress);

      if (currentProgress < 25) {
        setCurrentStageIndex(0);
        setEstimatedSeconds(1.5);
      } else if (currentProgress < 50) {
        setCurrentStageIndex(1);
        setEstimatedSeconds(1.1);
      } else if (currentProgress < 72) {
        setCurrentStageIndex(2);
        setEstimatedSeconds(0.7);
      } else if (currentProgress < 88) {
        setCurrentStageIndex(3);
        setEstimatedSeconds(0.4);
      } else {
        setCurrentStageIndex(4);
        setEstimatedSeconds(0.1);
      }
    }, 110);

    try {
      const res = await fetch("/api/v1/snapshots/diff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldSnapshotId: oldId,
          newSnapshotId: newId,
          generateAiSummary: true,
        }),
      });

      clearInterval(progressTimer);

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to compare versions.");
      }

      // Smooth finish
      setProgressPercent(100);
      setCurrentStageIndex(4);
      setEstimatedSeconds(0);

      await new Promise((r) => setTimeout(r, 320));

      setReport(data.data);
      success("100% Comprehensive Snapshot Comparison completed!");
    } catch (err: any) {
      clearInterval(progressTimer);
      error(err.message || "Failed to calculate version difference.");
    } finally {
      clearInterval(progressTimer);
      setComparing(false);
    }
  };

  const oldSnap = snapshots.find((s) => s.id === oldSnapshotId);
  const newSnap = snapshots.find((s) => s.id === newSnapshotId);

  // Filtered page diffs
  const filteredPageDiffs = report?.pageDiffs.filter((p) => {
    if (pageFilter === "ALL") return true;
    return p.status === pageFilter;
  }) || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Version Diff & Drift Tracker"
        description="100% full-spectrum comparison across all crawled pages, pricing movements, tech stacks, SEO, and visual design tokens."
        action={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => handleRunComparison()}
              disabled={comparing || !oldSnapshotId || !newSnapshotId || oldSnapshotId === newSnapshotId}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${comparing ? "animate-spin" : ""}`} />
              {comparing ? "Comparing 100% of Data..." : "Run Deep Comparison & Diff"}
            </Button>
          </div>
        }
      />

      {loadingSnapshots ? (
        <div className="space-y-4">
          <div className="h-20 rounded-xl bg-secondary/30 animate-pulse" />
          <div className="h-96 rounded-xl bg-secondary/30 animate-pulse" />
        </div>
      ) : snapshots.length < 2 ? (
        <EmptyState
          icon={GitCompare}
          title="At Least 2 Website Snapshots Needed"
          description="To compare versions and detect visual/content drift, crawl a website more than once or crawl two different websites."
          action={
            <Link href="/dashboard/websites">
              <Button>
                <Globe className="h-4 w-4 mr-2" />
                Go to Websites & Crawl
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Dual Snapshot Comparison Selector Card */}
          <Card className="border-border/80 bg-card/60 backdrop-blur-md shadow-md">
            <CardContent className="p-5">
              <div className="grid grid-cols-1 md:grid-cols-7 gap-4 items-center">
                {/* Snapshot A (Base Version) */}
                <div className="md:col-span-3 space-y-1.5">
                  <label htmlFor="old-version-select" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-400" />
                    Base Version (Older Snapshot)
                  </label>
                  <select
                    id="old-version-select"
                    value={oldSnapshotId}
                    onChange={(e) => {
                      setOldSnapshotId(e.target.value);
                      setReport(null);
                    }}
                    className="w-full h-10 rounded-md border border-border bg-secondary/50 px-3 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {snapshots.map((s) => (
                      <option key={`old_${s.id}`} value={s.id} className="bg-popover text-popover-foreground">
                        {s.domain} — {formatRelativeTime(s.createdAt)} ({s.pageCount} pages)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Arrow Connector & Compare Action Trigger */}
                <div className="md:col-span-1 flex items-center justify-center">
                  <div className="h-9 w-9 rounded-full bg-secondary flex items-center justify-center border border-border text-muted-foreground">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </div>

                {/* Snapshot B (Target Version) */}
                <div className="md:col-span-3 space-y-1.5">
                  <label htmlFor="new-version-select" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Target Version (Newer Snapshot)
                  </label>
                  <select
                    id="new-version-select"
                    value={newSnapshotId}
                    onChange={(e) => {
                      setNewSnapshotId(e.target.value);
                      setReport(null);
                    }}
                    className="w-full h-10 rounded-md border border-border bg-secondary/50 px-3 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {snapshots.map((s) => (
                      <option key={`new_${s.id}`} value={s.id} className="bg-popover text-popover-foreground">
                        {s.domain} — {formatRelativeTime(s.createdAt)} ({s.pageCount} pages)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Action Trigger Bar inside the card */}
              <div className="mt-4 pt-4 border-t border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    Comparing <strong>100% of subpages, DOM headings, pricing, technologies & design tokens</strong>
                  </span>
                </div>

                <Button
                  onClick={() => handleRunComparison()}
                  disabled={comparing || !oldSnapshotId || !newSnapshotId || oldSnapshotId === newSnapshotId}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-9 px-5 font-bold"
                >
                  <GitCompare className={`h-3.5 w-3.5 mr-2 ${comparing ? "animate-spin" : ""}`} />
                  {comparing ? "Comparing 100% Data..." : "Compare & Compute Diff"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {comparing ? (
            <Card className="border-indigo-500/40 bg-gradient-to-b from-indigo-950/25 via-card/80 to-card p-6 shadow-2xl relative overflow-hidden backdrop-blur-md">
              {/* Top animated glowing border */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-400 animate-pulse" />

              <div className="space-y-6">
                {/* Header with Title, Status & Estimated Time Countdown */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/50">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-lg bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                        <GitCompare className="h-4 w-4 animate-spin" />
                      </div>
                      <h3 className="font-bold text-base text-foreground">
                        Computing Deep Version Diff & Drift Analysis
                      </h3>
                      <Badge className="bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-[10px] font-mono uppercase tracking-wider">
                        High Speed Engine
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Cross-analyzing baseline <strong>{oldSnap?.domain}</strong> ({oldSnap?.pageCount} pages) against target <strong>{newSnap?.domain}</strong> ({newSnap?.pageCount} pages)
                    </p>
                  </div>

                  <div className="flex items-center gap-4 bg-secondary/40 px-3.5 py-1.5 rounded-lg border border-border/60 self-start sm:self-auto">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold block">
                        Estimated Time
                      </span>
                      <span className="font-mono text-xs font-bold text-foreground">
                        {estimatedSeconds > 0 ? `~${estimatedSeconds.toFixed(1)}s remaining` : "Completing..."}
                      </span>
                    </div>
                    <div className="h-7 w-px bg-border/60" />
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold block">
                        Progress
                      </span>
                      <span className="font-mono text-xs font-bold text-indigo-400">
                        {progressPercent}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Animated Glowing Progress Bar */}
                <div className="space-y-2.5 bg-secondary/20 p-4 rounded-xl border border-border/50">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-400 animate-pulse" />
                      Current Phase: <span className="text-indigo-300 font-bold">{DIFF_PIPELINE_STAGES[currentStageIndex]?.title}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground bg-secondary/60 px-2 py-0.5 rounded border border-border/40">
                      Stage {currentStageIndex + 1} of 5
                    </span>
                  </div>

                  <div className="relative">
                    <Progress
                      value={progressPercent}
                      className="h-3.5 bg-secondary/80 border border-border/70 rounded-full"
                      indicatorClassName="bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-400 transition-all duration-200"
                    />
                  </div>

                  <p className="text-[11px] text-muted-foreground italic">
                    {DIFF_PIPELINE_STAGES[currentStageIndex]?.description}
                  </p>
                </div>

                {/* 5-Stage Live Pipeline Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 pt-1">
                  {DIFF_PIPELINE_STAGES.map((stg, idx) => {
                    const isCompleted = idx < currentStageIndex;
                    const isCurrent = idx === currentStageIndex;
                    const Icon = stg.icon;

                    return (
                      <div
                        key={stg.step}
                        className={`p-3 rounded-lg border transition-all text-left flex flex-col justify-between ${
                          isCompleted
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                            : isCurrent
                            ? "bg-indigo-500/15 border-indigo-500/50 text-indigo-300 shadow-sm shadow-indigo-500/15"
                            : "bg-secondary/30 border-border/40 text-muted-foreground opacity-60"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Icon className={`h-4 w-4 ${isCurrent ? "animate-bounce text-indigo-400" : ""}`} />
                          {isCompleted ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : isCurrent ? (
                            <div className="h-2 w-2 rounded-full bg-indigo-400 animate-ping" />
                          ) : (
                            <span className="text-[10px] font-mono text-muted-foreground">#{stg.step}</span>
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-semibold line-clamp-1">{stg.title}</div>
                          <span className="text-[10px] text-muted-foreground mt-0.5 block">
                            {isCompleted ? "Completed" : isCurrent ? "Processing..." : "Queued"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          ) : !report ? (
            <Card className="border-border/60 p-12 text-center bg-secondary/10">
              <div className="h-12 w-12 rounded-xl bg-indigo-500/10 mx-auto flex items-center justify-center text-indigo-400 mb-3 border border-indigo-500/20">
                <GitCompare className="h-6 w-6" />
              </div>
              <h4 className="text-sm font-bold text-foreground">Ready for Deep Comparison</h4>
              <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                Select your two snapshots above and click <strong>&ldquo;Compare & Compute Diff&rdquo;</strong> to inspect all page changes, price fluctuations, and tech stack mutations.
              </p>
              <Button
                onClick={() => handleRunComparison()}
                disabled={!oldSnapshotId || !newSnapshotId || oldSnapshotId === newSnapshotId}
                className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
              >
                <GitCompare className="h-3.5 w-3.5 mr-2" />
                Start Comparison
              </Button>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Volatility & Top Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Card className="border-border/80">
                  <CardHeader className="p-4 pb-1">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                      Volatility Score
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-foreground font-mono">
                        {report.metrics.volatilityScorePct}%
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] uppercase font-bold ${
                          report.metrics.volatilityScorePct > 40
                            ? "border-red-500/40 text-red-400 bg-red-500/10"
                            : report.metrics.volatilityScorePct > 15
                            ? "border-amber-500/40 text-amber-400 bg-amber-500/10"
                            : "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                        }`}
                      >
                        {report.metrics.volatilityScorePct > 40
                          ? "High Drift"
                          : report.metrics.volatilityScorePct > 15
                          ? "Moderate Drift"
                          : "Minimal Drift"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/80">
                  <CardHeader className="p-4 pb-1">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                      Pages Added
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-1">
                    <div className="text-2xl font-black text-emerald-400 font-mono flex items-center gap-1.5">
                      <PlusCircle className="h-5 w-5" />
                      +{report.metrics.pagesAdded}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/80">
                  <CardHeader className="p-4 pb-1">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                      Pages Modified
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-1">
                    <div className="text-2xl font-black text-blue-400 font-mono flex items-center gap-1.5">
                      <RefreshCw className="h-5 w-5" />
                      {report.metrics.pagesModified}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/80">
                  <CardHeader className="p-4 pb-1">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                      Price Shifts
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-1">
                    <div className="text-2xl font-black text-purple-400 font-mono flex items-center gap-1.5">
                      <DollarSign className="h-5 w-5" />
                      {report.metrics.priceChangesDetectedCount}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/80">
                  <CardHeader className="p-4 pb-1">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                      Total Word Delta
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-1">
                    <div className="text-2xl font-black font-mono flex items-center gap-1.5 text-foreground">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                      {report.metrics.totalWordDelta > 0 ? `+${report.metrics.totalWordDelta}` : report.metrics.totalWordDelta}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* AI Drift Summary Banner */}
              {(report.executiveSummary || report.aiInsights) && (
                <Card className="border-indigo-500/30 bg-gradient-to-r from-indigo-950/20 via-background to-background">
                  <CardHeader className="p-4 border-b border-border/60">
                    <CardTitle className="text-sm font-bold flex items-center gap-2 text-indigo-400">
                      <Sparkles className="h-4 w-4" />
                      AI Executive Drift Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 text-xs text-foreground/90 leading-relaxed font-sans space-y-2">
                    <p>{report.executiveSummary}</p>
                    {report.aiInsights && (
                      <p className="text-indigo-300/90 font-medium">{report.aiInsights}</p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Multi-Dimensional Navigation Tabs */}
              <div className="border-b border-border flex items-center gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab("pages")}
                  className={`pb-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                    activeTab === "pages"
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  All Pages ({report.pageDiffs.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("pricing")}
                  className={`pb-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                    activeTab === "pricing"
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <DollarSign className="h-3.5 w-3.5" />
                  Pricing Movements ({report.metrics.priceChangesDetectedCount})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("tech")}
                  className={`pb-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                    activeTab === "tech"
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Cpu className="h-3.5 w-3.5" />
                  Tech Stack Shifts ({report.techDiff.added.length + report.techDiff.removed.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("design_seo")}
                  className={`pb-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                    activeTab === "design_seo"
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" />
                  Design & SEO Tokens
                </button>
              </div>

              {/* TAB 1: ALL PAGES */}
              {activeTab === "pages" && (
                <div className="space-y-4">
                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                      <Filter className="h-3 w-3" /> Filter:
                    </span>
                    {(
                      [
                        { id: "ALL", label: `All (${report.pageDiffs.length})` },
                        { id: "MODIFIED", label: `Modified (${report.metrics.pagesModified})` },
                        { id: "ADDED", label: `Added (${report.metrics.pagesAdded})` },
                        { id: "REMOVED", label: `Removed (${report.metrics.pagesRemoved})` },
                        { id: "UNCHANGED", label: `Unchanged (${report.metrics.pagesUnchanged})` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPageFilter(f.id)}
                        className={`text-xs px-2.5 py-1 rounded-md border font-medium transition-colors ${
                          pageFilter === f.id
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-secondary/40 text-muted-foreground border-border hover:text-foreground hover:bg-secondary"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {filteredPageDiffs.length === 0 ? (
                      <div className="p-8 text-center text-xs text-muted-foreground bg-secondary/10 rounded-lg border border-border/50">
                        No pages match the selected filter.
                      </div>
                    ) : (
                      filteredPageDiffs.map((diff, index) => {
                        const statusLower = diff.status.toLowerCase();
                        return (
                          <Card key={index} className="border-border/80 overflow-hidden">
                            <CardHeader className="p-3.5 bg-muted/20 border-b border-border/50 flex flex-row items-center justify-between">
                              <div className="min-w-0 flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] uppercase font-bold ${
                                    diff.status === "ADDED"
                                      ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                                      : diff.status === "REMOVED"
                                      ? "border-destructive/40 text-destructive bg-destructive/10"
                                      : diff.status === "MODIFIED"
                                      ? "border-blue-500/40 text-blue-400 bg-blue-500/10"
                                      : "border-slate-500/30 text-slate-400 bg-slate-500/5"
                                  }`}
                                >
                                  {statusLower}
                                </Badge>
                                <span className="text-xs font-bold text-foreground truncate">
                                  {diff.newTitle || diff.oldTitle || diff.url}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-muted-foreground">
                                {diff.url}
                              </span>
                            </CardHeader>

                            <CardContent className="p-3.5 space-y-2 text-xs">
                              {/* Word Delta */}
                              <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                                <span>Word Count: {diff.wordCountOld ?? "0"} → {diff.wordCountNew ?? "0"}</span>
                                {diff.wordDelta !== undefined && diff.wordDelta !== 0 && (
                                  <span className={`font-mono font-bold ${diff.wordDelta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                    ({diff.wordDelta > 0 ? `+${diff.wordDelta}` : diff.wordDelta} words)
                                  </span>
                                )}
                              </div>

                              {/* Price Changes inside page */}
                              {diff.priceChanges && diff.priceChanges.length > 0 && (
                                <div className="p-2.5 rounded-md bg-purple-500/10 border border-purple-500/20 space-y-1.5">
                                  <span className="font-semibold text-purple-300 flex items-center gap-1.5 text-xs">
                                    <DollarSign className="h-3.5 w-3.5" />
                                    Price Shift Detected ({diff.priceChanges.length})
                                  </span>
                                  {diff.priceChanges.map((pc, pcIdx) => (
                                    <div key={pcIdx} className="font-mono text-xs flex justify-between items-center">
                                      <span className="text-muted-foreground truncate">{pc.itemOrContext || "Product Item"}</span>
                                      <div>
                                        <span className="line-through text-muted-foreground mr-2">
                                          {pc.oldPrice || "N/A"}
                                        </span>
                                        <span className="font-bold text-emerald-400">
                                          {pc.newPrice || "N/A"}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Title Changes */}
                              {diff.titleChanged && (
                                <div className="grid grid-cols-2 gap-2 p-2 rounded bg-secondary/30">
                                  <div>
                                    <span className="text-[10px] text-muted-foreground block font-semibold">PREVIOUS TITLE:</span>
                                    <span className="text-xs line-through opacity-70">{diff.oldTitle || "None"}</span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-emerald-400 block font-semibold">NEW TITLE:</span>
                                    <span className="text-xs font-semibold">{diff.newTitle || "None"}</span>
                                  </div>
                                </div>
                              )}

                              {/* Headings Diff */}
                              {diff.headingsDiff && diff.headingsDiff.filter((h) => h.status !== "UNCHANGED").length > 0 && (
                                <div className="space-y-1 pt-1">
                                  <span className="text-[10px] text-muted-foreground font-semibold">HEADING STRUCTURE SHIFTS:</span>
                                  <div className="flex flex-wrap gap-1">
                                    {diff.headingsDiff.filter((h) => h.status !== "UNCHANGED").slice(0, 4).map((h, i) => (
                                      <Badge
                                        key={i}
                                        variant="outline"
                                        className={`text-[10px] ${
                                          h.status === "ADDED"
                                            ? "border-emerald-500/30 text-emerald-400"
                                            : "border-red-500/30 text-red-400 line-through"
                                        }`}
                                      >
                                        H{h.level}: {h.text}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: PRICING SHIFTS */}
              {activeTab === "pricing" && (
                <div className="space-y-3">
                  {report.metrics.priceChangesDetectedCount === 0 ? (
                    <Card className="border-border/60 p-8 text-center bg-secondary/10">
                      <DollarSign className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <h4 className="text-sm font-semibold text-foreground">Zero Price Fluctuations Detected</h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        Pricing structures between these two snapshots remain 100% identical.
                      </p>
                    </Card>
                  ) : (
                    report.pageDiffs
                      .filter((p) => p.priceChanges && p.priceChanges.length > 0)
                      .map((p, idx) => (
                        <Card key={idx} className="border-border/80">
                          <CardHeader className="p-3.5 bg-muted/20 border-b border-border/40">
                            <CardTitle className="text-xs font-bold text-foreground">
                              {p.newTitle || p.url}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-3.5 space-y-2">
                            {p.priceChanges?.map((pc, pcIdx) => (
                              <div key={pcIdx} className="p-3 rounded-lg bg-secondary/40 flex items-center justify-between font-mono text-xs">
                                <div>
                                  <span className="font-semibold text-foreground">{pc.itemOrContext || "Detected Item"}</span>
                                  <span className="text-[11px] text-muted-foreground block font-sans">
                                    Detected on {p.url}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className="line-through text-muted-foreground mr-3">{pc.oldPrice}</span>
                                  <span className="font-bold text-emerald-400 text-sm">{pc.newPrice}</span>
                                </div>
                              </div>
                            ))}
                          </CardContent>
                        </Card>
                      ))
                  )}
                </div>
              )}

              {/* TAB 3: TECH STACK SHIFTS */}
              {activeTab === "tech" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="border-border/80">
                    <CardHeader className="p-4 border-b border-border/50">
                      <CardTitle className="text-xs font-bold text-emerald-400 flex items-center gap-2">
                        <PlusCircle className="h-4 w-4" />
                        Added Technologies ({report.techDiff.added.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 space-y-2">
                      {report.techDiff.added.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No new technologies introduced.</p>
                      ) : (
                        report.techDiff.added.map((t, i) => (
                          <div key={i} className="flex justify-between items-center p-2 rounded bg-emerald-500/10 border border-emerald-500/20 text-xs">
                            <span className="font-bold text-foreground">{t.name}</span>
                            <Badge variant="outline" className="text-[10px] text-emerald-400">
                              {t.category || "Library"}
                            </Badge>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>

                  <Card className="border-border/80">
                    <CardHeader className="p-4 border-b border-border/50">
                      <CardTitle className="text-xs font-bold text-destructive flex items-center gap-2">
                        <MinusCircle className="h-4 w-4" />
                        Removed Technologies ({report.techDiff.removed.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 space-y-2">
                      {report.techDiff.removed.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No technologies removed.</p>
                      ) : (
                        report.techDiff.removed.map((t, i) => (
                          <div key={i} className="flex justify-between items-center p-2 rounded bg-destructive/10 border border-destructive/20 text-xs">
                            <span className="font-bold text-foreground">{t.name}</span>
                            <Badge variant="outline" className="text-[10px] text-destructive">
                              {t.category || "Library"}
                            </Badge>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* TAB 4: DESIGN & SEO TOKENS */}
              {activeTab === "design_seo" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Design Tokens */}
                  <Card className="border-border/80">
                    <CardHeader className="p-4 border-b border-border/50">
                      <CardTitle className="text-xs font-bold text-primary flex items-center gap-2">
                        <Palette className="h-4 w-4" />
                        Design Tokens & Palette Shifts
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 space-y-3 text-xs">
                      <div>
                        <span className="text-[11px] text-muted-foreground block font-semibold mb-1">
                          PRIMARY BRAND COLOR:
                        </span>
                        <div className="flex items-center gap-3">
                          <div
                            className="h-6 w-6 rounded border border-border"
                            style={{ backgroundColor: report.designDiff.oldPrimary || "#000" }}
                            title="Old Primary"
                          />
                          <span className="line-through opacity-70 font-mono">{report.designDiff.oldPrimary || "N/A"}</span>
                          <ArrowRight className="h-3 w-3 text-muted-foreground" />
                          <div
                            className="h-6 w-6 rounded border border-border"
                            style={{ backgroundColor: report.designDiff.newPrimary || "#000" }}
                            title="New Primary"
                          />
                          <span className="font-bold font-mono text-emerald-400">{report.designDiff.newPrimary || "N/A"}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border/40">
                        <span className="text-[11px] text-muted-foreground block font-semibold mb-1">
                          TYPOGRAPHY:
                        </span>
                        <Badge variant="outline" className="text-xs font-mono">
                          {report.designDiff.typographyChanged ? "Font Family Changed" : "Typography Stable"}
                        </Badge>
                      </div>

                      {report.designDiff.colorsAdded.length > 0 && (
                        <div className="pt-2 border-t border-border/40">
                          <span className="text-[11px] text-muted-foreground block font-semibold mb-1.5">
                            NEW COLORS DISCOVERED IN PALETTE:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {report.designDiff.colorsAdded.map((c, i) => (
                              <div key={i} className="flex items-center gap-1.5 p-1 rounded bg-secondary/50 border border-border text-[11px] font-mono">
                                <div className="h-3.5 w-3.5 rounded-full border" style={{ backgroundColor: c }} />
                                <span>{c}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* SEO Diff */}
                  <Card className="border-border/80">
                    <CardHeader className="p-4 border-b border-border/50">
                      <CardTitle className="text-xs font-bold text-primary flex items-center gap-2">
                        <Globe className="h-4 w-4" />
                        Root SEO & Meta Description
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 space-y-3 text-xs">
                      <div>
                        <span className="text-[10px] text-muted-foreground block font-semibold">ROOT TITLE:</span>
                        <div className="p-2 rounded bg-secondary/30 mt-1 space-y-1">
                          {report.seoDiff.titleChanged ? (
                            <>
                              <p className="line-through text-muted-foreground">{report.seoDiff.oldTitle}</p>
                              <p className="font-semibold text-emerald-400">{report.seoDiff.newTitle}</p>
                            </>
                          ) : (
                            <p className="text-foreground">{report.seoDiff.newTitle || "Stable"}</p>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border/40">
                        <span className="text-[10px] text-muted-foreground block font-semibold">META DESCRIPTION:</span>
                        <div className="p-2 rounded bg-secondary/30 mt-1 space-y-1">
                          {report.seoDiff.descriptionChanged ? (
                            <>
                              <p className="line-through text-muted-foreground">{report.seoDiff.oldDescription}</p>
                              <p className="font-semibold text-emerald-400">{report.seoDiff.newDescription}</p>
                            </>
                          ) : (
                            <p className="text-foreground">{report.seoDiff.newDescription || "Stable"}</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DiffDepartmentPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-xl bg-secondary/30 animate-pulse" />}>
      <DiffDepartmentContent />
    </Suspense>
  );
}

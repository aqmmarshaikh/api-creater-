"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { SnapshotDiffReport, PageDiffItem } from "@/types/snapshot-diff";
import {
  GitCompare,
  ArrowRight,
  PlusCircle,
  MinusCircle,
  FileEdit,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  Cpu,
  Layers,
  Search,
  ExternalLink,
  Copy,
  Check,
} from "lucide-react";

interface SnapshotDiffModalProps {
  open: boolean;
  onClose: () => void;
  snapshots: WebsiteSnapshotRecord[];
  initialOldId?: string;
  initialNewId?: string;
}

export function SnapshotDiffModal({
  open,
  onClose,
  snapshots,
  initialOldId,
  initialNewId,
}: SnapshotDiffModalProps) {
  const [oldId, setOldId] = useState<string>(initialOldId || "");
  const [newId, setNewId] = useState<string>(initialNewId || "");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<SnapshotDiffReport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<"ALL" | "MODIFIED" | "ADDED" | "REMOVED" | "UNCHANGED">("ALL");
  const [copied, setCopied] = useState(false);

  // Auto-select smart defaults if not provided
  useEffect(() => {
    if (snapshots.length >= 2) {
      if (!oldId || !snapshots.some((s) => s.id === oldId)) {
        setOldId(snapshots[1].id);
      }
      if (!newId || !snapshots.some((s) => s.id === newId)) {
        setNewId(snapshots[0].id);
      }
    } else if (snapshots.length === 1) {
      setOldId(snapshots[0].id);
      setNewId(snapshots[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshots, open]);

  const handleRunDiff = async () => {
    if (!oldId || !newId) {
      setErrorMessage("Please select two snapshots to compare.");
      return;
    }
    if (oldId === newId) {
      setErrorMessage("Please select two different snapshot versions to compare.");
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setReport(null);

    try {
      const res = await fetch(`/api/v1/snapshots/diff?oldSnapshotId=${encodeURIComponent(oldId)}&newSnapshotId=${encodeURIComponent(newId)}&ai=true`);
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to generate comparison report.");
      }

      setReport(data.data);
    } catch (err: any) {
      console.error("[SnapshotDiffModal] Error:", err);
      setErrorMessage(err.message || "An unexpected error occurred during diff execution.");
    } finally {
      setLoading(false);
    }
  };

  const copyJson = () => {
    if (!report) return;
    navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredPages = (report?.pageDiffs || []).filter((p) => {
    if (filterTab === "ALL") return true;
    return p.status === filterTab;
  });

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()} className="max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-border bg-gradient-to-r from-background via-secondary/20 to-background">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <GitCompare className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                Cross-Snapshot Automated Diff Engine
                <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary">
                  v2.0 Beta
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Detect content mutations, price drops, added/removed pages, and tech stack drift between crawls.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Selector Controls */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">
              Baseline Snapshot (Old)
            </label>
            <select
              value={oldId}
              onChange={(e) => setOldId(e.target.value)}
              className="w-full text-xs rounded-md border border-border bg-background px-3 py-2 font-mono"
            >
              {snapshots.map((s) => (
                <option key={`old_${s.id}`} value={s.id}>
                  {s.domain} — {new Date(s.createdAt).toLocaleDateString()} ({s.id.substring(0, 10)}...)
                </option>
              ))}
            </select>
          </div>

          <div className="hidden md:flex md:col-span-2 justify-center items-center pb-2 text-muted-foreground">
            <ArrowRight className="h-4 w-4" />
          </div>

          <div className="md:col-span-5 space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">
              Target Snapshot (New / Latest)
            </label>
            <select
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              className="w-full text-xs rounded-md border border-border bg-background px-3 py-2 font-mono"
            >
              {snapshots.map((s) => (
                <option key={`new_${s.id}`} value={s.id}>
                  {s.domain} — {new Date(s.createdAt).toLocaleDateString()} ({s.id.substring(0, 10)}...)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          {errorMessage && (
            <div className="text-xs text-destructive flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {!errorMessage && <div />}

          <Button
            size="sm"
            onClick={handleRunDiff}
            disabled={loading || snapshots.length < 2}
            className="gap-2 shrink-0 font-medium text-xs ml-auto"
          >
            {loading ? (
              <>
                <div className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Computing Diff...
              </>
            ) : (
              <>
                <GitCompare className="h-3.5 w-3.5" />
                Run Automated Diff
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Diff Content Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {!report && !loading && (
          <div className="text-center py-12 space-y-3">
            <div className="h-12 w-12 rounded-full bg-secondary/50 border border-border flex items-center justify-center mx-auto text-muted-foreground">
              <GitCompare className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-foreground">Select Two Snapshot Versions to Compare</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Our automated diff engine analyzes SHA-256 content hashes, layout trees, typography, and price values to uncover exact changes.
            </p>
          </div>
        )}

        {report && (
          <>
            {/* Executive Summary Card */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-foreground">{report.domain}</span>
                  <Badge variant="secondary" className="text-[10px] font-mono">
                    {report.timeDifferenceReadable}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`text-xs font-mono font-bold ${
                      report.metrics.volatilityScorePct > 20
                        ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
                        : "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                    }`}
                  >
                    Volatility: {report.metrics.volatilityScorePct}%
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={copyJson}
                    className="h-7 text-[11px] gap-1 text-muted-foreground"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "JSON"}
                  </Button>
                </div>
              </div>

              <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                {report.executiveSummary}
              </p>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div className="rounded-lg bg-secondary/30 border border-border/50 p-2 text-center">
                  <p className="text-[10px] text-muted-foreground">Pages Added</p>
                  <p className="text-base font-bold text-emerald-400 font-mono">+{report.metrics.pagesAdded}</p>
                </div>
                <div className="rounded-lg bg-secondary/30 border border-border/50 p-2 text-center">
                  <p className="text-[10px] text-muted-foreground">Pages Removed</p>
                  <p className="text-base font-bold text-red-400 font-mono">-{report.metrics.pagesRemoved}</p>
                </div>
                <div className="rounded-lg bg-secondary/30 border border-border/50 p-2 text-center">
                  <p className="text-[10px] text-muted-foreground">Pages Modified</p>
                  <p className="text-base font-bold text-amber-400 font-mono">~{report.metrics.pagesModified}</p>
                </div>
                <div className="rounded-lg bg-secondary/30 border border-border/50 p-2 text-center">
                  <p className="text-[10px] text-muted-foreground">Prices Detected</p>
                  <p className="text-base font-bold text-cyan-400 font-mono">{report.metrics.priceChangesDetectedCount}</p>
                </div>
              </div>

              {/* AI Insights (if generated) */}
              {report.aiInsights && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-primary text-[11px]">
                    <Sparkles className="h-3 w-3" />
                    Gemini AI Strategic Insight
                  </div>
                  <p className="text-muted-foreground whitespace-pre-line text-[11px] leading-relaxed">
                    {report.aiInsights}
                  </p>
                </div>
              )}
            </div>

            {/* Tech Stack & Design Token Drift */}
            {(report.techDiff.added.length > 0 || report.techDiff.removed.length > 0 || report.designDiff.colorsAdded.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Tech Diff */}
                <div className="rounded-lg border border-border bg-card p-3.5 space-y-2">
                  <h4 className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                    <Cpu className="h-3.5 w-3.5 text-primary" />
                    Technology Stack Drift
                  </h4>
                  <div className="space-y-1.5 text-xs">
                    {report.techDiff.added.map((t) => (
                      <div key={t.name} className="flex items-center gap-1.5 text-emerald-400 text-[11px]">
                        <PlusCircle className="h-3 w-3 shrink-0" />
                        <span>Added: <strong>{t.name}</strong> ({t.category})</span>
                      </div>
                    ))}
                    {report.techDiff.removed.map((t) => (
                      <div key={t.name} className="flex items-center gap-1.5 text-red-400 text-[11px]">
                        <MinusCircle className="h-3 w-3 shrink-0" />
                        <span>Removed: <strong>{t.name}</strong> ({t.category})</span>
                      </div>
                    ))}
                    {report.techDiff.added.length === 0 && report.techDiff.removed.length === 0 && (
                      <p className="text-[11px] text-muted-foreground">Tech stack unchanged.</p>
                    )}
                  </div>
                </div>

                {/* Design Diff */}
                <div className="rounded-lg border border-border bg-card p-3.5 space-y-2">
                  <h4 className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                    <Layers className="h-3.5 w-3.5 text-accent" />
                    Design & Palette Changes
                  </h4>
                  <div className="space-y-1.5 text-xs">
                    {report.designDiff.primaryColorChanged && (
                      <p className="text-[11px] text-amber-400">
                        Primary color shifted from <span className="font-mono">{report.designDiff.oldPrimary}</span> to <span className="font-mono">{report.designDiff.newPrimary}</span>
                      </p>
                    )}
                    {report.designDiff.colorsAdded.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-[11px] text-muted-foreground">New Colors:</span>
                        {report.designDiff.colorsAdded.map((c) => (
                          <span key={c} className="h-3.5 w-3.5 rounded-full border border-white/20 inline-block" style={{ backgroundColor: c }} title={c} />
                        ))}
                      </div>
                    )}
                    {!report.designDiff.primaryColorChanged && report.designDiff.colorsAdded.length === 0 && (
                      <p className="text-[11px] text-muted-foreground">Brand palette and typography unchanged.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Filter Tabs for Pages */}
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h4 className="text-xs font-semibold text-foreground">
                  Page-by-Page Breakdown ({filteredPages.length})
                </h4>
                <div className="flex items-center gap-1 text-[11px]">
                  {(["ALL", "MODIFIED", "ADDED", "REMOVED", "UNCHANGED"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setFilterTab(tab)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                        filterTab === tab
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* Page Diff Items */}
              <div className="space-y-2">
                {filteredPages.map((page) => (
                  <div
                    key={page.path}
                    className="rounded-lg border border-border/80 bg-secondary/10 p-3 space-y-2 hover:border-border transition-colors text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 truncate">
                        {page.status === "ADDED" && (
                          <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-[10px] px-1.5 py-0 font-mono">
                            + ADDED
                          </Badge>
                        )}
                        {page.status === "REMOVED" && (
                          <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-[10px] px-1.5 py-0 font-mono">
                            - REMOVED
                          </Badge>
                        )}
                        {page.status === "MODIFIED" && (
                          <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-[10px] px-1.5 py-0 font-mono">
                            ~ MODIFIED
                          </Badge>
                        )}
                        {page.status === "UNCHANGED" && (
                          <Badge variant="outline" className="text-muted-foreground text-[10px] px-1.5 py-0 font-mono">
                            = UNCHANGED
                          </Badge>
                        )}
                        <span className="font-mono text-[11px] font-semibold text-foreground truncate">
                          {page.path}
                        </span>
                      </div>

                      {page.wordDelta !== undefined && page.wordDelta !== 0 && (
                        <span className={`font-mono text-[10px] font-bold shrink-0 ${page.wordDelta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {page.wordDelta > 0 ? `+${page.wordDelta}` : page.wordDelta} words
                        </span>
                      )}
                    </div>

                    {/* Detected Price Movements */}
                    {page.priceChanges && page.priceChanges.length > 0 && (
                      <div className="rounded bg-amber-500/10 border border-amber-500/20 p-2 text-[11px] space-y-1">
                        <div className="font-semibold text-amber-400 flex items-center gap-1">
                          <TrendingUp className="h-3 w-3" />
                          Price Movement Detected:
                        </div>
                        {page.priceChanges.map((pc, idx) => (
                          <p key={idx} className="text-muted-foreground">
                            {pc.itemOrContext}: <span className="line-through text-red-400">{pc.oldPrice}</span> ➔ <strong className="text-emerald-400">{pc.newPrice}</strong>
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Title change */}
                    {page.titleChanged && (
                      <p className="text-[11px] text-muted-foreground">
                        Title changed from &quot;{page.oldTitle}&quot; to &quot;<strong className="text-foreground">{page.newTitle}</strong>&quot;
                      </p>
                    )}

                    {/* Heading changes */}
                    {page.headingsDiff && page.headingsDiff.some((h) => h.status !== "UNCHANGED") && (
                      <div className="space-y-1 pt-1 border-t border-border/40 text-[11px]">
                        <span className="text-muted-foreground font-semibold">Heading updates:</span>
                        {page.headingsDiff
                          .filter((h) => h.status !== "UNCHANGED")
                          .slice(0, 3)
                          .map((h, i) => (
                            <p key={i} className={h.status === "ADDED" ? "text-emerald-400" : "text-red-400"}>
                              {h.status === "ADDED" ? "+" : "-"} H{h.level}: {h.text}
                            </p>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-border bg-card flex justify-end">
        <Button size="sm" variant="outline" onClick={onClose} className="text-xs">
          Close Diff Engine
        </Button>
      </div>
    </Dialog>
  );
}

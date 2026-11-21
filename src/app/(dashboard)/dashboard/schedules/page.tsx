"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/context/auth-context";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { CrawlSchedule, CrawlScheduleFrequency, ScheduleRunExecutionRecord } from "@/types/schedule";
import {
  Clock,
  Play,
  Pause,
  Trash2,
  Plus,
  RefreshCw,
  GitCompare,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Sliders,
  Calendar,
  Activity,
  Globe,
  Settings2,
  Check,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils/time";

function SchedulesDepartmentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialSnapshotId = searchParams.get("snapshotId");
  const { user } = useAuth();
  const { success, error } = useToast();

  const [schedules, setSchedules] = useState<CrawlSchedule[]>([]);
  const [runs, setRuns] = useState<ScheduleRunExecutionRecord[]>([]);
  const [snapshots, setSnapshots] = useState<WebsiteSnapshotRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State for New/Edit Schedule
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<CrawlSchedule | null>(null);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>("");
  const [customUrl, setCustomUrl] = useState<string>("");
  const [frequency, setFrequency] = useState<CrawlScheduleFrequency>("every_24h");
  const [maxPages, setMaxPages] = useState<number>(25);
  const [autoDiff, setAutoDiff] = useState<boolean>(true);
  const [driftThreshold, setDriftThreshold] = useState<number>(15);
  const [saving, setSaving] = useState(false);

  // Per-card action states
  const [runningIds, setRunningIds] = useState<Set<string>>(new Set());
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());
  const [deletingSchedule, setDeletingSchedule] = useState<CrawlSchedule | null>(null);

  // Load snapshots and schedules
  const loadData = React.useCallback(async () => {
    if (!user?.uid) return;
    setLoading(true);

    try {
      // 1. Load user schedules with runs
      const res = await fetch(`/api/v1/schedules?userId=${encodeURIComponent(user.uid)}&includeRuns=true`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setSchedules(data.data);
        if (Array.isArray(data.runs)) {
          setRuns(data.runs);
        }
      }

      // 2. Load user snapshots
      const userSnaps = await SnapshotDataService.listUserSnapshots(user.uid);
      setSnapshots(userSnaps);

      // Auto-open modal if initialSnapshotId is given and schedule not yet exists
      if (initialSnapshotId && userSnaps.length > 0) {
        const snap = userSnaps.find((s) => s.id === initialSnapshotId);
        if (snap) {
          setSelectedSnapshotId(snap.id);
          const existing = (data.data || []).find((s: CrawlSchedule) => s.domain === snap.domain);
          if (existing) {
            setEditingSchedule(existing);
            setFrequency(existing.frequency);
            setMaxPages(existing.maxPages);
            setAutoDiff(existing.autoDiffEnabled);
            setDriftThreshold(existing.driftThreshold);
          } else {
            setEditingSchedule(null);
            setCustomUrl(snap.url || `https://${snap.domain}`);
          }
          setModalOpen(true);
        }
      }
    } catch (err: any) {
      console.warn("[SchedulesDepartment] Load error:", err);
    } finally {
      setLoading(false);
    }
  }, [user?.uid, initialSnapshotId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenCreateModal = (schedule?: CrawlSchedule) => {
    if (schedule) {
      setEditingSchedule(schedule);
      setSelectedSnapshotId("");
      setCustomUrl(schedule.targetUrl);
      setFrequency(schedule.frequency);
      setMaxPages(schedule.maxPages);
      setAutoDiff(schedule.autoDiffEnabled);
      setDriftThreshold(schedule.driftThreshold);
    } else {
      setEditingSchedule(null);
      if (snapshots.length > 0) {
        setSelectedSnapshotId(snapshots[0].id);
        setCustomUrl(snapshots[0].url || `https://${snapshots[0].domain}`);
      } else {
        setSelectedSnapshotId("");
        setCustomUrl("");
      }
      setFrequency("every_24h");
      setMaxPages(25);
      setAutoDiff(true);
      setDriftThreshold(15);
    }
    setModalOpen(true);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;

    let targetUrl = customUrl.trim();
    if (selectedSnapshotId && !editingSchedule) {
      const snap = snapshots.find((s) => s.id === selectedSnapshotId);
      if (snap) {
        targetUrl = snap.url || (snap as any).sourceUrl || (snap.domain.startsWith("http") ? snap.domain : `https://${snap.domain}`);
      }
    }

    if (!targetUrl) {
      error("Please provide or select a valid target website URL.");
      return;
    }

    setSaving(true);

    try {
      if (editingSchedule) {
        // PATCH
        const res = await fetch(`/api/v1/schedules/${editingSchedule.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.uid,
            frequency,
            maxPages,
            autoDiffEnabled: autoDiff,
            driftThreshold,
            status: "active",
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error?.message || "Failed to update schedule.");
        }
        success(`Schedule for ${editingSchedule.domain} updated.`);
      } else {
        // POST
        const res = await fetch("/api/v1/schedules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.uid,
            targetUrl,
            frequency,
            maxPages,
            autoDiffEnabled: autoDiff,
            driftThreshold,
            websiteId: selectedSnapshotId || `site_${Date.now()}`,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error?.message || "Failed to create schedule.");
        }
        success(`Auto-crawl schedule created for ${data.data.domain}!`);
      }

      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      error(err.message || "Failed to save schedule.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (schedule: CrawlSchedule) => {
    if (!user?.uid) return;
    const nextStatus = schedule.status === "active" ? "paused" : "active";
    setTogglingIds((prev) => new Set(prev).add(schedule.id));

    try {
      const res = await fetch(`/api/v1/schedules/${schedule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error?.message || "Toggle failed.");

      setSchedules((prev) =>
        prev.map((s) => (s.id === schedule.id ? { ...s, status: nextStatus } : s))
      );
      success(`Schedule ${nextStatus === "active" ? "resumed" : "paused"}.`);
    } catch (err: any) {
      error(err.message || "Failed to toggle schedule status.");
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(schedule.id);
        return next;
      });
    }
  };

  const handleRunNow = async (schedule: CrawlSchedule) => {
    setRunningIds((prev) => new Set(prev).add(schedule.id));

    try {
      const res = await fetch(`/api/v1/schedules/${schedule.id}/run`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Run failed.");
      }

      success(`Scheduled crawl finished! Processed ${data.data.runRecord.pagesCrawled} pages.`);
      await loadData();
    } catch (err: any) {
      error(err.message || "Manual run failed.");
    } finally {
      setRunningIds((prev) => {
        const next = new Set(prev);
        next.delete(schedule.id);
        return next;
      });
    }
  };

  const handleDeleteSchedule = async () => {
    if (!deletingSchedule || !user?.uid) return;

    try {
      const res = await fetch(`/api/v1/schedules/${deletingSchedule.id}?userId=${encodeURIComponent(user.uid)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to delete schedule.");
      }

      setSchedules((prev) => prev.filter((s) => s.id !== deletingSchedule.id));
      success(`Schedule for ${deletingSchedule.domain} deleted.`);
      setDeletingSchedule(null);
    } catch (err: any) {
      error(err.message || "Failed to delete schedule.");
    }
  };

  const activeCount = schedules.filter((s) => s.status === "active").length;
  const totalRuns = schedules.reduce((acc, s) => acc + (s.totalRunsCount || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auto-Crawl Schedule Department"
        description="Automated recurring web crawlers, drift monitors, and periodic snapshot refreshes with zero manual intervention."
        action={
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => handleOpenCreateModal()}>
              <Plus className="h-4 w-4 mr-2" />
              New Auto-Crawl Schedule
            </Button>
          </div>
        }
      />

      {/* High-Level Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80">
          <CardHeader className="p-4 pb-1">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              Active Schedules
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-foreground font-mono">{activeCount}</span>
              <span className="text-xs text-muted-foreground font-medium">of {schedules.length} total</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardHeader className="p-4 pb-1">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              Crawls Executed
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="text-2xl font-black text-blue-400 font-mono flex items-center gap-1.5">
              <Activity className="h-5 w-5" />
              {totalRuns} Runs
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardHeader className="p-4 pb-1">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              Monitored Domains
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="text-2xl font-black text-emerald-400 font-mono flex items-center gap-1.5">
              <Globe className="h-5 w-5" />
              {schedules.length} Sites
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardHeader className="p-4 pb-1">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              Automated Diffing
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="text-2xl font-black text-purple-400 font-mono flex items-center gap-1.5">
              <GitCompare className="h-5 w-5" />
              Enabled
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Schedules List Area */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-32 rounded-xl bg-secondary/30 animate-pulse" />
          <div className="h-32 rounded-xl bg-secondary/30 animate-pulse" />
        </div>
      ) : schedules.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No Automated Crawl Schedules Configured"
          description="Set up periodic crawls every 6 hours, 12 hours, or daily to track pricing shifts, SEO regressions, and website changes automatically."
          action={
            <Button onClick={() => handleOpenCreateModal()}>
              <Plus className="h-4 w-4 mr-2" />
              Create First Auto-Crawl Schedule
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Configured Crawl Schedules ({schedules.length})
            </h3>
            <span className="text-xs text-muted-foreground">
              Automated cron runner triggers periodically
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schedules.map((schedule) => {
              const isRunning = runningIds.has(schedule.id);
              const isToggling = togglingIds.has(schedule.id);

              return (
                <Card key={schedule.id} className="border-border/80 flex flex-col justify-between hover:border-primary/40 transition-colors">
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-sm font-bold text-foreground truncate">
                            {schedule.domain}
                          </CardTitle>
                          <Badge
                            variant="outline"
                            className={`text-[10px] uppercase font-bold ${
                              schedule.status === "active"
                                ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                                : "border-amber-500/40 text-amber-400 bg-amber-500/10"
                            }`}
                          >
                            {schedule.status}
                          </Badge>
                        </div>
                        <CardDescription className="text-xs text-muted-foreground truncate mt-0.5">
                          {schedule.targetUrl}
                        </CardDescription>
                      </div>

                      <Badge variant="outline" className="text-xs font-mono border-primary/30 text-primary">
                        {schedule.frequency === "every_6h"
                          ? "Every 6 Hours"
                          : schedule.frequency === "every_12h"
                          ? "Every 12 Hours"
                          : schedule.frequency === "weekly"
                          ? "Weekly"
                          : "Daily (24h)"}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="p-4 py-2 space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-secondary/40 border border-border/40">
                      <div>
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Max Depth</span>
                        <span className="font-mono font-bold text-foreground">{schedule.maxPages} Pages</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Auto-Diff</span>
                        <span className="font-semibold text-emerald-400">
                          {schedule.autoDiffEnabled ? `Yes (${schedule.driftThreshold}% alert)` : "Disabled"}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-[11px] text-muted-foreground pt-1">
                      <span>Next Run: {formatRelativeTime(schedule.nextRunAt)}</span>
                      <span>Total Runs: {schedule.totalRunsCount || 0}</span>
                    </div>

                    {schedule.lastErrorMessage && (
                      <div className="p-2 rounded bg-destructive/10 border border-destructive/20 text-[11px] text-destructive flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{schedule.lastErrorMessage}</span>
                      </div>
                    )}
                  </CardContent>

                  <CardFooter className="p-4 pt-2 border-t border-border/40 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleStatus(schedule)}
                        disabled={isToggling}
                        className="h-8 text-xs"
                      >
                        {schedule.status === "active" ? (
                          <>
                            <Pause className="h-3.5 w-3.5 mr-1 text-amber-400" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 mr-1 text-emerald-400" />
                            Resume
                          </>
                        )}
                      </Button>

                      <Button
                        size="sm"
                        onClick={() => handleRunNow(schedule)}
                        disabled={isRunning}
                        className="h-8 text-xs bg-primary/90 hover:bg-primary"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isRunning ? "animate-spin" : ""}`} />
                        {isRunning ? "Crawling..." : "Run Now"}
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenCreateModal(schedule)}
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                        title="Edit schedule parameters"
                      >
                        <Settings2 className="h-4 w-4" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingSchedule(schedule)}
                        className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                        title="Delete schedule"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          {/* Past Execution Runs Log */}
          {runs.length > 0 && (
            <div className="pt-6 space-y-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Recent Automated Run History
              </h3>

              <div className="rounded-xl border border-border/80 overflow-hidden bg-card/60">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/40 border-b border-border text-[11px] uppercase font-semibold text-muted-foreground">
                      <tr>
                        <th className="p-3">Target Domain</th>
                        <th className="p-3">Trigger Type</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Pages Extracted</th>
                        <th className="p-3">Volatility Score</th>
                        <th className="p-3">Executed At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {runs.slice(0, 8).map((run) => (
                        <tr key={run.id} className="hover:bg-muted/20 transition-colors">
                          <td className="p-3 font-semibold text-foreground">{run.domain}</td>
                          <td className="p-3 uppercase font-mono text-[10px] text-muted-foreground">
                            {run.triggeredBy}
                          </td>
                          <td className="p-3">
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${
                                run.status === "success"
                                  ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                                  : "border-destructive/40 text-destructive bg-destructive/10"
                              }`}
                            >
                              {run.status}
                            </Badge>
                          </td>
                          <td className="p-3 font-mono">{run.pagesCrawled} pages</td>
                          <td className="p-3 font-mono font-bold">
                            {typeof run.diffVolatility === "number" ? `${run.diffVolatility}%` : "—"}
                          </td>
                          <td className="p-3 text-muted-foreground">{formatRelativeTime(run.executedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Schedule Modal */}
      <Dialog open={modalOpen} onOpenChange={(open) => !open && setModalOpen(false)} className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                {editingSchedule ? "Edit Auto-Crawl Schedule" : "Automated Recurring Crawl & Drift Tracker"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Periodically re-crawl websites to track price drops, code drift, and new pages.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSaveSchedule} className="space-y-4 py-2">
          {/* Target Website Selection */}
          {!editingSchedule && (
            <div>
              <label htmlFor="target-website-select" className="text-xs font-semibold text-foreground mb-1.5 block">
                Select Website or Enter URL
              </label>
              {snapshots.length > 0 ? (
                <select
                  id="target-website-select"
                  value={selectedSnapshotId}
                  onChange={(e) => {
                    setSelectedSnapshotId(e.target.value);
                    const snap = snapshots.find((s) => s.id === e.target.value);
                    if (snap) setCustomUrl(snap.url || `https://${snap.domain}`);
                  }}
                  className="w-full h-10 rounded-md border border-border bg-secondary/50 px-3 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id} className="bg-popover text-popover-foreground">
                      {s.domain} ({s.pageCount} pages)
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  type="url"
                  placeholder="https://example.com"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  maxLength={2048}
                  required
                  className="h-10 text-xs"
                />
              )}
            </div>
          )}

          {/* Crawl Frequency Selector */}
          <div>
            <label className="text-xs font-semibold text-foreground mb-2 block">
              Crawl Frequency
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: "every_6h", label: "Every 6 Hours" },
                  { id: "every_12h", label: "Every 12 Hours" },
                  { id: "every_24h", label: "Daily (24h)" },
                  { id: "weekly", label: "Weekly" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrequency(opt.id)}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    frequency === opt.id
                      ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary"
                      : "border-border/70 hover:border-border hover:bg-secondary/40 text-muted-foreground"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 mb-1 opacity-70" />
                  <div className="text-xs font-bold leading-tight">{opt.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Crawl Depth Limit */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-semibold text-foreground">Crawl Depth Limit</label>
              <span className="text-xs font-mono font-bold text-primary">{maxPages} Pages</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[10, 25, 50, 100].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setMaxPages(count)}
                  className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                    maxPages === count
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border hover:bg-secondary/40 text-muted-foreground"
                  }`}
                >
                  {count} Pages
                </button>
              ))}
            </div>
          </div>

          {/* Automated Diffing & Volatility Alert Checkbox */}
          <div className="p-3 rounded-lg bg-secondary/30 border border-border/60 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <GitCompare className="h-3.5 w-3.5 text-primary" />
                  Automated Version Diffing
                </label>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Calculate page deltas and price shifts upon every crawl.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoDiff}
                onChange={(e) => setAutoDiff(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
              />
            </div>

            {autoDiff && (
              <div className="space-y-1.5 pt-1 border-t border-border/40">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Alert Volatility Threshold:</span>
                  <span className="font-mono font-bold text-primary">{driftThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="50"
                  step="5"
                  value={driftThreshold}
                  onChange={(e) => setDriftThreshold(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
              {editingSchedule ? "Save Schedule Settings" : "Enable Auto-Crawl"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Delete Schedule Confirmation Dialog */}
      <Dialog open={!!deletingSchedule} onOpenChange={(open) => !open && setDeletingSchedule(null)}>
        <DialogHeader>
          <DialogTitle className="text-destructive flex items-center gap-2">
            <Trash2 className="h-5 w-5" />
            Delete Auto-Crawl Schedule
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to delete the recurring crawl schedule for{" "}
            <strong className="text-foreground">{deletingSchedule?.domain}</strong>?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDeletingSchedule(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDeleteSchedule}>
            Confirm Deletion
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}

export default function SchedulesDepartmentPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-xl bg-secondary/30 animate-pulse" />}>
      <SchedulesDepartmentContent />
    </Suspense>
  );
}

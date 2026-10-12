"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { CrawlSchedule, CrawlScheduleFrequency } from "@/types/schedule";
import {
  Clock,
  Calendar,
  Play,
  Pause,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  GitCompare,
  Layers,
  Sparkles,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils/time";

interface ScheduleCrawlModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: WebsiteSnapshotRecord | null;
  userId: string;
}

export function ScheduleCrawlModal({
  open,
  onClose,
  snapshot,
  userId,
}: ScheduleCrawlModalProps) {
  const { success, error } = useToast();
  const [frequency, setFrequency] = useState<CrawlScheduleFrequency>("every_24h");
  const [maxPages, setMaxPages] = useState<number>(25);
  const [autoDiff, setAutoDiff] = useState<boolean>(true);
  const [driftThreshold, setDriftThreshold] = useState<number>(10);
  const [existingSchedule, setExistingSchedule] = useState<CrawlSchedule | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [runningNow, setRunningNow] = useState<boolean>(false);

  // Fetch existing schedule for this website
  useEffect(() => {
    if (!open || !snapshot || !userId) return;

    let isMounted = true;
    setLoadingSchedule(true);

    fetch(`/api/v1/schedules?userId=${encodeURIComponent(userId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success && Array.isArray(data.data)) {
          const match = data.data.find(
            (s: CrawlSchedule) => s.domain === snapshot.domain || s.targetUrl === snapshot.url
          );
          if (match) {
            setExistingSchedule(match);
            setFrequency(match.frequency);
            setMaxPages(match.maxPages);
            setAutoDiff(match.autoDiffEnabled);
            setDriftThreshold(match.driftThreshold);
          } else {
            setExistingSchedule(null);
          }
        }
      })
      .catch((err) => {
        console.warn("[ScheduleCrawlModal] Fetch error:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingSchedule(false);
      });

    return () => {
      isMounted = false;
    };
  }, [open, snapshot, userId]);

  const handleCreateOrUpdate = async () => {
    if (!snapshot || !userId) return;
    setSaving(true);

    try {
      if (existingSchedule) {
        // Update
        const res = await fetch(`/api/v1/schedules/${existingSchedule.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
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
        setExistingSchedule(data.data);
        success(`Auto-crawl schedule for ${snapshot.domain} updated.`);
      } else {
        const targetUrl =
          snapshot.url ||
          (snapshot as any).sourceUrl ||
          (snapshot.domain.startsWith("http") ? snapshot.domain : `https://${snapshot.domain}`);

        // Create new
        const res = await fetch("/api/v1/schedules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            targetUrl,
            frequency,
            maxPages,
            autoDiffEnabled: autoDiff,
            driftThreshold,
            websiteId: snapshot.websiteId || `site_${snapshot.id}`,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error?.message || "Failed to create schedule.");
        }
        setExistingSchedule(data.data);
        success(`Recurring auto-crawl scheduled for ${snapshot.domain}.`);
      }
      onClose();
    } catch (err: any) {
      error(err.message || "Failed to save schedule.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!existingSchedule || !userId) return;
    setSaving(true);
    const newStatus = existingSchedule.status === "active" ? "paused" : "active";

    try {
      const res = await fetch(`/api/v1/schedules/${existingSchedule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error?.message || "Update failed.");

      setExistingSchedule(data.data);
      success(`Schedule ${newStatus === "active" ? "resumed" : "paused"}.`);
    } catch (err: any) {
      error(err.message || "Toggle failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleRunNow = async () => {
    if (!existingSchedule) return;
    setRunningNow(true);

    try {
      const res = await fetch(`/api/v1/schedules/${existingSchedule.id}/run`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Manual run failed.");
      }
      setExistingSchedule(data.data.schedule);
      success(`Crawl completed! ${data.data.runRecord.pagesCrawled} pages processed.`);
    } catch (err: any) {
      error(err.message || "Failed to run schedule.");
    } finally {
      setRunningNow(false);
    }
  };

  const handleDeleteSchedule = async () => {
    if (!existingSchedule || !userId) return;
    setSaving(true);

    try {
      const res = await fetch(`/api/v1/schedules/${existingSchedule.id}?userId=${encodeURIComponent(userId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error?.message || "Delete failed.");

      setExistingSchedule(null);
      success(`Auto-crawl schedule removed.`);
      onClose();
    } catch (err: any) {
      error(err.message || "Delete failed.");
    } finally {
      setSaving(false);
    }
  };

  if (!snapshot) return null;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()} className="max-w-xl">
      <DialogHeader>
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <Clock className="h-4 w-4" />
          </div>
          <div>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              Automated Recurring Crawl & Drift Tracker
              <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                v2.0
              </Badge>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Periodically re-crawl <strong>{snapshot.domain}</strong> to track content changes, price drops, and code drift.
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="space-y-4 py-2 text-xs">
        {/* Active Schedule Status Banner if already scheduled */}
        {existingSchedule && (
          <div className="p-3 rounded-lg border border-border/70 bg-secondary/30 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground">Schedule Status:</span>
                <Badge
                  variant={existingSchedule.status === "active" ? "success" : "secondary"}
                  className="text-[10px] uppercase font-mono"
                >
                  {existingSchedule.status}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Next crawl:{" "}
                <span className="text-foreground font-mono">
                  {new Date(existingSchedule.nextRunAt).toLocaleString()}
                </span>
                {existingSchedule.lastRunAt && (
                  <> • Last crawl: {formatRelativeTime(existingSchedule.lastRunAt)}</>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={handleToggleStatus}
                disabled={saving}
                className="h-7 text-xs"
              >
                {existingSchedule.status === "active" ? (
                  <>
                    <Pause className="h-3 w-3 mr-1" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 mr-1" /> Resume
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRunNow}
                disabled={runningNow}
                className="h-7 text-xs border-primary/30 text-primary hover:bg-primary/10"
              >
                <RefreshCw className={`h-3 w-3 mr-1 ${runningNow ? "animate-spin" : ""}`} />
                {runningNow ? "Running..." : "Run Now"}
              </Button>
            </div>
          </div>
        )}

        {/* Frequency Selection */}
        <div className="space-y-2">
          <label className="font-medium text-foreground block">Crawl Frequency</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: "every_6h", label: "Every 6 Hours" },
              { id: "every_12h", label: "Every 12 Hours" },
              { id: "every_24h", label: "Daily (24h)" },
              { id: "weekly", label: "Weekly" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFrequency(item.id as CrawlScheduleFrequency)}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  frequency === item.id
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border/60 bg-secondary/20 hover:border-border text-muted-foreground"
                }`}
              >
                <Clock className="h-3.5 w-3.5 mb-1 text-primary" />
                <div className="text-xs">{item.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Max Pages per Crawl */}
        <div className="space-y-1.5">
          <label className="font-medium text-foreground block">
            Crawl Depth Limit: <span className="font-mono text-primary">{maxPages} Pages</span>
          </label>
          <div className="flex gap-2">
            {[10, 25, 50, 100].map((num) => (
              <Button
                key={num}
                type="button"
                variant={maxPages === num ? "default" : "outline"}
                size="sm"
                onClick={() => setMaxPages(num)}
                className="h-7 text-xs flex-1"
              >
                {num} Pages
              </Button>
            ))}
          </div>
        </div>

        {/* Auto-Diff & Drift Notification Settings */}
        <div className="space-y-3 p-3 rounded-lg border border-border/60 bg-secondary/10">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-medium text-foreground flex items-center gap-1.5">
                <GitCompare className="h-3.5 w-3.5 text-indigo-400" />
                Automated Version Diffing
              </span>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Automatically calculate page deltas and price shifts upon every scheduled crawl.
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoDiff}
              onChange={(e) => setAutoDiff(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-primary cursor-pointer"
            />
          </div>

          {autoDiff && (
            <div className="pt-2 border-t border-border/50">
              <div className="flex justify-between items-center mb-1">
                <span className="text-muted-foreground">Alert Volatility Threshold:</span>
                <span className="font-mono text-foreground font-semibold">{driftThreshold}%</span>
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
              <span className="text-[10px] text-muted-foreground">
                Flags a drift alert whenever content or pricing shifts by more than {driftThreshold}%.
              </span>
            </div>
          )}
        </div>
      </div>

      <DialogFooter className="flex items-center justify-between pt-3 border-t border-border/60">
        {existingSchedule ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleDeleteSchedule}
            disabled={saving}
            className="text-destructive hover:bg-destructive/10 border-destructive/30"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Delete Schedule
          </Button>
        ) : (
          <div />
        )}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleCreateOrUpdate} loading={saving}>
            {existingSchedule ? "Save Changes" : "Enable Auto-Crawl"}
          </Button>
        </div>
      </DialogFooter>
    </Dialog>
  );
}

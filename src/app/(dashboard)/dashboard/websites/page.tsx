"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Globe, Plus, Sparkles, Layers, Palette, Type, Code, Key, Trash2, GitCompare, Clock, Bell, Camera, MoreVertical } from "lucide-react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { AnalyzeWebsiteModal } from "@/components/websites/analyze-website-modal";
import { SnapshotDetailModal } from "@/components/websites/snapshot-detail-modal";
import { SnapshotDiffModal } from "@/components/websites/snapshot-diff-modal";
import { ScheduleCrawlModal } from "@/components/websites/schedule-crawl-modal";
import { WebhookConfigModal } from "@/components/websites/webhook-config-modal";
import { VisualPreviewModal } from "@/components/websites/visual-preview-modal";
import { SemanticSearchModal } from "@/components/websites/semantic-search-modal";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { useAuth } from "@/context/auth-context";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { formatRelativeTime } from "@/lib/utils/time";
import Link from "next/link";

export default function WebsitesPage() {
  const { user } = useAuth();
  const { success, error } = useToast();
  const [snapshots, setSnapshots] = useState<WebsiteSnapshotRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  const [selectedSnapshot, setSelectedSnapshot] = useState<WebsiteSnapshotRecord | null>(null);
  const [deletingSnap, setDeletingSnap] = useState<WebsiteSnapshotRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffOldId, setDiffOldId] = useState<string | undefined>(undefined);
  const [diffNewId, setDiffNewId] = useState<string | undefined>(undefined);
  const [schedulingSnapshot, setSchedulingSnapshot] = useState<WebsiteSnapshotRecord | null>(null);
  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [visualSnapshot, setVisualSnapshot] = useState<WebsiteSnapshotRecord | null>(null);
  const [semanticSnapshot, setSemanticSnapshot] = useState<WebsiteSnapshotRecord | null>(null);
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);

  // Close popup menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".snapshot-action-menu-container")) {
        setActiveActionMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Load from server API + Real-time Firestore onSnapshot subscription
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);

    let isMounted = true;

    // 1. Immediate fetch from server endpoint backed by Firebase Admin Firestore
    fetch(`/api/websites?userId=${encodeURIComponent(user.uid)}`)
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.success && Array.isArray(data.data)) {
          setSnapshots(data.data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.warn("[WebsitesPage] Server snapshot fetch notice:", err);
      });

    // 2. Real-time Firestore subscription
    const unsubscribe = SnapshotDataService.subscribeUserSnapshots(
      user.uid,
      (liveSnapshots) => {
        if (isMounted && liveSnapshots.length > 0) {
          setSnapshots(liveSnapshots);
        }
        if (isMounted) setLoading(false);
      },
      (err) => {
        console.warn("[WebsitesPage] Realtime subscription notice:", err);
        if (isMounted) setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [user]);

  const handleSnapshotCreated = (newSnapshot: WebsiteSnapshotRecord) => {
    setSnapshots((prev) => [newSnapshot, ...prev.filter((s) => s.id !== newSnapshot.id)]);
  };

  const confirmDeleteSnapshot = async () => {
    if (!deletingSnap || !user) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/websites?id=${encodeURIComponent(deletingSnap.id)}&userId=${encodeURIComponent(user.uid)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete snapshot.");
      }
      setSnapshots((prev) => prev.filter((s) => s.id !== deletingSnap.id));
      success(`Website snapshot for '${deletingSnap.domain}' has been deleted.`);
      setDeletingSnap(null);
    } catch (err: any) {
      error(err.message || "Failed to delete website snapshot.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website Snapshots & Intelligence"
        description="Public website crawl snapshots, computed design tokens, semantic DOM extraction, and temporary APIs."
        action={
          <div className="flex items-center gap-2">
            {snapshots.length >= 2 && (
              <Button
                variant="outline"
                onClick={() => {
                  setDiffOldId(snapshots[1]?.id);
                  setDiffNewId(snapshots[0]?.id);
                  setDiffOpen(true);
                }}
                className="border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10"
              >
                <GitCompare className="h-4 w-4 mr-2" />
                Compare Versions
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setWebhookModalOpen(true)}
              className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
            >
              <Bell className="h-4 w-4 mr-2" />
              Webhooks & Alerts
            </Button>
            <Button onClick={() => setAnalyzeOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Analyze Website
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-48 rounded-xl bg-secondary/30 animate-pulse" />
          <div className="h-48 rounded-xl bg-secondary/30 animate-pulse" />
        </div>
      ) : snapshots.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="No Website Snapshots Created Yet"
          description="Enter any public website URL to crawl discoverable pages, extract computed design tokens, headings, SVGs, and automatically generate a temporary 100-request Website Intelligence API."
          action={
            <Button onClick={() => setAnalyzeOpen(true)}>
              <Sparkles className="h-4 w-4 mr-2" />
              Analyze Your First Website
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {snapshots.map((snap) => (
            <Card key={snap.id} className="bg-card/60 border-border/80 flex flex-col justify-between hover:border-border transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" />
                      {snap.domain}
                    </CardTitle>
                    <CardDescription className="text-xs line-clamp-1 mt-0.5">
                      {snap.title || snap.url}
                    </CardDescription>
                  </div>
                  <Badge variant={snap.status === "completed" ? "success" : "outline"} className="text-[10px] uppercase font-mono">
                    {snap.status}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pb-3 text-xs">
                {/* Stats row */}
                <div className="grid grid-cols-2 gap-2 bg-secondary/20 p-2.5 rounded-lg border border-border/50">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Layers className="h-3.5 w-3.5" />
                    <span>Pages: <strong className="text-foreground">{snap.pageCount}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Code className="h-3.5 w-3.5" />
                    <span>Assets: <strong className="text-foreground">{snap.assetCount || 0}</strong></span>
                  </div>
                </div>

                {/* Design Tokens & Font */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Palette className="h-3.5 w-3.5" />
                    <span>Primary Color:</span>
                    <span className="inline-flex items-center gap-1 font-mono text-foreground">
                      <span
                        className="h-3 w-3 rounded-full border border-border inline-block"
                        style={{ backgroundColor: snap.designTokens?.colors?.primary || "#000000" }}
                      />
                      {snap.designTokens?.colors?.primary || "#000000"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Type className="h-3.5 w-3.5" />
                    <span>Typography:</span>
                    <span className="text-foreground truncate max-w-[200px]">
                      {snap.designTokens?.typography?.primaryFont || "Inter"}
                    </span>
                  </div>
                </div>

                {/* Tech Badges */}
                {snap.technologies && snap.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {snap.technologies.slice(0, 4).map((tech, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 text-[10px] rounded-md bg-secondary/60 text-secondary-foreground border border-border/40 font-mono"
                      >
                        {tech.name}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>

              <CardFooter className="pt-2 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground relative">
                <span>Created {formatRelativeTime(snap.createdAt)}</span>
                <div className="flex items-center gap-1.5 snapshot-action-menu-container">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedSnapshot(snap)}
                    className="h-7 text-xs border-primary/30 text-primary hover:bg-primary/10 transition-colors"
                  >
                    <Layers className="h-3 w-3 mr-1" />
                    View Intelligence
                  </Button>

                  <Link href={snap.apiId ? `/dashboard/apis/${snap.apiId}` : "/dashboard/apis"}>
                    <Button variant="outline" size="sm" className="h-7 text-xs hover:border-foreground/30 transition-colors">
                      <Key className="h-3 w-3 mr-1" />
                      {snap.apiId ? "Test API" : "APIs"}
                    </Button>
                  </Link>

                  {/* Actions Dropdown */}
                  <div className="relative">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveActionMenuId(activeActionMenuId === snap.id ? null : snap.id)}
                      className={`h-7 w-7 p-0 text-muted-foreground hover:text-foreground transition-all ${
                        activeActionMenuId === snap.id ? "bg-muted text-foreground border-primary/40" : ""
                      }`}
                      title="More actions"
                      aria-label="More actions"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </Button>

                    {activeActionMenuId === snap.id && (
                      <div className="absolute right-0 bottom-full mb-1.5 w-52 rounded-lg border border-border/70 bg-popover/95 backdrop-blur-md shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 text-popover-foreground">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveActionMenuId(null);
                            setVisualSnapshot(snap);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left hover:bg-muted/80 transition-colors"
                        >
                          <Camera className="h-3.5 w-3.5 text-amber-500" />
                          <span>4K Visual & PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveActionMenuId(null);
                            setSemanticSnapshot(snap);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left hover:bg-muted/80 transition-colors"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                          <span>AI Vector Search</span>
                        </button>

                        {snapshots.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveActionMenuId(null);
                              const other = snapshots.find((s) => s.id !== snap.id);
                              setDiffOldId(other?.id || snap.id);
                              setDiffNewId(snap.id);
                              setDiffOpen(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left hover:bg-muted/80 transition-colors"
                          >
                            <GitCompare className="h-3.5 w-3.5 text-indigo-400" />
                            <span>Compare Diff</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setActiveActionMenuId(null);
                            setSchedulingSnapshot(snap);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left hover:bg-muted/80 transition-colors"
                        >
                          <Clock className="h-3.5 w-3.5 text-blue-400" />
                          <span>Auto-Crawl Schedule</span>
                        </button>

                        <div className="my-1 border-t border-border/50" />

                        <button
                          type="button"
                          onClick={() => {
                            setActiveActionMenuId(null);
                            setDeletingSnap(snap);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left text-destructive hover:bg-destructive/10 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          <span>Delete Snapshot</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Snapshot Deep Intelligence Detail Modal */}
      <SnapshotDetailModal
        open={!!selectedSnapshot}
        onClose={() => setSelectedSnapshot(null)}
        snapshot={selectedSnapshot}
      />

      {/* Deletion Confirmation Dialog */}
      <Dialog open={!!deletingSnap} onOpenChange={(open) => !open && setDeletingSnap(null)}>
        <DialogHeader>
          <DialogTitle className="text-destructive flex items-center gap-2">
            <Trash2 className="h-5 w-5" />
            Delete Website Snapshot
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to delete snapshot for <strong className="text-foreground">{deletingSnap?.domain}</strong>?
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive-foreground">
          This snapshot and all extracted page intelligence assets will be permanently removed from your database.
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setDeletingSnap(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirmDeleteSnapshot} loading={deleting}>
            Confirm Deletion
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Analyze Website Modal */}
      <AnalyzeWebsiteModal
        open={analyzeOpen}
        onClose={() => setAnalyzeOpen(false)}
        onSuccess={handleSnapshotCreated}
      />

      {/* Snapshot Diff Engine Modal */}
      <SnapshotDiffModal
        open={diffOpen}
        onClose={() => setDiffOpen(false)}
        snapshots={snapshots}
        initialOldId={diffOldId}
        initialNewId={diffNewId}
      />

      {/* Schedule Recurring Crawl Modal */}
      <ScheduleCrawlModal
        open={!!schedulingSnapshot}
        onClose={() => setSchedulingSnapshot(null)}
        snapshot={schedulingSnapshot}
        userId={user?.uid || ""}
      />

      {/* Webhooks & Alerts Modal */}
      <WebhookConfigModal
        open={webhookModalOpen}
        onClose={() => setWebhookModalOpen(false)}
        userId={user?.uid || ""}
      />

      {/* Visual 4K Archival Modal */}
      <VisualPreviewModal
        open={!!visualSnapshot}
        onClose={() => setVisualSnapshot(null)}
        snapshot={visualSnapshot}
        userId={user?.uid || ""}
      />

      {/* AI Semantic Search Modal */}
      <SemanticSearchModal
        open={!!semanticSnapshot}
        onClose={() => setSemanticSnapshot(null)}
        snapshot={semanticSnapshot}
      />
    </div>
  );
}

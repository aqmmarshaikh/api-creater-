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
import { WebsiteSnapshotRecord, PageSnapshotRecord } from "@/types/snapshot";
import { VisualArchiveRecord } from "@/types/visual-archive";
import {
  Camera,
  Download,
  RefreshCw,
  ExternalLink,
  Globe,
  FileText,
  ShieldCheck,
  Copy,
  Check,
  Layers,
  ArrowRight,
  Eye,
} from "lucide-react";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils/time";

function VisualsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialSnapshotId = searchParams.get("snapshotId");
  const { user } = useAuth();
  const { success, error } = useToast();

  const [snapshots, setSnapshots] = useState<WebsiteSnapshotRecord[]>([]);
  const [selectedSnapshot, setSelectedSnapshot] = useState<WebsiteSnapshotRecord | null>(null);
  const [pages, setPages] = useState<PageSnapshotRecord[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<string>("root");
  const [loadingPages, setLoadingPages] = useState<boolean>(false);
  const [visual, setVisual] = useState<VisualArchiveRecord | null>(null);
  const [loadingSnapshots, setLoadingSnapshots] = useState(true);
  const [capturing, setCapturing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [viewMode, setViewMode] = useState<"standard" | "full">("standard");

  // Load user snapshots
  useEffect(() => {
    if (!user?.uid) return;
    setLoadingSnapshots(true);
    const safetyTimer = setTimeout(() => {
      setLoadingSnapshots(false);
    }, 350);

    const unsubscribe = SnapshotDataService.subscribeUserSnapshots(
      user.uid,
      (list) => {
        clearTimeout(safetyTimer);
        setSnapshots(list);
        setLoadingSnapshots(false);
        if (list.length > 0) {
          setSelectedSnapshot((prev) => {
            if (initialSnapshotId) {
              const found = list.find((s) => s.id === initialSnapshotId);
              return found || list[0];
            }
            return prev || list[0];
          });
        }
      },
      (err) => {
        clearTimeout(safetyTimer);
        console.warn("[VisualsDepartment] Snapshots load notice:", err);
        setLoadingSnapshots(false);
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [user?.uid, initialSnapshotId]);

  // Load crawled subpages for the selected website
  useEffect(() => {
    if (!selectedSnapshot?.id) {
      setPages([]);
      setSelectedPageId("root");
      return;
    }

    let isMounted = true;
    setLoadingPages(true);

    SnapshotDataService.getPages(selectedSnapshot.id, 150)
      .then((crawledPages) => {
        if (!isMounted) return;
        setPages(crawledPages);
        setLoadingPages(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn("[VisualsDepartment] Pages load notice:", err);
        setPages([]);
        setLoadingPages(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedSnapshot?.id]);

  // Active target page metadata
  const activePage = selectedPageId === "root" ? null : pages.find((p) => p.pageId === selectedPageId);
  const activeUrl = activePage?.url || selectedSnapshot?.url || (selectedSnapshot ? (selectedSnapshot.domain.startsWith("http") ? selectedSnapshot.domain : `https://${selectedSnapshot.domain}`) : "");
  const activeTitle = activePage?.title || selectedSnapshot?.title || selectedSnapshot?.domain || "Target Page";

  // Load visual archive for selected snapshot and page silently in background without blocking UI
  useEffect(() => {
    if (!selectedSnapshot) {
      setVisual(null);
      return;
    }

    const currentActivePage = selectedPageId === "root" ? null : pages.find((p) => p.pageId === selectedPageId);
    const currentActiveUrl = currentActivePage?.url || selectedSnapshot.url || (selectedSnapshot.domain.startsWith("http") ? selectedSnapshot.domain : `https://${selectedSnapshot.domain}`);

    if (selectedPageId === "root" && selectedSnapshot.screenshotUrl) {
      setVisual({
        id: `vis_${selectedSnapshot.id}`,
        snapshotId: selectedSnapshot.id,
        userId: selectedSnapshot.userId,
        domain: selectedSnapshot.domain,
        url: selectedSnapshot.url,
        screenshotUrl: selectedSnapshot.screenshotUrl,
        quality: "4k",
        width: 3840,
        height: 2160,
        bytes: 0,
        format: "png",
        isCloudinaryHosted: selectedSnapshot.screenshotUrl.startsWith("http"),
        capturedAt:
          typeof selectedSnapshot.updatedAt === "number"
            ? selectedSnapshot.updatedAt
            : typeof selectedSnapshot.createdAt === "number"
            ? selectedSnapshot.createdAt
            : Date.now(),
      });
      return;
    }

    let isMounted = true;
    const queryParams = new URLSearchParams();
    if (selectedPageId !== "root") {
      queryParams.set("pageId", selectedPageId);
      queryParams.set("pageUrl", currentActiveUrl);
    }
    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : "";

    // Silent background query: never block UI with false loading animations
    fetch(`/api/v1/snapshots/${selectedSnapshot.id}/screenshot${queryString}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success && data.data) {
          setVisual(data.data);
        } else {
          setVisual(null);
        }
      })
      .catch((err) => {
        console.warn("[VisualsDepartment] Visual fetch notice:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedSnapshot, selectedPageId, pages]);

  const handleCapture = async (quality: "4k" | "standard" = "4k") => {
    if (!selectedSnapshot || !user?.uid) return;
    setCapturing(true);

    try {
      const res = await fetch(`/api/v1/snapshots/${selectedSnapshot.id}/screenshot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.uid,
          quality,
          fullPage: true,
          generatePdf: true,
          pageId: selectedPageId === "root" ? undefined : selectedPageId,
          pageUrl: activeUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to capture visual screenshot.");
      }

      setVisual(data.data);
      const pageLabel = selectedPageId === "root" ? "Homepage" : "Subpage";
      success(`Pixel-accurate 4K Visual Snapshot captured for ${pageLabel} (${data.data.width}x${data.data.height}px)!`);
    } catch (err: any) {
      error(err.message || "Failed to render visual archive.");
    } finally {
      setCapturing(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!selectedSnapshot || !user?.uid) return;
    setDownloadingPdf(true);

    try {
      let downloadUrl = `/api/v1/snapshots/${selectedSnapshot.id}/pdf?userId=${encodeURIComponent(user.uid)}`;
      if (selectedPageId !== "root") {
        downloadUrl += `&pageId=${encodeURIComponent(selectedPageId)}&pageUrl=${encodeURIComponent(activeUrl)}`;
      }
      const res = await fetch(downloadUrl);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to download archival PDF.");
      }

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      const safeDomain = (selectedSnapshot.domain || "snapshot").replace(/[^a-zA-Z0-9.-]/g, "_");
      const pageSlug = selectedPageId !== "root" ? `_${selectedPageId.slice(-6)}` : "";
      a.download = `${safeDomain}${pageSlug}_4K_archival_snapshot.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
      success("Archival PDF document downloaded successfully!");
    } catch (err: any) {
      error(err.message || "Failed to download PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    success("CDN URL copied to clipboard.");
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="4K Visual & PDF Archival"
        description="Headless browser visual capture, subpage archival targeting, CDN media persistence, and tamper-resistant A4 legal PDF generation."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf || !selectedSnapshot}
              className="border-primary/30 text-primary hover:bg-primary/10"
            >
              <Download className={`h-4 w-4 mr-2 ${downloadingPdf ? "animate-bounce" : ""}`} />
              {downloadingPdf ? "Compiling PDF..." : "Download PDF"}
            </Button>
            <Button
              size="sm"
              onClick={() => handleCapture("4k")}
              disabled={capturing || !selectedSnapshot}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${capturing ? "animate-spin" : ""}`} />
              {capturing ? "Rendering 4K..." : selectedPageId === "root" ? "Capture 4K Screenshot" : "Capture Page 4K"}
            </Button>
          </div>
        }
      />

      {loadingSnapshots ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-96 rounded-xl bg-secondary/30 animate-pulse md:col-span-2" />
          <div className="h-96 rounded-xl bg-secondary/30 animate-pulse" />
        </div>
      ) : snapshots.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="No Crawled Websites Found"
          description="Crawl your first website to generate high-resolution full-page 4K screenshots and downloadable PDF records."
          action={
            <Link href="/dashboard/websites">
              <Button>
                <Globe className="h-4 w-4 mr-2" />
                Go to Websites Department
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Website & Crawled Subpage Selector Toolbar */}
          <Card className="border-border/80 bg-card/60 backdrop-blur-md">
            <CardContent className="p-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                    <Globe className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Selected Target Website
                    </div>
                    <div className="font-bold text-sm text-foreground flex items-center gap-2 mt-0.5">
                      {selectedSnapshot?.domain}
                      <Badge variant="outline" className="text-[10px] text-emerald-400 border-emerald-500/30">
                        {selectedSnapshot?.status.toUpperCase()}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] font-mono">
                        {pages.length > 0 ? `${pages.length} Crawled Pages` : `${selectedSnapshot?.pageCount || 1} Pages`}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Website Switcher */}
                  <div className="flex items-center gap-2">
                    <label htmlFor="snapshot-selector" className="text-xs text-muted-foreground whitespace-nowrap">
                      Website:
                    </label>
                    <select
                      id="snapshot-selector"
                      value={selectedSnapshot?.id || ""}
                      onChange={(e) => {
                        const next = snapshots.find((s) => s.id === e.target.value);
                        if (next) {
                          setSelectedSnapshot(next);
                          setSelectedPageId("root");
                          router.replace(`/dashboard/visuals?snapshotId=${next.id}`);
                        }
                      }}
                      className="h-9 rounded-md border border-border bg-secondary/50 px-3 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary max-w-[220px]"
                    >
                      {snapshots.map((s) => (
                        <option key={s.id} value={s.id} className="bg-popover text-popover-foreground">
                          {s.domain} ({s.pageCount} pages)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Subpage Selector */}
                  <div className="flex items-center gap-2">
                    <label htmlFor="page-selector" className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1 font-medium">
                      <Layers className="h-3.5 w-3.5 text-primary" />
                      Crawled Subpage:
                    </label>
                    <select
                      id="page-selector"
                      value={selectedPageId}
                      onChange={(e) => {
                        setSelectedPageId(e.target.value);
                      }}
                      disabled={loadingPages}
                      className="h-9 rounded-md border border-border bg-secondary/50 px-3 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary min-w-[200px] max-w-[320px]"
                    >
                      <option value="root" className="bg-popover text-popover-foreground font-semibold">
                        🌐 Homepage (Root /)
                      </option>
                      {pages.map((p, idx) => {
                        let pathLabel = p.url;
                        try {
                          const parsed = new URL(p.url);
                          pathLabel = parsed.pathname || p.url;
                        } catch {}
                        const titlePreview = p.title ? ` - ${p.title.slice(0, 25)}` : "";
                        return (
                          <option key={p.pageId || idx} value={p.pageId} className="bg-popover text-popover-foreground">
                            📄 {pathLabel}{titlePreview}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Main Visual Workspace Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Screenshot Viewer Preview Canvas */}
            <Card className="lg:col-span-2 border-border/80 flex flex-col overflow-hidden">
              <CardHeader className="p-4 border-b border-border/60 bg-muted/20 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Eye className="h-4 w-4 text-primary" />
                    High-Fidelity Archival Render
                  </CardTitle>
                  <CardDescription className="text-xs truncate max-w-md">
                    Target: {activeTitle} ({activeUrl})
                  </CardDescription>
                </div>

                {visual && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant={viewMode === "standard" ? "secondary" : "ghost"}
                      size="sm"
                      onClick={() => setViewMode("standard")}
                      className="h-7 text-xs px-2.5"
                    >
                      Fit View
                    </Button>
                    <Button
                      variant={viewMode === "full" ? "secondary" : "ghost"}
                      size="sm"
                      onClick={() => setViewMode("full")}
                      className="h-7 text-xs px-2.5"
                    >
                      100% Scale
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="p-4 flex-1 flex flex-col items-center justify-center min-h-[460px] bg-secondary/20">
                {capturing ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm space-y-4 animate-in fade-in duration-200">
                    <div className="h-16 w-16 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary relative">
                      <Camera className="h-8 w-8 animate-pulse text-primary" />
                      <div className="absolute -inset-1 rounded-2xl border border-primary/40 animate-ping opacity-30" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-foreground">Rendering 4K Viewport...</h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        Capturing complete full-page viewport for <strong>{selectedPageId === "root" ? selectedSnapshot?.domain : activeUrl}</strong>.
                      </p>
                    </div>
                    <div className="w-56 space-y-1.5">
                      <div className="h-2 w-full bg-secondary/80 rounded-full overflow-hidden border border-border/50">
                        <div className="h-full bg-primary rounded-full animate-pulse w-3/4" />
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono">Executing headless browser engine...</span>
                    </div>
                  </div>
                ) : visual?.screenshotUrl ? (
                  <div className="w-full flex flex-col items-center">
                    <div
                      className={`w-full rounded-lg border border-border/70 overflow-hidden shadow-2xl bg-black/40 transition-all ${
                        viewMode === "standard" ? "max-h-[620px] overflow-y-auto" : "max-h-[800px] overflow-auto"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={visual.screenshotUrl}
                        alt={`4K Screenshot for ${visual.domain}`}
                        className={`w-full h-auto object-top transition-transform ${
                          viewMode === "full" ? "scale-100 min-w-[1280px]" : "w-full"
                        }`}
                        loading="lazy"
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between w-full text-[11px] text-muted-foreground px-1">
                      <span>Render: {visual.width} × {visual.height} px ({visual.quality.toUpperCase()})</span>
                      <span>Captured {formatRelativeTime(visual.capturedAt)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm space-y-3">
                    <div className="h-16 w-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                      <Camera className="h-8 w-8" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">No Visual Snapshot Captured Yet</h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        Render a high-resolution 4K capture of <strong>{selectedPageId === "root" ? selectedSnapshot?.domain : activeUrl}</strong> with a single click.
                      </p>
                    </div>
                    <Button onClick={() => handleCapture("4k")} disabled={capturing} className="mt-2 font-semibold shadow-sm">
                      <Camera className="h-4 w-4 mr-2" />
                      {selectedPageId === "root" ? "Capture First 4K Screenshot" : "Capture Page 4K Screenshot"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Archival Metadata & Technical Specifications Sidebar */}
            <div className="space-y-6">
              <Card className="border-border/80">
                <CardHeader className="p-4 border-b border-border/60">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    Archival Specifications
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3 text-xs">
                  <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                    <span className="text-muted-foreground">Target URL</span>
                    <a
                      href={activeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary hover:underline flex items-center gap-1 max-w-[160px] truncate"
                    >
                      {activeUrl}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                    <span className="text-muted-foreground">Scope</span>
                    <Badge variant="outline" className="text-[10px] text-blue-400 border-blue-500/30">
                      {selectedPageId === "root" ? "Root Homepage" : "Crawled Subpage"}
                    </Badge>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant="outline" className="text-[10px] text-emerald-400 border-emerald-500/30">
                      {visual ? "Archived & Verified" : "Pending Capture"}
                    </Badge>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                    <span className="text-muted-foreground">Resolution</span>
                    <span className="font-mono font-medium text-foreground">
                      {visual ? `${visual.width} × ${visual.height} px` : "3840 × 2160 (4K UHD)"}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                    <span className="text-muted-foreground">Storage Engine</span>
                    <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                      {visual?.isCloudinaryHosted ? "Cloudinary Global CDN" : "Serverless Edge Buffer"}
                    </Badge>
                  </div>

                  {visual?.bytes && (
                    <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                      <span className="text-muted-foreground">Payload Size</span>
                      <span className="font-mono text-foreground">
                        {(visual.bytes / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                    <span className="text-muted-foreground">Format</span>
                    <span className="font-mono uppercase text-foreground">{visual?.format || "PNG"}</span>
                  </div>

                  {visual?.id && (
                    <div className="flex justify-between items-center py-1.5">
                      <span className="text-muted-foreground">Archive ID</span>
                      <span className="font-mono text-[10px] text-muted-foreground max-w-[150px] truncate">
                        {visual.id}
                      </span>
                    </div>
                  )}
                </CardContent>

                {visual?.screenshotUrl && (
                  <CardFooter className="p-4 pt-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyUrl(visual.screenshotUrl)}
                      className="w-full text-xs"
                    >
                      {copiedUrl ? <Check className="h-3.5 w-3.5 mr-2 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 mr-2" />}
                      {copiedUrl ? "Copied CDN URL!" : "Copy Public CDN Image URL"}
                    </Button>
                  </CardFooter>
                )}
              </Card>

              {/* Quick Actions Card */}
              <Card className="border-border/80 bg-gradient-to-br from-primary/5 via-card to-card">
                <CardHeader className="p-4 border-b border-border/60">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    Instant Export Actions
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-2">
                  <Button
                    onClick={handleDownloadPdf}
                    disabled={downloadingPdf || !selectedSnapshot}
                    className="w-full justify-start text-xs h-9"
                  >
                    <Download className={`h-4 w-4 mr-2 ${downloadingPdf ? "animate-bounce" : ""}`} />
                    {downloadingPdf ? "Generating PDF..." : "Export Official PDF Archive"}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => handleCapture("4k")}
                    disabled={capturing || !selectedSnapshot}
                    className="w-full justify-start text-xs h-9 border-border/80"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${capturing ? "animate-spin" : ""}`} />
                    {selectedPageId === "root" ? "Re-Render Full-Page 4K" : "Re-Render Page 4K"}
                  </Button>

                  <Link href={`/dashboard/diff?snapshotId=${selectedSnapshot?.id}`}>
                    <Button variant="ghost" className="w-full justify-start text-xs h-9 text-muted-foreground hover:text-foreground">
                      <ArrowRight className="h-4 w-4 mr-2" />
                      Compare Visual Diff for this Website
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VisualsDepartmentPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-xl bg-secondary/30 animate-pulse" />}>
      <VisualsContent />
    </Suspense>
  );
}

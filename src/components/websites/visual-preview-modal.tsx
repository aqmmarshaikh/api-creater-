"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { VisualArchiveRecord } from "@/types/visual-archive";
import {
  Camera,
  Download,
  ExternalLink,
  RefreshCw,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  Sparkles,
  Maximize2,
  Cloud,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils/time";

interface VisualPreviewModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: WebsiteSnapshotRecord | null;
  userId: string;
}

export function VisualPreviewModal({
  open,
  onClose,
  snapshot,
  userId,
}: VisualPreviewModalProps) {
  const { success, error } = useToast();
  const [visual, setVisual] = useState<VisualArchiveRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const fetchVisual = React.useCallback(() => {
    if (!snapshot) return;
    setLoading(true);
    fetch(`/api/v1/snapshots/${snapshot.id}/screenshot`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setVisual(data.data);
        } else {
          setVisual(null);
        }
      })
      .catch((err) => {
        console.warn("[VisualPreviewModal] Fetch notice:", err);
      })
      .finally(() => setLoading(false));
  }, [snapshot]);

  useEffect(() => {
    if (open && snapshot) {
      fetchVisual();
    }
  }, [open, snapshot, fetchVisual]);

  const handleCaptureScreenshot = async (quality: "4k" | "standard" = "4k") => {
    if (!snapshot) return;
    setCapturing(true);

    try {
      const res = await fetch(`/api/v1/snapshots/${snapshot.id}/screenshot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          quality,
          fullPage: true,
          generatePdf: true,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to capture visual screenshot.");
      }

      setVisual(data.data);
      success(`4K Screenshot captured successfully! (${data.data.width}x${data.data.height})`);
    } catch (err: any) {
      error(err.message || "Failed to capture screenshot.");
    } finally {
      setCapturing(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!snapshot) return;
    setDownloadingPdf(true);
    try {
      const downloadUrl = `/api/v1/snapshots/${snapshot.id}/pdf?userId=${encodeURIComponent(userId)}`;
      const res = await fetch(downloadUrl);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to download PDF archive.");
      }
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      const safeDomain = (snapshot.domain || "snapshot").replace(/[^a-zA-Z0-9.-]/g, "_");
      a.download = `${safeDomain}_archival_snapshot.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
      success("Archival PDF downloaded successfully!");
    } catch (err: any) {
      error(err.message || "Failed to download PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (!snapshot) return null;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()} className="max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-border bg-gradient-to-r from-background via-secondary/20 to-background">
        <DialogHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <Camera className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  Full-Page 4K Visual Archival
                  <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                    Playwright + Cloudinary
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  High-fidelity pixel-accurate visual capture for <strong>{snapshot.domain}</strong>
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCaptureScreenshot("4k")}
                disabled={capturing || downloadingPdf}
                className="h-8 text-xs border-primary/40 text-primary hover:bg-primary/10 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${capturing ? "animate-spin" : ""}`} />
                {capturing ? "Rendering 4K..." : "Capture 4K"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf || capturing}
                className="h-8 text-xs hover:border-foreground/30 transition-colors"
              >
                {downloadingPdf ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin text-primary" />
                    Generating PDF...
                  </>
                ) : (
                  <>
                    <FileText className="h-3.5 w-3.5 mr-1.5" />
                    Download PDF
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogHeader>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {loading || capturing ? (
          <div className="h-96 rounded-xl border border-dashed border-border flex flex-col items-center justify-center space-y-3 bg-secondary/20">
            <RefreshCw className="h-8 w-8 animate-spin text-primary" />
            <div className="text-center">
              <p className="font-semibold text-foreground text-sm">
                {capturing ? "Launching Headless Chromium Browser..." : "Loading Visual Archive..."}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {capturing
                  ? "Scrolling full page to load lazy images and uploading to Cloudinary CDN..."
                  : "Checking database for saved screenshots..."}
              </p>
            </div>
          </div>
        ) : visual ? (
          <div className="space-y-4">
            {/* Meta bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-border/70 bg-card/60 text-xs">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[10px] font-mono">
                  {visual.width} × {visual.height} px
                </Badge>
                <Badge variant="outline" className="text-[10px] uppercase font-mono">
                  {visual.format}
                </Badge>
                {visual.isCloudinaryHosted ? (
                  <Badge variant="success" className="text-[10px] flex items-center gap-1">
                    <Cloud className="h-3 w-3" />
                    Cloudinary CDN
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    Local Render
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-3 text-muted-foreground text-[11px]">
                <span>Captured {formatRelativeTime(visual.capturedAt)}</span>
                {visual.screenshotUrl && (
                  <a
                    href={visual.screenshotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary flex items-center hover:underline"
                  >
                    Open Full Image <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                )}
              </div>
            </div>

            {/* High-Res Preview Canvas */}
            <div className="rounded-xl border border-border/80 overflow-hidden bg-black/40 relative shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={visual.screenshotUrl}
                alt={`${visual.domain} screenshot`}
                className="w-full object-top object-contain max-h-[60vh] transition-transform duration-200"
              />
            </div>
          </div>
        ) : (
          <div className="h-80 rounded-xl border border-dashed border-border/80 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <ImageIcon className="h-10 w-10 text-muted-foreground" />
            <div>
              <h4 className="font-semibold text-foreground text-sm">No Screenshot Captured Yet</h4>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                Render an exact pixel-perfect 4K screenshot of <strong>{snapshot.domain}</strong> using our headless browser engine.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => handleCaptureScreenshot("4k")}
              disabled={capturing}
              className="mt-2 text-xs"
            >
              <Camera className="h-3.5 w-3.5 mr-1.5" />
              Capture First 4K Screenshot
            </Button>
          </div>
        )}
      </div>

      {/* Footer */}
      <DialogFooter className="p-4 border-t border-border/60 flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">
          3840×2160 Ultra-HD resolution with Cloudinary image optimizations.
        </span>
        <Button variant="outline" size="sm" onClick={onClose} className="h-7 text-xs">
          Close
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

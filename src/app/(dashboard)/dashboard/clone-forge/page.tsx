"use client";

import React, { useState, useEffect } from "react";
import {
  Wand2,
  Globe,
  Download,
  ExternalLink,
  Laptop,
  Tablet,
  Smartphone,
  FolderTree,
  Code2,
  Layers,
  Sparkles,
  CheckCircle2,
  Copy,
  Check,
  RotateCw,
  AlertCircle,
  FileCode,
  ShieldCheck,
  Eye,
  ArrowRight,
  Clock,
  ShieldAlert,
  Maximize2,
  Minimize2,
  Monitor,
  HardDrive,
  Terminal,
  FolderDown,
  FolderOpen,
  X,
  Trash2,
} from "lucide-react";
import { GeneratedCodebase } from "@/types/site-cloner";

export default function CloneForgePage() {
  const [inputUrl, setInputUrl] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isSecurityBlocked, setIsSecurityBlocked] = useState(false);
  const [codebase, setCodebase] = useState<GeneratedCodebase | null>(null);

  // Active view tab & controls
  const [activeTab, setActiveTab] = useState<"preview" | "code" | "blueprint">("preview");
  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [selectedFile, setSelectedFile] = useState<string>("src/app/page.tsx");
  const [copiedFile, setCopiedFile] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [iframeKey, setIframeKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  // Native Desktop App Integration & State
  const [isNativeDesktop, setIsNativeDesktop] = useState(false);
  const [nativeSystemInfo, setNativeSystemInfo] = useState<any>(null);
  const [isExportingFolder, setIsExportingFolder] = useState(false);
  const [exportedFolderPath, setExportedFolderPath] = useState<string | null>(null);
  const [showDesktopDownloadModal, setShowDesktopDownloadModal] = useState(false);
  const [offlineProjects, setOfflineProjects] = useState<any[]>([]);
  const [showOfflineProjectsModal, setShowOfflineProjectsModal] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && (window as any).cloneForgeNative) {
      setIsNativeDesktop(true);
      const native = (window as any).cloneForgeNative;
      native
        .getSystemInfo()
        .then((info: any) => setNativeSystemInfo(info))
        .catch(() => {});
      native.localStore
        .getAllProjects()
        .then((projects: any[]) => {
          if (Array.isArray(projects)) setOfflineProjects(projects);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen]);

  useEffect(() => {
    let timer: NodeJS.Timeout | undefined;
    if (isGenerating) {
      setElapsedSeconds(0);
      timer = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isGenerating]);

  const handleGenerate = async (targetOverride?: string, isRefresh = false) => {
    const urlToUse = (targetOverride || inputUrl).trim();
    if (!urlToUse) {
      setError("Please enter a valid website URL to recreate.");
      return;
    }
    if (urlToUse.length > 2048) {
      setError("Website URL exceeds maximum safety limit of 2,048 characters.");
      return;
    }

    setError(null);
    setIsSecurityBlocked(false);
    setIsGenerating(true);
    setGenerationStep("Initializing Headless Chromium in 1920x1080 sandbox...");

    const t1 = setTimeout(() => {
      setGenerationStep("Deep human-emulation scrolling & lazy-image hydration (~10-20s)...");
    }, 1800);

    const t2 = setTimeout(() => {
      setGenerationStep("Extracting fully hydrated DOM, vector SVGs & color tokens...");
    }, 9000);

    const t3 = setTimeout(() => {
      setGenerationStep("Inlining stylesheets & synthesizing Next.js 14 App Router architecture...");
    }, 16000);

    try {
      const response = await fetch("/api/v1/clone-forge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToUse, refresh: isRefresh }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        if (data.isSecurityBlocked) {
          setIsSecurityBlocked(true);
        }
        throw new Error(data.error || "Failed to recreate single page codebase.");
      }

      setCodebase(data.codebase);
      setExportedFolderPath(null);
      try {
        if (typeof window !== "undefined" && window.sessionStorage) {
          sessionStorage.setItem(`cloneforge_preview_${data.codebase.id}`, data.codebase.previewHtml);
          sessionStorage.setItem(`cloneforge_codebase_${data.codebase.id}`, JSON.stringify(data.codebase));
          sessionStorage.setItem("cloneforge_last_preview_id", data.codebase.id);
        }
        if (typeof window !== "undefined" && (window as any).cloneForgeNative) {
          const native = (window as any).cloneForgeNative;
          native.localStore.saveProject(data.codebase).catch(() => {});
          native.showNotification(
            "Recreation Complete!",
            `Next.js 14 codebase for ${data.codebase.domain} is ready.`
          );
          native.localStore.getAllProjects().then((projects: any[]) => {
            if (Array.isArray(projects)) setOfflineProjects(projects);
          }).catch(() => {});
        }
      } catch (e) {}
      setSelectedFile("src/app/page.tsx");
      setActiveTab("preview");
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during recreation.");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      setIsGenerating(false);
      setGenerationStep("");
    }
  };

  const handleNativeExportFolder = async () => {
    if (!codebase || typeof window === "undefined" || !(window as any).cloneForgeNative) return;
    setIsExportingFolder(true);
    try {
      const result = await (window as any).cloneForgeNative.exportToFolder({
        suggestedFolderName: codebase.domain,
        files: codebase.files,
        domain: codebase.domain,
      });
      if (result && result.success && result.path) {
        setExportedFolderPath(result.path);
        (window as any).cloneForgeNative.showNotification(
          "Project Files Exported",
          `Next.js codebase written to ${result.path}`
        );
      }
    } catch (err: any) {
      console.error("[CloneForge Native] Export error:", err);
    } finally {
      setIsExportingFolder(false);
    }
  };

  const handleOpenInVsCode = async (folderPath: string) => {
    if (typeof window === "undefined" || !(window as any).cloneForgeNative) return;
    await (window as any).cloneForgeNative.openInVsCode(folderPath);
  };

  const handleOpenFolder = async (folderPath: string) => {
    if (typeof window === "undefined" || !(window as any).cloneForgeNative) return;
    await (window as any).cloneForgeNative.openFolder(folderPath);
  };

  const handleDeleteOfflineProject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window === "undefined" || !(window as any).cloneForgeNative) return;
    try {
      await (window as any).cloneForgeNative.localStore.deleteProject(id);
      const updated = await (window as any).cloneForgeNative.localStore.getAllProjects();
      if (Array.isArray(updated)) setOfflineProjects(updated);
    } catch (err) {
      console.error("Failed to delete offline project:", err);
    }
  };

  const handleCopyCode = (content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 2000);
  };

  const handleCopyToken = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedToken(id);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const handleDownloadZip = async () => {
    if (!codebase) return;
    setIsZipping(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      // Add all generated files directly from memory
      for (const [relativePath, content] of Object.entries(codebase.files)) {
        const cleanPath = relativePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");
        zip.file(cleanPath, content);
      }

      // Include any extracted SVG assets into public/assets/
      if (codebase.blueprint && codebase.blueprint.extractedSvgs) {
        codebase.blueprint.extractedSvgs.forEach((svg: any, idx: number) => {
          if (svg.markup) {
            const safeName = (svg.name || `icon-${idx}`)
              .toLowerCase()
              .replace(/[^a-z0-9_-]/g, "-")
              .slice(0, 40);
            zip.file(`public/assets/${safeName}.svg`, svg.markup);
          }
        });
      }

      // Generate in-memory blob (instant download, zero serverless roundtrips)
      const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      });

      const filename = `${(codebase.domain || "website").replace(/[^a-z0-9_-]/gi, "-")}-recreated-nextjs.zip`;
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } catch (err: any) {
      console.warn("[CloneForge] Client-side zip failed, falling back to server:", err);
      window.location.href = `/api/v1/clone-forge?id=${codebase.id}&action=download`;
    } finally {
      setIsZipping(false);
    }
  };

  const handleOpenLocalhost = () => {
    if (!codebase) return;
    window.open(`/preview?id=${codebase.id}`, "_blank");
  };

  const fileList = codebase ? Object.keys(codebase.files).sort() : [];

  return (
    <div className="min-h-full space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Wand2 className="h-3.5 w-3.5" />
              <span>Single-Page Reverse-Engineering Replicator</span>
            </div>
            {isNativeDesktop ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Desktop Edition • Local Sandbox</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-400">
                <span>Web Cloud Edition</span>
              </span>
            )}
          </div>
          <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            CloneForge AI Studio
          </h1>
          <p className="text-sm text-muted-foreground max-w-3xl mt-1">
            Provide any single page link. Our engine extracts its exact design tokens, typography, SVGs, and DOM hierarchy, then synthesizes a full Next.js 14 codebase that you can test live on localhost before downloading as a ready-to-run .ZIP.
          </p>
        </div>

        {/* Desktop Edition Quick Access / Download Banner */}
        <div className="flex items-center gap-2.5 self-start md:self-auto shrink-0">
          {isNativeDesktop ? (
            <button
              type="button"
              onClick={() => setShowOfflineProjectsModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-secondary transition-colors"
            >
              <HardDrive className="h-4 w-4 text-primary" />
              <span>Offline Workspace ({offlineProjects.length})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowDesktopDownloadModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-primary/40 bg-gradient-to-r from-primary/15 via-primary/10 to-indigo-500/15 px-4 py-2 text-xs font-bold text-foreground shadow-sm hover:border-primary transition-all group"
            >
              <Monitor className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
              <span>Download Desktop App (.exe)</span>
            </button>
          )}
        </div>
      </div>

      {/* Input Form Card */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleGenerate();
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted-foreground">
              <Globe className="h-4 w-4" />
            </div>
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="e.g. techyhospital.vercel.app or https://example.com/landing"
              disabled={isGenerating}
              maxLength={2048}
              className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={isGenerating || !inputUrl.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90 disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <RotateCw className="h-4 w-4 animate-spin" />
                <span>Synthesizing...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Recreate Page</span>
              </>
            )}
          </button>
        </form>

        {/* Quick Suggestion Chips */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium">Try instant target:</span>
          {["techyhospital.vercel.app", "nike.com"].map((suggested) => (
            <button
              key={suggested}
              type="button"
              onClick={() => {
                setInputUrl(suggested);
                handleGenerate(suggested);
              }}
              disabled={isGenerating}
              className="rounded-md border border-border/80 bg-secondary/50 px-2.5 py-1 text-xs font-mono text-foreground hover:bg-secondary transition-colors"
            >
              {suggested}
            </button>
          ))}
        </div>

        {/* Generation Progress Indicator */}
        {isGenerating && (
          <div className="mt-5 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shrink-0 shadow-sm">
                  <RotateCw className="h-4 w-4 animate-spin" />
                </div>
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground">Reverse-Engineering & Synthesizing Codebase...</p>
                  <p className="text-xs text-muted-foreground">{generationStep || "Analyzing single page architecture..."}</p>
                </div>
              </div>

              {/* Side wait notice pill with live timer */}
              <div className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 shrink-0 self-start sm:self-auto shadow-sm">
                <Clock className="h-3.5 w-3.5 animate-pulse text-amber-600 dark:text-amber-400" />
                <span>Please wait ~1 minute ({elapsedSeconds}s)</span>
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          isSecurityBlocked ? (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-600 dark:text-amber-400">
              <div className="flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-amber-500" />
                <div className="space-y-1.5 flex-1">
                  <div className="font-bold text-sm text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span>Anti-Bot Security Protection Detected</span>
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-mono text-amber-600 dark:text-amber-400">
                        WAF Shield
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleGenerate(undefined, true)}
                      disabled={isGenerating}
                      className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/30 transition-colors"
                    >
                      <RotateCw className={`h-3 w-3 ${isGenerating ? "animate-spin" : ""}`} />
                      <span>Retry Deep Re-crawl</span>
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {error}
                  </p>
                  <p className="text-[11px] text-muted-foreground/80">
                    The target website enforces strict anti-bot policies (e.g. Cloudflare Turnstile, Akamai Bot Shield, or PerimeterX) that block automated headless browser access. To preserve code fidelity and avoid incomplete output, extraction was safely halted.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-500">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )
        )}
      </div>

      {/* Generated Codebase Studio */}
      {codebase && (
        <div className="space-y-4">
          {/* Action Header Card */}
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-base text-foreground">{codebase.domain}</h3>
                  <span className="rounded bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-500">
                    1-Page Next.js Ready
                  </span>
                  {codebase.stats.aiEnriched && (
                    <span className="rounded bg-primary/10 border border-primary/20 px-2 py-0.5 text-[11px] font-medium text-primary flex items-center gap-1">
                      <Sparkles className="h-3 w-3" />
                      Gemini 1.5 Flash Enriched
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {codebase.stats.totalFiles} project files • {codebase.stats.sectionsCount} extracted sections • {codebase.stats.svgsCount} SVGs
                </p>
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleGenerate(undefined, true)}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-secondary transition-colors"
                title="Bypass any cache and re-crawl the page afresh with deep image hydration"
              >
                <RotateCw className={`h-4 w-4 text-primary ${isGenerating ? "animate-spin" : ""}`} />
                <span>Re-crawl & Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary shadow-sm hover:bg-primary/20 transition-colors"
                title="Open live recreated website in 100% full-screen view"
              >
                <Maximize2 className="h-4 w-4" />
                <span>Full Screen Preview</span>
              </button>

              <button
                type="button"
                onClick={handleOpenLocalhost}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-secondary transition-colors"
              >
                <ExternalLink className="h-4 w-4 text-primary" />
                <span>Run / Test on Localhost</span>
              </button>

              {/* Native Desktop Export to Folder Button */}
              {isNativeDesktop && (
                <button
                  type="button"
                  onClick={handleNativeExportFolder}
                  disabled={isExportingFolder}
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-400 shadow-sm hover:bg-emerald-500/20 transition-colors cursor-pointer disabled:opacity-60"
                  title="Directly write all synthesized Next.js project files to any local folder on your computer"
                >
                  {isExportingFolder ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
                      <span>Writing Files...</span>
                    </>
                  ) : (
                    <>
                      <FolderDown className="h-4 w-4 text-emerald-400" />
                      <span>Export to Folder</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={isZipping}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
              >
                {isZipping ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                    <span>Bundling ZIP...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>Download Full Project (.ZIP)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Native Desktop Export Success Banner */}
          {exportedFolderPath && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-emerald-400 min-w-0">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="font-semibold shrink-0">Exported to Folder:</span>
                <span className="truncate font-mono text-[11px] bg-black/40 px-2 py-0.5 rounded border border-emerald-500/20 text-foreground">
                  {exportedFolderPath}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenInVsCode(exportedFolderPath)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Open in VS Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenFolder(exportedFolderPath)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Show in Explorer</span>
                </button>
              </div>
            </div>
          )}

          {/* Tab Navigation & Viewport Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-border pb-2 gap-3">
            {/* View Tabs */}
            <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-lg border border-border/80">
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "preview"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Live Interactive Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "code"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>Codebase Explorer ({codebase.stats.totalFiles})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("blueprint")}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "blueprint"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Extracted Tokens & APIs</span>
              </button>
            </div>

            {/* Viewport switchers & Refresh for Preview tab */}
            {activeTab === "preview" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  title="Deep Re-crawl Page (Headless Chromium)"
                  onClick={() => handleGenerate(undefined, true)}
                  disabled={isGenerating}
                  className="flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors"
                >
                  <RotateCw className={`h-3.5 w-3.5 ${isGenerating ? "animate-spin" : ""}`} />
                  <span>Deep Re-crawl</span>
                </button>

                <button
                  type="button"
                  title="Reload Preview Frame"
                  onClick={() => setIframeKey((prev) => prev + 1)}
                  className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-secondary/50 px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Reload Frame</span>
                </button>

                <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-lg border border-border/80 text-muted-foreground">
                  <button
                    type="button"
                    title="Desktop View"
                    onClick={() => setViewportMode("desktop")}
                    className={`rounded p-1.5 transition-colors ${
                      viewportMode === "desktop" ? "bg-card text-foreground shadow-sm" : "hover:text-foreground"
                    }`}
                  >
                    <Laptop className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Tablet View (768px)"
                    onClick={() => setViewportMode("tablet")}
                    className={`rounded p-1.5 transition-colors ${
                      viewportMode === "tablet" ? "bg-card text-foreground shadow-sm" : "hover:text-foreground"
                    }`}
                  >
                    <Tablet className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Mobile View (375px)"
                    onClick={() => setViewportMode("mobile")}
                    className={`rounded p-1.5 transition-colors ${
                      viewportMode === "mobile" ? "bg-card text-foreground shadow-sm" : "hover:text-foreground"
                    }`}
                  >
                    <Smartphone className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  title="Full Screen View (Esc to exit)"
                  onClick={() => setIsFullscreen(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-secondary/50 px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden sm:inline">Full Screen</span>
                </button>
              </div>
            )}
          </div>

          {/* TAB 1: Live Interactive Preview */}
          {activeTab === "preview" && (
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Interactive Localhost Sandbox • Live Rendering</span>
                </div>
                <span>Viewport: {viewportMode === "desktop" ? "100% Full Width" : viewportMode === "tablet" ? "768px Tablet" : "375px Mobile"}</span>
              </div>

              {/* Sandbox Iframe Container */}
              <div className="flex justify-center bg-slate-900/10 dark:bg-black/40 rounded-xl p-3 border border-border/60 overflow-hidden">
                <div
                  className={`transition-all duration-300 rounded-lg overflow-hidden shadow-2xl border border-border bg-white ${
                    viewportMode === "desktop"
                      ? "w-full h-[680px]"
                      : viewportMode === "tablet"
                      ? "w-[768px] h-[680px]"
                      : "w-[375px] h-[680px]"
                  }`}
                >
                  <iframe
                    key={iframeKey}
                    srcDoc={codebase.previewHtml}
                    src={`/api/v1/clone-forge?id=${codebase.id}&action=preview`}
                    title="Live Recreated Page Preview"
                    className="w-full h-full border-0"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Codebase Explorer */}
          {activeTab === "code" && (
            <div className="grid grid-cols-1 md:grid-cols-12 rounded-xl border border-border bg-card shadow-sm overflow-hidden min-h-[600px]">
              {/* File Tree (Col 4) */}
              <div className="md:col-span-4 border-r border-border bg-muted/20 p-3 space-y-2">
                <div className="flex items-center gap-2 px-2 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <FolderTree className="h-3.5 w-3.5" />
                  <span>Project Files ({fileList.length})</span>
                </div>
                <div className="space-y-0.5">
                  {fileList.map((file) => {
                    const isSelected = selectedFile === file;
                    return (
                      <button
                        key={file}
                        type="button"
                        onClick={() => setSelectedFile(file)}
                        className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-left font-mono transition-colors ${
                          isSelected
                            ? "bg-primary text-primary-foreground font-semibold"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        <FileCode className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        <span className="truncate">{file}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Code Viewer (Col 8) */}
              <div className="md:col-span-8 flex flex-col bg-slate-950 text-slate-100">
                {/* File Header Bar */}
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 font-mono text-slate-300">
                    <FileCode className="h-3.5 w-3.5 text-primary" />
                    <span>{selectedFile}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(codebase.files[selectedFile] || "")}
                    className="flex items-center gap-1.5 rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors"
                  >
                    {copiedFile ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy File</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Preformatted Code Viewer */}
                <div className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
                  <pre className="whitespace-pre-wrap">{codebase.files[selectedFile] || "// File content empty"}</pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Extracted Tokens & Blueprint */}
          {activeTab === "blueprint" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Design Tokens & Colors */}
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Extracted Brand Tokens</span>
                </h3>

                <div className="space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground block mb-1.5">Discovered Palette:</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {codebase.blueprint.designTokens.palette.map((color, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleCopyToken(color, `pal-${idx}`)}
                          className="flex items-center gap-2 rounded-lg border border-border p-2 text-left hover:bg-secondary transition-colors"
                        >
                          <div className="h-5 w-5 rounded border border-border shadow-sm" style={{ backgroundColor: color }} />
                          <span className="font-mono text-xs text-foreground truncate">{color}</span>
                          {copiedToken === `pal-${idx}` && <Check className="h-3 w-3 ml-auto text-emerald-500" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-border pt-3">
                    <span className="text-xs text-muted-foreground block mb-1">Typography:</span>
                    <p className="font-mono text-xs font-semibold text-foreground">
                      {codebase.blueprint.designTokens.fontFamily}
                    </p>
                  </div>
                </div>
              </div>

              {/* Discovered APIs & SVGs */}
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  <span>Reverse-Engineered Vectors & APIs</span>
                </h3>

                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-muted-foreground block mb-1">Discovered Endpoints ({codebase.blueprint.discoveredEndpoints.length}):</span>
                    {codebase.blueprint.discoveredEndpoints.length > 0 ? (
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {codebase.blueprint.discoveredEndpoints.map((ep, idx) => (
                          <div key={idx} className="flex items-center gap-2 font-mono text-[11px] rounded bg-secondary/50 p-1.5 border border-border/60">
                            <span className="font-bold text-primary">{ep.method}</span>
                            <span className="truncate">{ep.path}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground italic">Static client landing page (no dynamic endpoints needed).</p>
                    )}
                  </div>

                  <div className="border-t border-border pt-3">
                    <span className="text-muted-foreground block mb-1">Extracted Vector SVGs ({codebase.blueprint.extractedSvgs.length}):</span>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {codebase.blueprint.extractedSvgs.slice(0, 12).map((s, idx) => (
                        <span key={idx} className="rounded border border-border px-2 py-0.5 text-[11px] font-mono text-foreground bg-secondary/40">
                          {s.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full-Screen Preview Overlay Modal */}
      {isFullscreen && codebase && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 animate-in fade-in duration-200">
          {/* Full-screen top toolbar */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-4 py-2.5 backdrop-blur">
            <div className="flex items-center gap-3">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-white">{codebase.domain}</span>
                <span className="rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-300">
                  Full-Screen Live Sandbox
                </span>
              </div>
            </div>

            {/* Viewport switchers & Actions */}
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 text-slate-400">
                <button
                  type="button"
                  title="Desktop View (Full Width)"
                  onClick={() => setViewportMode("desktop")}
                  className={`rounded p-1.5 transition-colors ${
                    viewportMode === "desktop" ? "bg-slate-700 text-white shadow-sm" : "hover:text-white"
                  }`}
                >
                  <Laptop className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Tablet View (768px)"
                  onClick={() => setViewportMode("tablet")}
                  className={`rounded p-1.5 transition-colors ${
                    viewportMode === "tablet" ? "bg-slate-700 text-white shadow-sm" : "hover:text-white"
                  }`}
                >
                  <Tablet className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Mobile View (375px)"
                  onClick={() => setViewportMode("mobile")}
                  className={`rounded p-1.5 transition-colors ${
                    viewportMode === "mobile" ? "bg-slate-700 text-white shadow-sm" : "hover:text-white"
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                title="Reload Preview Frame"
                onClick={() => setIframeKey((prev) => prev + 1)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>Reload</span>
              </button>

              <button
                type="button"
                title="Re-crawl & Refresh"
                onClick={() => handleGenerate(undefined, true)}
                disabled={isGenerating}
                className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/20 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/30 transition-colors"
              >
                <RotateCw className={`h-3.5 w-3.5 ${isGenerating ? "animate-spin" : ""}`} />
                <span>Re-crawl</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="flex items-center gap-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 px-3 py-1.5 text-xs font-semibold transition-colors"
                title="Exit Full-Screen (or press Escape)"
              >
                <Minimize2 className="h-4 w-4" />
                <span>Exit Full Screen (Esc)</span>
              </button>
            </div>
          </div>

          {/* Full-screen iframe container */}
          <div className="flex-1 flex justify-center items-center bg-slate-900/60 p-2 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 rounded-lg shadow-2xl bg-white overflow-hidden ${
                viewportMode === "desktop"
                  ? "w-full"
                  : viewportMode === "tablet"
                  ? "w-[768px]"
                  : "w-[375px]"
              }`}
            >
              <iframe
                key={`fullscreen-${iframeKey}`}
                srcDoc={codebase.previewHtml}
                src={`/api/v1/clone-forge?id=${codebase.id}&action=preview`}
                title="Full-Screen Live Recreated Page"
                className="w-full h-full border-0"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
              />
            </div>
          </div>
        </div>
      )}

      {/* Desktop App Download Modal */}
      {showDesktopDownloadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowDesktopDownloadModal(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-indigo-600 text-primary-foreground shadow-lg shadow-primary/20">
                <Monitor className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  CloneForge AI Studio — Desktop App
                </h3>
                <p className="text-xs text-muted-foreground">
                  Native Windows 10/11 64-Bit Desktop Experience
                </p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              Get the full power of CloneForge running directly on your machine with native hardware acceleration, local storage, and zero cloud timeouts.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Clock className="h-4 w-4 text-emerald-400" />
                  <span>Zero 60s Timeout Limits</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Crawl heavy SPAs (Nike, Stripe) as long as needed. No Vercel cloud limits.
                </p>
              </div>

              <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <HardDrive className="h-4 w-4 text-primary" />
                  <span>100% Offline Workspace</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Access and export all your past cloned projects without internet.
                </p>
              </div>

              <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Terminal className="h-4 w-4 text-indigo-400" />
                  <span>One-Click VS Code Launch</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Direct filesystem export to any folder & instant <code className="font-mono text-[10px]">code .</code> command.
                </p>
              </div>

              <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span>System Tray & Native Alerts</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Background execution with native Windows toast notifications on completion.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <a
                href="/api/v1/download-desktop"
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-bold text-primary-foreground shadow-md hover:opacity-90 transition-opacity"
              >
                <Download className="h-4 w-4" />
                <span>Download for Windows (.exe)</span>
              </a>
              <button
                type="button"
                onClick={() => setShowDesktopDownloadModal(false)}
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-border px-4 py-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Projects Modal */}
      {showOfflineProjectsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-2xl max-h-[85vh] flex flex-col">
            <button
              type="button"
              onClick={() => setShowOfflineProjectsModal(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Offline Workspace Projects
                </h3>
                <p className="text-xs text-muted-foreground">
                  Locally cached Next.js projects available anytime without internet
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 my-2">
              {offlineProjects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                  <HardDrive className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="font-semibold text-foreground">No offline projects stored yet</p>
                  <p className="mt-1">Recreate any website and it will automatically be saved to your local offline drive.</p>
                </div>
              ) : (
                offlineProjects.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3 hover:bg-secondary/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-xs text-foreground truncate">{p.domain}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.timestamp ? new Date(p.timestamp).toLocaleDateString() : "Saved"}{" "}
                        • {p.stats?.totalFiles || Object.keys(p.files || {}).length} files
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCodebase(p);
                          setSelectedFile("src/app/page.tsx");
                          setActiveTab("preview");
                          setShowOfflineProjectsModal(false);
                        }}
                        className="rounded-lg bg-primary/10 border border-primary/20 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors"
                      >
                        Load into Studio
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteOfflineProject(p.id, e)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-400 transition-colors"
                        title="Delete from offline store"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-border flex justify-end">
              <button
                type="button"
                onClick={() => setShowOfflineProjectsModal(false)}
                className="rounded-lg bg-secondary px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary/80 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

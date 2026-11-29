"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Laptop,
  Tablet,
  Smartphone,
  Download,
  ArrowLeft,
  RotateCw,
  ExternalLink,
  ShieldCheck,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

export default function StandaloneLocalhostPreview() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = searchParams.get("id");

  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [iframeKey, setIframeKey] = useState(0);
  const [toolbarCollapsed, setToolbarCollapsed] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [cachedHtml, setCachedHtml] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && id) {
      try {
        const stored = sessionStorage.getItem(`cloneforge_preview_${id}`) || localStorage.getItem(`cloneforge_preview_${id}`);
        if (stored) {
          setCachedHtml(stored);
        }
      } catch (e) {}
    }
  }, [id]);

  if (!id) {
    return (
      <div className="flex min-h-screen w-screen flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-100">
        <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 mb-4">
            <span className="text-xl font-black">!</span>
          </div>
          <h2 className="text-xl font-bold text-white">No Project Specified</h2>
          <p className="text-sm text-slate-400 mt-2">
            No active in-memory session was found. Please enter a URL and synthesize the code in CloneForge AI Studio first.
          </p>
          <button
            type="button"
            onClick={() => router.push("/dashboard/clone-forge")}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 hover:bg-blue-500 transition-all cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Studio</span>
          </button>
        </div>
      </div>
    );
  }

  const previewSrc = `/api/v1/clone-forge?id=${id}&action=preview`;

  const handleDownload = async () => {
    setIsZipping(true);
    try {
      let cb: any = null;
      if (typeof window !== "undefined") {
        const raw = sessionStorage.getItem(`cloneforge_codebase_${id}`) || localStorage.getItem(`cloneforge_codebase_${id}`);
        if (raw) {
          cb = JSON.parse(raw);
        }
      }

      if (cb && cb.files) {
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();

        for (const [relativePath, content] of Object.entries(cb.files)) {
          const cleanPath = relativePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");
          zip.file(cleanPath, content as string);
        }

        if (cb.blueprint && cb.blueprint.extractedSvgs) {
          cb.blueprint.extractedSvgs.forEach((svg: any, idx: number) => {
            if (svg.markup) {
              const safeName = (svg.name || `icon-${idx}`)
                .toLowerCase()
                .replace(/[^a-z0-9_-]/g, "-")
                .slice(0, 40);
              zip.file(`public/assets/${safeName}.svg`, svg.markup);
            }
          });
        }

        const blob = await zip.generateAsync({
          type: "blob",
          compression: "DEFLATE",
          compressionOptions: { level: 6 },
        });

        const filename = `${(cb.domain || "website").replace(/[^a-z0-9_-]/gi, "-")}-recreated-nextjs.zip`;
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        return;
      }
    } catch (err) {
      console.warn("[Preview] Client-side zip failed, falling back to server:", err);
    } finally {
      setIsZipping(false);
    }

    window.location.href = `/api/v1/clone-forge?id=${id}&action=download`;
  };

  const handleOpenRaw = () => {
    window.open(previewSrc, "_blank");
  };

  return (
    <div className="relative flex h-screen w-screen flex-col bg-slate-950 text-slate-100 overflow-hidden select-none font-sans">
      {/* Top Floating Glassmorphism Toolbar (Pure Standalone - Zero Dashboard Sidebar) */}
      <header
        className={`shrink-0 border-b border-slate-800/80 bg-slate-950/90 px-4 py-2 backdrop-blur-xl z-50 transition-all duration-300 ${
          toolbarCollapsed ? "-mt-14 opacity-0 pointer-events-none" : "mt-0 opacity-100"
        }`}
      >
        <div className="flex h-11 items-center justify-between gap-3 max-w-7xl mx-auto">
          {/* Left: Exit to Studio & Temporary Status */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/dashboard/clone-forge")}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-all cursor-pointer shadow-sm"
              title="Return to CloneForge Studio"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Exit to Studio</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 border-l border-slate-800 pl-3">
              <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono text-xs font-medium text-slate-300">
                http://localhost:3000
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400/90 bg-emerald-950/60 border border-emerald-800/40 px-1.5 py-0.5 rounded">
                Temporary Session
              </span>
            </div>
          </div>

          {/* Center: Viewport Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1 shadow-inner">
            <button
              type="button"
              onClick={() => setViewportMode("desktop")}
              title="Desktop 100% Viewport"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                viewportMode === "desktop"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Laptop className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode("tablet")}
              title="Tablet (768px)"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                viewportMode === "tablet"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Tablet className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Tablet (768px)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode("mobile")}
              title="Mobile (375px)"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                viewportMode === "mobile"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Mobile (375px)</span>
            </button>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIframeLoading(true);
                setIframeKey((prev) => prev + 1);
              }}
              title="Reload Localhost Preview Frame"
              className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-all cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleOpenRaw}
              title="Open Raw Recreated HTML in new tab"
              className="hidden lg:flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-all cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Direct Link</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={isZipping}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-60"
            >
              {isZipping ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Bundling...</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .ZIP</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setToolbarCollapsed(true)}
              title="Collapse toolbar for full immersion"
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition-all cursor-pointer"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Re-expand floating trigger when toolbar is collapsed */}
      {toolbarCollapsed && (
        <button
          type="button"
          onClick={() => setToolbarCollapsed(false)}
          className="fixed top-2 right-4 z-50 flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-slate-200 shadow-xl backdrop-blur-md hover:bg-slate-900 transition-all cursor-pointer"
        >
          <ChevronDown className="h-3.5 w-3.5" />
          <span>Show Toolbar</span>
        </button>
      )}

      {/* Main Viewport Container */}
      <main className="flex-1 overflow-hidden bg-slate-900/70 flex justify-center items-stretch relative">
        <div
          className={`transition-all duration-300 h-full flex flex-col bg-white overflow-hidden shadow-2xl relative ${
            viewportMode === "desktop"
              ? "w-full"
              : viewportMode === "tablet"
              ? "w-[768px] my-auto h-[95%] rounded-2xl border border-slate-700 shadow-2xl"
              : "w-[375px] my-auto h-[95%] rounded-2xl border border-slate-700 shadow-2xl"
          }`}
        >
          <iframe
            key={iframeKey}
            srcDoc={cachedHtml || undefined}
            src={previewSrc}
            title="Localhost 3000 Preview Sandbox"
            className="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            onLoad={() => setIframeLoading(false)}
          />
        </div>
      </main>
    </div>
  );
}

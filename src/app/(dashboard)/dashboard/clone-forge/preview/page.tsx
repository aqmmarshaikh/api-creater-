"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Laptop,
  Tablet,
  Smartphone,
  Download,
  ArrowLeft,
  Sparkles,
  RotateCw,
  ExternalLink,
} from "lucide-react";

export default function StandaloneLocalhostPreview() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = searchParams.get("id");

  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [iframeKey, setIframeKey] = useState(0);

  if (!id) {
    return (
      <div className="flex h-screen flex-col items-center justify-center p-6 text-center">
        <h2 className="text-xl font-bold text-foreground">No Project Specified</h2>
        <p className="text-sm text-muted-foreground mt-2">
          Please select or generate a site from CloneForge AI Studio first.
        </p>
        <button
          type="button"
          onClick={() => router.push("/dashboard/clone-forge")}
          className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Return to Studio
        </button>
      </div>
    );
  }

  const previewSrc = `/api/v1/clone-forge?id=${id}&action=preview`;

  const handleDownload = () => {
    window.location.href = `/api/v1/clone-forge?id=${id}&action=download`;
  };

  return (
    <div className="flex h-screen w-screen flex-col bg-slate-900 text-slate-100 overflow-hidden">
      {/* Top Floating Control Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-950/95 px-4 backdrop-blur-md z-50">
        {/* Left: Back & Badge */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/dashboard/clone-forge")}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Studio</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 border-l border-slate-800 pl-3">
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-xs text-slate-300">Localhost:3000 Preview</span>
          </div>
        </div>

        {/* Center: Responsive Switchers */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setViewportMode("desktop")}
            title="Desktop Full Screen"
            className={`rounded p-1.5 transition-colors ${
              viewportMode === "desktop" ? "bg-slate-800 text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            <Laptop className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewportMode("tablet")}
            title="Tablet (768px)"
            className={`rounded p-1.5 transition-colors ${
              viewportMode === "tablet" ? "bg-slate-800 text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            <Tablet className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewportMode("mobile")}
            title="Mobile (375px)"
            className={`rounded p-1.5 transition-colors ${
              viewportMode === "mobile" ? "bg-slate-800 text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            <Smartphone className="h-4 w-4" />
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIframeKey((prev) => prev + 1)}
            title="Reload Preview"
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 shadow"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download .ZIP</span>
          </button>
        </div>
      </header>

      {/* Main Viewport Container */}
      <main className="flex-1 overflow-auto bg-slate-900/90 flex justify-center p-3 sm:p-6">
        <div
          className={`transition-all duration-300 h-full rounded-xl overflow-hidden shadow-2xl border border-slate-800 bg-white ${
            viewportMode === "desktop"
              ? "w-full"
              : viewportMode === "tablet"
              ? "w-[768px]"
              : "w-[375px]"
          }`}
        >
          <iframe
            key={iframeKey}
            src={previewSrc}
            title="Localhost Standalone Sandbox"
            className="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms"
          />
        </div>
      </main>
    </div>
  );
}

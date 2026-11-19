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
} from "lucide-react";
import { GeneratedCodebase } from "@/types/site-cloner";

export default function CloneForgePage() {
  const [inputUrl, setInputUrl] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [codebase, setCodebase] = useState<GeneratedCodebase | null>(null);

  // Active view tab & controls
  const [activeTab, setActiveTab] = useState<"preview" | "code" | "blueprint">("preview");
  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [selectedFile, setSelectedFile] = useState<string>("src/app/page.tsx");
  const [copiedFile, setCopiedFile] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [iframeKey, setIframeKey] = useState(0);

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

  const handleGenerate = async (targetOverride?: string) => {
    const urlToUse = (targetOverride || inputUrl).trim();
    if (!urlToUse) {
      setError("Please enter a valid website URL to recreate.");
      return;
    }

    setError(null);
    setIsGenerating(true);
    setGenerationStep("Validating URL & SSRF security guardrails...");

    try {
      setTimeout(() => {
        setGenerationStep("Extracting single-page DOM, design tokens & typography...");
      }, 700);

      setTimeout(() => {
        setGenerationStep("Harvesting vector SVGs, component classes & layout structure...");
      }, 1600);

      setTimeout(() => {
        setGenerationStep("Synthesizing modular Next.js 14 App Router architecture...");
      }, 2500);

      setTimeout(() => {
        setGenerationStep("Compiling standalone localhost sandbox preview...");
      }, 3400);

      const response = await fetch("/api/v1/clone-forge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToUse }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to recreate single page codebase.");
      }

      setCodebase(data.codebase);
      setSelectedFile("src/app/page.tsx");
      setActiveTab("preview");
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during recreation.");
    } finally {
      setIsGenerating(false);
      setGenerationStep("");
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

  const handleDownloadZip = () => {
    if (!codebase) return;
    window.location.href = `/api/v1/clone-forge?id=${codebase.id}&action=download`;
  };

  const handleOpenLocalhost = () => {
    if (!codebase) return;
    window.open(`/dashboard/clone-forge/preview?id=${codebase.id}`, "_blank");
  };

  const fileList = codebase ? Object.keys(codebase.files).sort() : [];

  return (
    <div className="min-h-full space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-2">
            <Wand2 className="h-3.5 w-3.5" />
            <span>Single-Page Reverse-Engineering Replicator</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            CloneForge AI Studio
          </h1>
          <p className="text-sm text-muted-foreground max-w-3xl mt-1">
            Provide any single page link. Our engine extracts its exact design tokens, typography, SVGs, and DOM hierarchy, then synthesizes a full Next.js 14 codebase that you can test live on localhost before downloading as a ready-to-run .ZIP.
          </p>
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
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-500">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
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
                onClick={handleOpenLocalhost}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-secondary transition-colors"
              >
                <ExternalLink className="h-4 w-4 text-primary" />
                <span>Run / Test on Localhost</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadZip}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90 transition-opacity"
              >
                <Download className="h-4 w-4" />
                <span>Download Full Project (.ZIP)</span>
              </button>
            </div>
          </div>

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
                  title="Refresh Preview"
                  onClick={() => setIframeKey((prev) => prev + 1)}
                  className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-secondary/50 px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Refresh Preview</span>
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
                    sandbox="allow-scripts allow-same-origin allow-forms"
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
    </div>
  );
}

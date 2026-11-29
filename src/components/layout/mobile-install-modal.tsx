/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Smartphone,
  Download,
  Share,
  PlusSquare,
  CheckCircle2,
  X,
  Sparkles,
  WifiOff,
  Layers,
  ShieldCheck,
  Globe,
} from "lucide-react";

interface MobileInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileInstallModal({ isOpen, onClose }: MobileInstallModalProps) {
  const [platformTab, setPlatformTab] = useState<"android" | "ios">("android");
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    if (typeof window === "undefined") return;

    // Detect user platform
    const ua = navigator.userAgent || navigator.vendor || (window as any).opera || "";
    if (/iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream) {
      setPlatformTab("ios");
    } else {
      setPlatformTab("android");
    }

    // Check if running in standalone mode (already installed)
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as any).standalone === true;
    if (isStandalone) {
      setIsPwaInstalled(true);
    }

    // Capture PWA install prompt for Android
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === "accepted") {
        setIsPwaInstalled(true);
        setDeferredPrompt(null);
      }
    } else {
      alert("To install, tap your browser's menu (⋮) and select 'Add to Home screen' or 'Install App'.");
    }
  };

  if (!isOpen || !mounted) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header with App Logo */}
        <div className="flex items-center gap-3.5 mb-4 pr-8">
          <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-900/60 to-slate-900 border border-primary/40 p-1.5 shadow-lg shadow-primary/20">
            <img
              src="/icons/icon-192x192.png"
              alt="TechyBoy Platform Icon"
              className="h-full w-full object-cover rounded-xl"
              onError={(e) => {
                (e.target as HTMLElement).style.display = "none";
              }}
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-black tracking-tight text-foreground truncate">
                TechyBoy Mobile
              </h3>
              <span className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-400">
                v1.0 Universal
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-snug mt-0.5">
              Run on any Android or iPhone • Zero Layout Breakage • Offline Ready
            </p>
          </div>
        </div>

        {/* Platform Selector Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-secondary/50 p-1 rounded-xl border border-border/80 mb-4">
          <button
            type="button"
            onClick={() => setPlatformTab("android")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
              platformTab === "android"
                ? "bg-card text-foreground shadow-sm border border-border/60"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Smartphone className="h-4 w-4 text-emerald-400" />
            <span>Android (APK & PWA)</span>
          </button>
          <button
            type="button"
            onClick={() => setPlatformTab("ios")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
              platformTab === "ios"
                ? "bg-card text-foreground shadow-sm border border-border/60"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sparkles className="h-4 w-4 text-sky-400" />
            <span>iPhone / iPad (iOS)</span>
          </button>
        </div>

        {/* Feature Badges */}
        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
          <div className="rounded-xl border border-border/70 bg-secondary/30 p-2">
            <WifiOff className="h-4 w-4 mx-auto text-primary mb-1" />
            <span className="text-[10px] font-semibold text-foreground block">Offline Mode</span>
            <span className="text-[9px] text-muted-foreground">ServiceWorker</span>
          </div>
          <div className="rounded-xl border border-border/70 bg-secondary/30 p-2">
            <Layers className="h-4 w-4 mx-auto text-emerald-400 mb-1" />
            <span className="text-[10px] font-semibold text-foreground block">Zero Timeout</span>
            <span className="text-[9px] text-muted-foreground">Local Cache</span>
          </div>
          <div className="rounded-xl border border-border/70 bg-secondary/30 p-2">
            <ShieldCheck className="h-4 w-4 mx-auto text-amber-400 mb-1" />
            <span className="text-[10px] font-semibold text-foreground block">Uptodown</span>
            <span className="text-[9px] text-muted-foreground">Verified APK</span>
          </div>
        </div>

        {/* TAB 1: Android Experience */}
        {platformTab === "android" && (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Smartphone className="h-4 w-4 text-emerald-400" />
                  Android Standalone Package (.APK)
                </span>
                <span className="text-[10px] font-mono text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  Direct Install
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Download the standalone Android package (.APK) configured with package ID{" "}
                <code className="font-mono text-[10px] bg-black/40 px-1 py-0.5 rounded text-foreground">
                  com.techyboy.platform
                </code>{" "}
                and full offline support.
              </p>

              <div className="pt-1 flex flex-col sm:flex-row gap-2">
                <a
                  href="/api/v1/download-mobile"
                  download="TechyBoy-AI-Platform.apk"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white shadow-md transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Android APK</span>
                </a>

                {deferredPrompt && (
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-4 py-2.5 text-xs font-bold text-emerald-400 transition-all cursor-pointer"
                  >
                    <PlusSquare className="h-4 w-4" />
                    <span>One-Tap Install</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-secondary/20 p-3 space-y-2 text-xs">
              <span className="font-bold text-foreground block text-[11px]">How to Install on Android:</span>
              <ol className="space-y-1.5 text-[11px] text-muted-foreground list-decimal pl-4">
                <li>
                  Tap <strong>Download Android APK</strong> above.
                </li>
                <li>
                  When prompted in Chrome or your browser, tap <strong>Download anyway</strong>.
                </li>
                <li>
                  Open the downloaded <code className="font-mono text-[10px]">TechyBoy-AI-Platform.apk</code> and tap{" "}
                  <strong>Install</strong>.
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* TAB 2: iPhone / iOS Experience */}
        {platformTab === "ios" && (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-sky-400" />
                  iPhone & iPad Home Screen App
                </span>
                <span className="text-[10px] font-mono text-sky-400 font-semibold bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/30">
                  iOS Native PWA
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Apple iOS supports instant zero-install native web apps via Safari with full-screen edge-to-edge layout,
                hardware acceleration, and offline caching.
              </p>

              {/* Step-by-step visual Apple guide */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-3 rounded-lg border border-border/80 bg-card p-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
                    <Share className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-foreground block">Step 1: Tap Share</span>
                    <span className="text-[11px] text-muted-foreground">
                      In Safari, tap the Share icon at the bottom of the screen.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg border border-border/80 bg-card p-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <PlusSquare className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-foreground block">Step 2: Add to Home Screen</span>
                    <span className="text-[11px] text-muted-foreground">
                      Scroll down the menu and tap <strong>&quot;Add to Home Screen&quot;</strong>.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg border border-border/80 bg-card p-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-foreground block">Step 3: Tap Add</span>
                    <span className="text-[11px] text-muted-foreground">
                      Confirm by tapping <strong>Add</strong> in the top-right corner.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground italic text-center">
              Once added, open TechyBoy directly from your home screen for an app experience with no URL bars or distractions!
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-5 pt-3 border-t border-border/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
            <Globe className="h-3.5 w-3.5 text-primary" />
            <span>Store Listing: Uptodown Developer Ready</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

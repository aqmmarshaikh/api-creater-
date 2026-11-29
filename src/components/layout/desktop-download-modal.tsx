"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Monitor,
  Clock,
  HardDrive,
  Terminal,
  Download,
  X,
  Cpu,
} from "lucide-react";

interface DesktopDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DesktopDownloadModal({ isOpen, onClose }: DesktopDownloadModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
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

        <div className="flex items-center gap-3.5 mb-4 pr-8">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-indigo-600 text-primary-foreground shadow-lg shadow-primary/20">
            <Monitor className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-foreground">
                TechyBoy AI Platform — Desktop Studio
              </h3>
              <span className="rounded bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                v1.0 Windows
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Native Windows 10/11 64-Bit Desktop Experience for all platform tools
            </p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed mb-4">
          Get the complete TechyBoy Platform running directly on your computer with native hardware acceleration, local storage, system tray integration, and zero cloud timeouts.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
          <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Clock className="h-4 w-4 text-emerald-400" />
              <span>Zero 60s Timeout Limits</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Headless Chromium runs locally. Crawl heavy SPAs (Nike, Stripe) as long as needed.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <HardDrive className="h-4 w-4 text-primary" />
              <span>100% Offline Workspace</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Access your saved websites, CloneForge codebases, and API specs even with no internet.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Terminal className="h-4 w-4 text-indigo-400" />
              <span>Direct Folder Export & VS Code</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Write synthesized Next.js code straight to your hard drive and open with <code className="font-mono text-[10px]">code .</code> in 1 click.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-secondary/30 p-3 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Cpu className="h-4 w-4 text-amber-400" />
              <span>System Tray & Native Alerts</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Runs in background with native Windows OS notifications when crawls or builds finish.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <a
            href="/api/v1/download-desktop"
            download="TechyBoy-AI-Platform-Setup.exe"
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-bold text-primary-foreground shadow-md hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Download for Windows (.exe)</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-border px-4 py-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

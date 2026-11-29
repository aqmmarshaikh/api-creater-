"use client";

import React, { useState, useEffect } from "react";
import { Menu, Search, ShieldCheck, Sun, Moon, Monitor, Smartphone } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import { Badge } from "@/components/ui/badge";
import { CommandPalette } from "@/components/layout/command-palette";
import { DesktopDownloadModal } from "@/components/layout/desktop-download-modal";
import { MobileInstallModal } from "@/components/layout/mobile-install-modal";

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [commandOpen, setCommandOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [mobileInstallModalOpen, setMobileInstallModalOpen] = useState(false);
  const [isDesktopNative, setIsDesktopNative] = useState(false);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      ((window as any).techyApiNative || (window as any).cloneForgeNative)
    ) {
      setIsDesktopNative(true);
    }
  }, []);

  // Global Cmd+K / Ctrl+K keyboard shortcut handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-border/80 bg-background/80 px-4 sm:px-6 backdrop-blur-md transition-colors">
        {/* Left: Mobile Toggle & Quick Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden"
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Open menu</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
            <span className="hidden sm:inline">Project:</span>
            <span className="font-semibold text-foreground">api-creater-887ef</span>
            <Badge variant="outline" className="hidden sm:inline-flex text-[10px] font-mono py-0 h-4 border-emerald-500/40 text-emerald-400 bg-emerald-500/10">
              Live
            </Badge>
          </div>
        </div>

        {/* Right: Status, Theme Toggle & Quick Commands */}
        <div className="flex items-center gap-2.5">
          {/* Interactive Command shortcut prompt */}
          <button
            onClick={() => setCommandOpen(true)}
            className="flex items-center gap-2 rounded-md border border-border/80 bg-secondary/30 hover:bg-secondary/60 hover:border-border px-2.5 py-1 text-xs text-muted-foreground transition-all cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search or command...</span>
            <span className="sm:hidden">Search...</span>
            <kbd className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground border border-border/60">
              ⌘K
            </kbd>
          </button>

          {/* Mobile App Install Trigger */}
          <button
            onClick={() => setMobileInstallModalOpen(true)}
            className="flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-2 py-1 text-xs font-semibold text-emerald-400 transition-all cursor-pointer"
            title="Download / Install Mobile App (Android APK & iOS)"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mobile App</span>
            <span className="sm:hidden text-[11px]">App</span>
          </button>

          {/* Desktop App Status / Download Trigger */}
          {isDesktopNative ? (
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Desktop Studio</span>
            </div>
          ) : (
            <button
              onClick={() => setDownloadModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 hover:bg-primary/20 hover:border-primary px-2.5 py-1 text-xs font-semibold text-primary transition-all cursor-pointer"
              title="Download Native Windows Desktop App"
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Desktop App</span>
            </button>
          )}

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-border/80 bg-secondary/30 hover:bg-secondary hover:text-foreground text-muted-foreground transition-colors active:scale-95"
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400 transition-transform duration-200 hover:rotate-45" />
            ) : (
              <Moon className="h-4 w-4 text-sky-600 transition-transform duration-200 hover:-rotate-12" />
            )}
          </button>

          {/* Account status badge */}
          {user?.status === "active" ? (
            <div className="flex items-center gap-1.5 text-xs text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-950/40 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Verified</span>
            </div>
          ) : (
            <Badge variant="destructive" className="text-[10px]">
              {user?.status?.toUpperCase()}
            </Badge>
          )}
        </div>
      </header>

      {/* Command Palette Modal */}
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />

      {/* Global Desktop App Download Modal */}
      <DesktopDownloadModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />

      {/* Global Mobile App Install Modal (Android & iOS) */}
      <MobileInstallModal
        isOpen={mobileInstallModalOpen}
        onClose={() => setMobileInstallModalOpen(false)}
      />
    </>
  );
}

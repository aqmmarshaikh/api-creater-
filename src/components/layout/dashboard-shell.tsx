"use client";

import React, { useState, useEffect } from "react";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { MobileInstallModal } from "./mobile-install-modal";
import { DesktopDownloadModal } from "./desktop-download-modal";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileInstallOpen, setMobileInstallOpen] = useState(false);
  const [desktopDownloadOpen, setDesktopDownloadOpen] = useState(false);

  useEffect(() => {
    const handleOpenMobile = () => {
      setMobileMenuOpen(false);
      setMobileInstallOpen(true);
    };
    const handleOpenDesktop = () => {
      setMobileMenuOpen(false);
      setDesktopDownloadOpen(true);
    };

    window.addEventListener("open-mobile-install-modal", handleOpenMobile);
    window.addEventListener("open-desktop-download-modal", handleOpenDesktop);
    return () => {
      window.removeEventListener("open-mobile-install-modal", handleOpenMobile);
      window.removeEventListener("open-desktop-download-modal", handleOpenDesktop);
    };
  }, []);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 z-40">
        <Sidebar />
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-full max-w-xs flex-1 flex-col bg-card">
            <Sidebar onCloseMobile={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex flex-1 flex-col md:pl-64">
        <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>

      {/* Global Modals Mounted at Shell Root (Teleported to document.body) */}
      <MobileInstallModal
        isOpen={mobileInstallOpen}
        onClose={() => setMobileInstallOpen(false)}
      />
      <DesktopDownloadModal
        isOpen={desktopDownloadOpen}
        onClose={() => setDesktopDownloadOpen(false)}
      />
    </div>
  );
}

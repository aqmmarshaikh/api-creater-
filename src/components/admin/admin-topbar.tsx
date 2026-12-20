"use client";

import React from "react";
import { Menu, ShieldAlert, Search } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

interface AdminTopbarProps {
  onOpenMobileMenu: () => void;
}

export function AdminTopbar({ onOpenMobileMenu }: AdminTopbarProps) {
  const { firebaseUser } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-border bg-background/80 px-4 sm:px-6 backdrop-blur-md transition-colors">
      {/* Left: Mobile Toggle & Breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden"
        >
          <Menu className="h-5 w-5" />
          <span className="sr-only">Open menu</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
          <span className="hidden sm:inline">Portal:</span>
          <span className="font-semibold text-foreground">TechyBoy Admin Engine</span>
          <Badge variant="destructive" className="text-[10px] font-mono py-0 h-4 border-destructive/40 text-destructive bg-destructive/10">
            ROOT ACCESS
          </Badge>
        </div>
      </div>

      {/* Right: Quick Search, Theme Toggle, Admin User Badge */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/admin/search"
          className="hidden sm:flex items-center gap-1.5 rounded-md border border-border bg-secondary/30 hover:bg-secondary/60 px-2.5 py-1 text-xs text-muted-foreground transition-all"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search platform data...</span>
        </Link>

        {/* Theme Toggle Button */}
        <ThemeToggle />

        {/* Admin Account badge */}
        <div className="flex items-center gap-1.5 text-xs text-destructive bg-destructive/10 border border-destructive/20 px-2.5 py-0.5 rounded-full font-medium">
          <ShieldAlert className="h-3.5 w-3.5" />
          <span className="hidden md:inline font-mono">{firebaseUser?.email || "Superadmin"}</span>
          <span className="md:hidden">Admin</span>
        </div>
      </div>
    </header>
  );
}

"use client";

import React from "react";
import { Menu, Search, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { Badge } from "@/components/ui/badge";

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-border/80 bg-background/80 px-4 sm:px-6 backdrop-blur-md">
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

      {/* Right: Status & Quick Commands */}
      <div className="flex items-center gap-3">
        {/* Command shortcut prompt */}
        <div className="hidden md:flex items-center gap-2 rounded-md border border-border/80 bg-secondary/30 px-2.5 py-1 text-xs text-muted-foreground">
          <Search className="h-3.5 w-3.5" />
          <span>Search or command...</span>
          <kbd className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground border border-border/60">
            ⌘K
          </kbd>
        </div>

        {/* Account status badge */}
        {user?.status === "active" ? (
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium">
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
  );
}

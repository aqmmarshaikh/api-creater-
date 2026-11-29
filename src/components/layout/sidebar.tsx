"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { useAuth } from "@/context/auth-context";
import {
  LayoutDashboard,
  Key,
  Globe,
  FileText,
  Activity,
  Settings,
  Shield,
  LogOut,
  ExternalLink,
  Github,
  FlaskConical,
  MessageSquareText,
  GitCompare,
  Clock,
  Wand2,
  Monitor,
  Download,
  Smartphone,
  ShieldCheck,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";

interface SidebarProps {
  onCloseMobile?: () => void;
}

export function Sidebar({ onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { user, isAdmin, logout } = useAuth();

  const mainNav = [
    { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { name: "API Keys", href: "/dashboard/apis", icon: Key },
    { name: "Websites", href: "/dashboard/websites", icon: Globe },
    { name: "CloneForge AI", href: "/dashboard/clone-forge", icon: Wand2 },
    { name: "Compare Diff", href: "/dashboard/diff", icon: GitCompare },
    { name: "Auto-Crawl Schedule", href: "/dashboard/schedules", icon: Clock },
    { name: "Logs", href: "/dashboard/logs", icon: FileText },
    { name: "Usage", href: "/dashboard/usage", icon: Activity },
    { name: "AI Question Answers", href: "/dashboard/ai-qa", icon: MessageSquareText },
    { name: "Ultimate Tester", href: "/dashboard/tester", icon: FlaskConical },
    { name: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  return (
    <aside className="flex h-full w-64 flex-col border-r border-border/80 bg-card/60 backdrop-blur-md">
      {/* Brand Header */}
      <div className="flex h-14 items-center gap-2.5 px-6 border-b border-border/80">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground font-black text-xs tracking-wider shadow-sm">
          TB
        </div>
        <span className="font-bold text-sm tracking-tight text-foreground">TechyBoy Platform</span>
        <span className="ml-auto rounded border border-border px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
          v1.0
        </span>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
            Console
          </div>
          <nav className="space-y-1">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={onCloseMobile}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-secondary text-foreground shadow-sm font-semibold"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Developer Docs & Profile */}
        <div>
          <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
            Developer
          </div>
          <div className="space-y-1">
            <a
              href="/TechyBoy_AI_Platform.pptx"
              download="TechyBoy AI Platform.pptx"
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                fetch("/api/docs/open-ppt", { method: "POST" }).catch(() => {});
              }}
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground transition-colors cursor-pointer"
              title="Open TechyBoy AI Platform Presentation (PPT)"
            >
              <span className="flex items-center gap-3">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                Documentation
              </span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>

            <a
              href="https://github.com/aqmmarshaikh"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground transition-colors cursor-pointer"
              title="Developer Profile on GitHub (aqmmarshaikh)"
            >
              <span className="flex items-center gap-3">
                <Github className="h-4 w-4 shrink-0 text-muted-foreground" />
                Developer Details
              </span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>

            <button
              type="button"
              onClick={() => {
                if (onCloseMobile) onCloseMobile();
                window.dispatchEvent(new CustomEvent("open-desktop-download-modal"));
              }}
              className="w-full flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10 transition-colors cursor-pointer text-left"
              title="Download TechyBoy AI Platform Native Desktop App (.exe)"
            >
              <span className="flex items-center gap-3">
                <Monitor className="h-4 w-4 shrink-0 text-primary" />
                Desktop App (.exe)
              </span>
              <Download className="h-3.5 w-3.5 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (onCloseMobile) onCloseMobile();
                window.dispatchEvent(new CustomEvent("open-mobile-install-modal"));
              }}
              className="w-full flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer text-left"
              title="Install TechyBoy Mobile App on Android or iPhone"
            >
              <span className="flex items-center gap-3">
                <Smartphone className="h-4 w-4 shrink-0 text-emerald-400" />
                Mobile App (Android/iOS)
              </span>
              <Download className="h-3.5 w-3.5 opacity-80" />
            </button>

            <Link
              href="/privacy"
              onClick={onCloseMobile}
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground transition-colors"
              title="Privacy Policy & Feature Usage Rules"
            >
              <span className="flex items-center gap-3">
                <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
                Privacy &amp; Rules
              </span>
            </Link>
          </div>
        </div>

        {/* Admin Section (Only shown if authorized admin) */}
        {isAdmin && (
          <div>
            <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-2">
              Administration
            </div>
            <Link
              href="/admin"
              onClick={onCloseMobile}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-amber-300/90 hover:bg-amber-500/10 transition-colors"
            >
              <Shield className="h-4 w-4 shrink-0 text-amber-400" />
              Admin Portal
            </Link>
          </div>
        )}
      </div>

      {/* User Footer Profile */}
      <div className="border-t border-border/80 p-3">
        <div className="flex items-center gap-3 rounded-lg bg-secondary/40 p-2.5">
          <Avatar name={user?.displayName || "User"} src={user?.photoURL} size="sm" />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-foreground truncate">
              {user?.displayName || "Developer"}
            </div>
            <div className="text-[11px] text-muted-foreground truncate font-mono">
              {user?.email || ""}
            </div>
          </div>
          <button
            onClick={() => logout()}
            title="Sign out"
            className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-destructive transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

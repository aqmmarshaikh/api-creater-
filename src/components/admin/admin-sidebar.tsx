"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Database,
  Cpu,
  Activity,
  AlertTriangle,
  Search,
  Flame,
  ArrowLeft,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { Badge } from "@/components/ui/badge";

const ADMIN_NAVIGATION = [
  { name: "Overview", href: "/admin", icon: LayoutDashboard },
  { name: "Database / Storage", href: "/admin/database", icon: Database },
  { name: "User Management", href: "/admin/users", icon: Users },
  { name: "API Intelligence", href: "/admin/api", icon: Cpu },
  { name: "System Health", href: "/admin/system", icon: Activity },
  { name: "Global Search", href: "/admin/search", icon: Search },
  { name: "Alerts Center", href: "/admin/alerts", icon: AlertTriangle },
  { name: "Master Danger Zone", href: "/admin/danger", icon: Flame, isDanger: true },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { logout } = useAuth();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden md:flex w-64 flex-col border-r border-border bg-card/60 backdrop-blur-md">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <Link href="/admin" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold font-mono text-sm shadow-sm">
            TB
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm text-foreground tracking-tight">TechyBoy</span>
              <Badge variant="destructive" className="text-[9px] uppercase font-mono px-1.5 py-0">
                Admin
              </Badge>
            </div>
            <p className="text-[10px] text-muted-foreground font-mono">Platform Control</p>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground font-mono">
          Admin Sections
        </div>

        {ADMIN_NAVIGATION.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                isActive
                  ? item.isDanger
                    ? "bg-destructive/10 text-destructive border border-destructive/30 font-semibold"
                    : "bg-primary/10 text-primary border border-primary/20 font-semibold"
                  : item.isDanger
                  ? "text-destructive/80 hover:bg-destructive/10 hover:text-destructive"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? (item.isDanger ? "text-destructive" : "text-primary") : ""}`} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </div>

      {/* Bottom Switch to Developer Dashboard & Logout */}
      <div className="border-t border-border p-3 space-y-1">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>User Dashboard</span>
        </Link>

        <button
          onClick={logout}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-destructive hover:bg-destructive/10 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Admin Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

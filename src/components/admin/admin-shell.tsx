"use client";

import React, { useState } from "react";
import { AdminSidebar } from "./admin-sidebar";
import { AdminTopbar } from "./admin-topbar";
import { AdminGuard } from "./admin-guard";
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
  X,
  Badge,
} from "lucide-react";

interface AdminShellProps {
  children: React.ReactNode;
}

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

export function AdminShell({ children }: AdminShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  // If on login page, don't wrap with sidebar/topbar
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  return (
    <AdminGuard>
      <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
        {/* Desktop Sidebar */}
        <AdminSidebar />

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-background/80 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative flex w-4/5 max-w-xs flex-1 flex-col bg-card border-r border-border p-4 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-border">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold font-mono text-xs">
                    TB
                  </div>
                  <span className="font-bold text-sm">TechyBoy Admin</span>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex-1 space-y-1 overflow-y-auto">
                {ADMIN_NAVIGATION.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium ${
                        isActive
                          ? item.isDanger
                            ? "bg-destructive/10 text-destructive font-semibold"
                            : "bg-primary/10 text-primary font-semibold"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col md:pl-64 min-w-0">
          <AdminTopbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
            {children}
          </main>
        </div>
      </div>
    </AdminGuard>
  );
}

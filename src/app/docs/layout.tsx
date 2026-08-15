"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Shield, Terminal, AlertTriangle, Key, Layers, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

const DOCS_NAV = [
  { label: "Overview & Quickstart", href: "/docs", icon: BookOpen },
  { label: "API Reference Catalog", href: "/docs/api", icon: Terminal },
  { label: "Authentication & Keys", href: "/docs/authentication", icon: Key },
  { label: "Security & Protections", href: "/docs/security", icon: Shield },
  { label: "Errors & Status Codes", href: "/docs/errors", icon: AlertTriangle },
  { label: "OpenAPI Specification", href: "/api/openapi.json", icon: Layers, external: true },
];

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Docs Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-md px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/apis" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            <span>Dashboard</span>
          </Link>
          <div className="h-4 w-px bg-border/80" />
          <Link href="/docs" className="flex items-center gap-2 font-bold text-sm tracking-tight">
            <div className="h-6 w-6 rounded-md bg-primary/10 border border-primary/30 flex items-center justify-center text-primary font-mono text-xs">
              TB
            </div>
            <span>TechyBoy API Reference</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/api/openapi.json" target="_blank">
            <Button variant="outline" size="sm" className="font-mono text-xs">
              openapi.json
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button size="sm">Developer Console</Button>
          </Link>
        </div>
      </header>

      {/* Docs Shell */}
      <div className="flex-1 flex max-w-7xl mx-auto w-full">
        {/* Left Sidebar */}
        <aside className="w-64 border-r border-border/80 p-6 hidden md:block space-y-6 shrink-0">
          <div>
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted-foreground block mb-2">
              Documentation
            </span>
            <nav className="space-y-1">
              {DOCS_NAV.map((item) => {
                const isActive = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="rounded-xl border border-border/60 bg-secondary/30 p-4 space-y-2">
            <h4 className="text-xs font-semibold text-foreground">API Limits</h4>
            <ul className="text-[11px] text-muted-foreground space-y-1">
              <li>• Max 100 requests per key</li>
              <li>• 3 days lifetime expiration</li>
              <li>• Max 5 active keys per user</li>
              <li>• 10 requests / min burst limit</li>
            </ul>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-6 md:p-10 max-w-4xl overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

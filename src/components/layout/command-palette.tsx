"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Globe,
  Key,
  FileText,
  BarChart2,
  BookOpen,
  Sparkles,
  Home,
  ArrowRight,
  X,
  PlusCircle,
  FlaskConical,
} from "lucide-react";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  title: string;
  description: string;
  category: "Navigation" | "Actions" | "Documentation";
  icon: React.ElementType;
  href?: string;
  action?: () => void;
  badge?: string;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const commandItems: CommandItem[] = [
    {
      id: "nav-overview",
      title: "Dashboard Overview",
      description: "View high-level metrics, API slots, and website snapshot stats",
      category: "Navigation",
      icon: Home,
      href: "/dashboard",
    },
    {
      id: "nav-websites",
      title: "Website Snapshots & Intelligence",
      description: "Crawl public websites, extract design tokens, and analyze pages",
      category: "Navigation",
      icon: Globe,
      href: "/dashboard/websites",
      badge: "AI Grounded",
    },
    {
      id: "nav-apis",
      title: "Temporary API Keys",
      description: "Manage 100-request temporary API keys and permission scopes",
      category: "Navigation",
      icon: Key,
      href: "/dashboard/apis",
    },
    {
      id: "nav-logs",
      title: "Request Logs & Activity Stream",
      description: "Inspect real-time HTTP request status codes and latency stream",
      category: "Navigation",
      icon: FileText,
      href: "/dashboard/logs",
      badge: "Realtime",
    },
    {
      id: "nav-usage",
      title: "Gemini Telemetry & Analytics",
      description: "Monitor Gemini Gateway usage, latencies, and daily aggregations",
      category: "Navigation",
      icon: BarChart2,
      href: "/dashboard/usage",
    },
    {
      id: "nav-tester",
      title: "Ultimate Tester (3-API Diagnostic Lab)",
      description: "Test Crawl Source (API #1) → Gemini AI (API #2) → Statistics Collector (API #3)",
      category: "Navigation",
      icon: FlaskConical,
      href: "/dashboard/tester",
      badge: "Laboratory",
    },
    {
      id: "action-analyze",
      title: "Analyze New Website",
      description: "Enter a URL to extract DOM knowledge and generate temporary API",
      category: "Actions",
      icon: Sparkles,
      href: "/dashboard/websites",
    },
    {
      id: "action-create-api",
      title: "Create Temporary API Key",
      description: "Generate a new 3-day 100-request API key for website data access",
      category: "Actions",
      icon: PlusCircle,
      href: "/dashboard/apis",
    },
    {
      id: "doc-api",
      title: "API Reference & Documentation",
      description: "View endpoints, cURL, JS, Node, and Python code examples",
      category: "Documentation",
      icon: BookOpen,
      href: "/docs/api",
    },
  ];

  const filteredItems = commandItems.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.description.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleSelect = (item: CommandItem) => {
    onClose();
    if (item.action) {
      item.action();
    } else if (item.href) {
      router.push(item.href);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filteredItems.length || 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % (filteredItems.length || 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        handleSelect(filteredItems[selectedIndex]);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <div className="space-y-4">
        {/* Search Header */}
        <div className="relative flex items-center border-b border-border/80 pb-3">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search dashboard pages..."
            autoFocus
            maxLength={150}
            className="w-full bg-transparent pl-9 pr-8 text-sm placeholder:text-muted-foreground/70 focus:outline-none text-foreground font-mono"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-3 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto space-y-1 pr-1">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No matching commands or pages found for &quot;<span className="text-foreground">{query}</span>&quot;
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between p-2.5 rounded-lg text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "hover:bg-muted/40 text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-1.5 rounded-md ${
                        isSelected ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-semibold flex items-center gap-2">
                        <span>{item.title}</span>
                        {item.badge && (
                          <Badge variant="outline" className="text-[9px] font-mono py-0 h-3.5">
                            {item.badge}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className={`h-3.5 w-3.5 transition-transform ${
                      isSelected ? "translate-x-0.5 text-primary" : "text-muted-foreground/40"
                    }`}
                  />
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts helper */}
        <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/60">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-secondary border border-border/60 rounded text-[10px]">↑↓</kbd> navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-secondary border border-border/60 rounded text-[10px]">↵</kbd> select
            </span>
          </div>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-secondary border border-border/60 rounded text-[10px]">ESC</kbd> close
          </span>
        </div>
      </div>
    </Dialog>
  );
}
